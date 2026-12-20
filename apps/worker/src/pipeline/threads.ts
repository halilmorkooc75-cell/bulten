import { and, desc, eq, gte, inArray, isNotNull, isNull, sql } from "drizzle-orm";
import type { ThreadJudge, ThreadPair } from "../ai/threads";
import { schema, type Database } from "@bulten/database";
import { slugify } from "./normalize";

const { rawItems, sources, stories, storySummaries, storyThreads } = schema;

/** Aynı hikâyenin gelişmeleri en çok bu kadar gün arayla gelebilir. */
export const THREAD_WINDOW_DAYS = 10;
/** Henüz hikâyesi olmayan haberler bu kadar gün boyunca yeniden denenir. */
const RECHECK_DAYS = 2;
/**
 * Kelime benzerliği yalnız aday bulur; aday çiftleri yapay zekâ "aynı hikâye mi?"
 * diye onaylar. Bu eşiğin altındaki çiftler sorulmaz (0-1).
 */
export const CANDIDATE_THRESHOLD = 0.2;
/** Yapay zekâ yoksa yalnız bu kadar benzer çiftler kendiliğinden bağlanır. */
export const STRICT_THRESHOLD = 0.45;
/** Her yeni haber için en çok bu kadar aday sorulur. */
const MAX_CANDIDATES_PER_STORY = 3;
/** Bir çalışmada en çok bu kadar çift sorulur (tek istek). */
export const MAX_PAIRS_PER_RUN = 40;
/** Kelimeler bu uzunlukta kesilir: "senatosu" ve "senate" → "senat", "ihracat" → "ihrac". */
const STEM_LENGTH = 5;

// Her haberde geçen, olayı ayırt etmeyen kelimeler (Türkçe ve İngilizce, kökleri).
const STOPWORDS = new Set(
  [
    // Türkçe
    "ve",
    "ile",
    "için",
    "bir",
    "bu",
    "şu",
    "da",
    "de",
    "mi",
    "mı",
    "ne",
    "gibi",
    "daha",
    "çok",
    "en",
    "olarak",
    "olan",
    "yeni",
    "ilk",
    "son",
    "kadar",
    "sonra",
    "önce",
    "ardından",
    "üzerine",
    "yapay",
    "zekâ",
    "zeka",
    "zekâlı",
    "zekalı",
    "yapay-zekâ",
    "model",
    "modeli",
    "modelleri",
    "duyurdu",
    "açıkladı",
    "tanıttı",
    "başladı",
    "sunuyor",
    "geliyor",
    "nasıl",
    "neden",
    "artık",
    "milyar",
    "milyon",
    "dolar",
    "dolarlık",
    "yüzde",
    "şirket",
    "şirketi",
    "araç",
    "aracı",
    "kullanıcı",
    "kullanıcılar",
    "destek",
    "teknoloji",
    "dünya",
    "türkiye",
    "abd'de",
    "hakkında",
    "veri",
    "sistem",
    "sistemi",
    "platform",
    "uygulama",
    "uygulaması",
    "güncelleme",
    "sürüm",
    "sürümü",
    "rehber",
    "rehberi",
    "yönelik",
    "üzerinden",
    "karşı",
    "arasında",
    "büyük",
    "dil",
    // İngilizce
    "the",
    "a",
    "an",
    "and",
    "or",
    "of",
    "to",
    "in",
    "on",
    "for",
    "with",
    "by",
    "from",
    "at",
    "is",
    "are",
    "was",
    "its",
    "it",
    "as",
    "how",
    "why",
    "what",
    "new",
    "now",
    "after",
    "into",
    "over",
    "about",
    "says",
    "said",
    "say",
    "will",
    "can",
    "you",
    "your",
    "our",
    "we",
    "this",
    "that",
    "launches",
    "launch",
    "announces",
    "introduces",
    "releases",
    "release",
    "update",
    "ai",
    "artificial",
    "intelligence",
    "model",
    "models",
    "llm",
    "llms",
    "using",
    "use",
    "billion",
    "million",
    "company",
    "first",
    "open",
    "source",
    "tool",
    "tools",
    "app",
    "data",
    "agent",
    "agents",
    "guide",
    "library",
    "framework",
    "github",
    "show",
    "hn",
    "report",
  ].map(fold),
);

/** Türkçe harfleri sadeleştirir, küçük harfe indirir: "Çip" → "cip", "İhracat" → "ihracat". */
function fold(text: string): string {
  return text
    .toLocaleLowerCase("tr")
    .replace(
      /[çğıöşüâîû]/g,
      (ch) =>
        ({ ç: "c", ğ: "g", ı: "i", ö: "o", ş: "s", ü: "u", â: "a", î: "i", û: "u" })[ch] ?? ch,
    )
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "");
}

/**
 * Başlıklardan karşılaştırılacak kelime köklerini çıkarır. Kesme işaretinden sonraki
 * ek atılır ("DeepSeek'ten" → "deepseek"); rakam içeren kelimeler ("gpt-5", "h200")
 * olduğu gibi kalır, diğerleri ilk beş harfine indirilir.
 */
export function threadTokens(texts: string[]): Set<string> {
  const tokens = new Set<string>();
  for (const text of texts) {
    const words = fold(text)
      .replace(/['’][a-z]+/g, "")
      .split(/[^a-z0-9.-]+/)
      .map((w) => w.replace(/^[.-]+|[.-]+$/g, ""));
    for (const word of words) {
      if (!word || STOPWORDS.has(word)) continue;
      if (/\d/.test(word)) {
        if (word.length >= 2 && !/^\d{1,3}$/.test(word)) tokens.add(word);
        continue;
      }
      for (const part of word.split(/[.-]/)) {
        if (part.length < 3 || STOPWORDS.has(part)) continue;
        const stem = part.slice(0, STEM_LENGTH);
        if (!STOPWORDS.has(stem)) tokens.add(stem);
      }
    }
  }
  return tokens;
}

/** Az haberde geçen kelime daha ayırt edicidir (IDF). */
export function inverseDocumentFrequency(sets: Set<string>[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const set of sets) for (const token of set) counts.set(token, (counts.get(token) ?? 0) + 1);
  const idf = new Map<string, number>();
  for (const [token, count] of counts) idf.set(token, Math.log(1 + sets.length / count));
  return idf;
}

/** IDF ağırlıklı kosinüs benzerliği ve ortak kelime sayısı. */
export function threadSimilarity(
  a: Set<string>,
  b: Set<string>,
  idf: Map<string, number>,
): { score: number; shared: number } {
  let dot = 0;
  let normA = 0;
  let normB = 0;
  let shared = 0;
  for (const token of a) {
    const w = idf.get(token) ?? 1;
    normA += w * w;
    if (b.has(token)) {
      dot += w * w;
      shared++;
    }
  }
  for (const token of b) {
    const w = idf.get(token) ?? 1;
    normB += w * w;
  }
  if (dot === 0) return { score: 0, shared: 0 };
  return { score: dot / Math.sqrt(normA * normB), shared };
}

export interface ThreadCandidate {
  id: string;
  publishedAt: Date;
  threadId: string | null;
  tokens: Set<string>;
}

/** Yeni haber için kelime benzerliği en yüksek adaylar (yüksekten düşüğe). */
export function findCandidates(
  story: ThreadCandidate,
  pool: ThreadCandidate[],
  idf: Map<string, number>,
): { id: string; score: number }[] {
  const windowMs = THREAD_WINDOW_DAYS * 86_400_000;
  const found: { id: string; score: number }[] = [];
  for (const other of pool) {
    if (other.id === story.id) continue;
    if (Math.abs(other.publishedAt.getTime() - story.publishedAt.getTime()) > windowMs) continue;
    const { score, shared } = threadSimilarity(story.tokens, other.tokens, idf);
    if (shared >= 2 && score >= CANDIDATE_THRESHOLD) found.push({ id: other.id, score });
  }
  return found.sort((a, b) => b.score - a.score).slice(0, MAX_CANDIDATES_PER_STORY);
}

export type ThreadPlan =
  | { storyId: string; action: "join"; threadId: string }
  | { storyId: string; action: "create"; withStoryId: string };

/**
 * Hikâyesi olmayan haberleri onaylanmış en benzer haberin hikâyesine bağlar; o
 * haberin de hikâyesi yoksa ikisi için yeni hikâye açılır. Saf fonksiyon. Sonuç
 * sırayla uygulanmalıdır: bir "create" sonraki adımlarda `pending:<withStoryId>`
 * kimliğiyle "join" hedefi olabilir.
 */
export function planThreads(
  pool: ThreadCandidate[],
  /** Haber kimliği → onaylanmış aday kimlikleri, en benzer önce. */
  matches: Map<string, string[]>,
): ThreadPlan[] {
  const byId = new Map(pool.map((c) => [c.id, { ...c }]));
  const plans: ThreadPlan[] = [];
  const todo = [...matches.keys()]
    .map((id) => byId.get(id))
    .filter((c): c is ThreadCandidate => !!c)
    .sort((a, b) => a.publishedAt.getTime() - b.publishedAt.getTime());

  for (const story of todo) {
    const targetId = matches.get(story.id)?.find((id) => byId.has(id));
    if (!targetId) continue;
    const target = byId.get(targetId)!;
    if (story.threadId) {
      // Bu turda başka bir haberle hikâye aldı; hedef yalnızsa onu da bu hikâyeye kat.
      if (!target.threadId) {
        plans.push({ storyId: target.id, action: "join", threadId: story.threadId });
        target.threadId = story.threadId;
      }
      continue;
    }
    if (target.threadId) {
      plans.push({ storyId: story.id, action: "join", threadId: target.threadId });
      story.threadId = target.threadId;
    } else {
      const pending = `pending:${target.id}`;
      plans.push({ storyId: story.id, action: "create", withStoryId: target.id });
      story.threadId = pending;
      target.threadId = pending;
    }
  }
  return plans;
}

export interface ThreadReport {
  checked: number;
  asked: number;
  joined: number;
  created: number;
}

/** Hikâyeye bağlanmaya uygun kaynak türleri: haber siteleri, HN ve elle eklenenler. */
const NEWS_SOURCE_TYPES = new Set(["rss", "hackernews", "manual"]);

/**
 * Son yayınlanan, henüz denenmemiş haberleri hikâyelere bağlar. Kelime benzerliği
 * aday bulur, `judge` (Gemini) adayların gerçekten aynı olayın gelişmeleri olup
 * olmadığını tek istekte onaylar. Judge yoksa yalnız çok benzer çiftler bağlanır.
 * GitHub depoları ve arXiv makaleleri hikâyeye bağlanmaz.
 */
export async function assignStoryThreads(
  db: Database,
  options: { judge?: ThreadJudge | null; now?: Date } = {},
): Promise<ThreadReport> {
  const now = options.now ?? new Date();
  const report: ThreadReport = { checked: 0, asked: 0, joined: 0, created: 0 };
  const since = new Date(now.getTime() - (THREAD_WINDOW_DAYS + RECHECK_DAYS) * 86_400_000);
  const recheckSince = new Date(now.getTime() - RECHECK_DAYS * 86_400_000);

  const rows = await db
    .select({
      id: stories.id,
      publishedAt: stories.publishedAt,
      threadId: stories.threadId,
      checkedAt: stories.threadCheckedAt,
      title: storySummaries.title,
      whatHappened: storySummaries.whatHappened,
    })
    .from(stories)
    .innerJoin(
      storySummaries,
      and(eq(storySummaries.storyId, stories.id), eq(storySummaries.lang, "tr")),
    )
    .where(
      and(
        inArray(stories.status, ["approved", "published"]),
        isNotNull(stories.publishedAt),
        gte(stories.publishedAt, since),
      ),
    )
    .orderBy(desc(stories.publishedAt))
    .limit(3000);
  if (rows.length === 0) return report;

  const ids = rows.map((r) => r.id);
  const sourceTitles = new Map<string, string[]>();
  const isNews = new Set<string>();
  for (let i = 0; i < ids.length; i += 500) {
    const items = await db
      .select({ storyId: rawItems.storyId, title: rawItems.title, type: sources.type })
      .from(rawItems)
      .innerJoin(sources, eq(rawItems.sourceId, sources.id))
      .where(inArray(rawItems.storyId, ids.slice(i, i + 500)));
    for (const item of items) {
      if (!item.storyId) continue;
      if (NEWS_SOURCE_TYPES.has(item.type)) isNews.add(item.storyId);
      const list = sourceTitles.get(item.storyId) ?? [];
      if (list.length < 4) list.push(item.title);
      sourceTitles.set(item.storyId, list);
    }
  }

  const newsRows = rows.filter((row) => isNews.has(row.id));
  const pool: ThreadCandidate[] = newsRows.map((row) => ({
    id: row.id,
    publishedAt: row.publishedAt!,
    threadId: row.threadId,
    tokens: threadTokens([row.title, ...(sourceTitles.get(row.id) ?? [])]),
  }));
  const describe = new Map(
    newsRows.map((row) => [row.id, { title: row.title, text: firstSentences(row.whatHappened) }]),
  );
  // Haber olmayanlar (depo, makale) bir daha bakılmasın diye işaretlenir.
  const todoRows = rows.filter(
    (r) => !r.threadId && !r.checkedAt && r.publishedAt! >= recheckSince,
  );
  const skipped = todoRows.filter((r) => !isNews.has(r.id)).map((r) => r.id);
  const todo = pool.filter((c) => todoRows.some((r) => r.id === c.id));
  const idf = inverseDocumentFrequency(pool.map((c) => c.tokens));

  // Aday çiftleri topla; aynı çift iki kez sorulmaz.
  const candidates = new Map<string, { id: string; score: number }[]>();
  const pairKeys = new Map<string, ThreadPair & { score: number }>();
  const checked: string[] = [...skipped];
  for (const story of todo) {
    const found = findCandidates(story, pool, idf);
    if (found.length === 0) {
      checked.push(story.id);
      continue;
    }
    const newPairs = found.filter((c) => !pairKeys.has(pairKey(story.id, c.id)));
    if (pairKeys.size + newPairs.length > MAX_PAIRS_PER_RUN) continue; // sonraki çalışmaya kalır
    candidates.set(story.id, found);
    for (const c of newPairs) {
      pairKeys.set(pairKey(story.id, c.id), {
        a: describe.get(story.id)!,
        b: describe.get(c.id)!,
        score: c.score,
      });
    }
  }

  let confirmed: Set<string>;
  const pairs = [...pairKeys.entries()];
  if (pairs.length === 0) {
    confirmed = new Set();
  } else if (options.judge) {
    try {
      const verdicts = await options.judge.judge(pairs.map(([, pair]) => pair));
      report.asked = pairs.length;
      confirmed = new Set(pairs.filter((_, i) => verdicts[i] === true).map(([key]) => key));
    } catch (error) {
      // Kota ya da yoğunluk: adaylı haberler işaretlenmez, sonraki çalışmada yeniden sorulur.
      console.warn(`[hikâye] yapay zekâ onayı alınamadı: ${(error as Error).message}`);
      await markChecked(db, checked, now);
      report.checked = checked.length;
      return report;
    }
  } else {
    confirmed = new Set(
      pairs.filter(([, pair]) => pair.score >= STRICT_THRESHOLD).map(([key]) => key),
    );
  }

  const matches = new Map<string, string[]>();
  for (const [storyId, found] of candidates) {
    checked.push(storyId);
    const ok = found.filter((c) => confirmed.has(pairKey(storyId, c.id))).map((c) => c.id);
    if (ok.length > 0) matches.set(storyId, ok);
  }
  await markChecked(db, checked, now);
  report.checked = checked.length;

  const plans = planThreads(pool, matches);
  const created = new Map<string, string>(); // pending:<id> → gerçek hikâye kimliği
  const touched = new Set<string>();
  for (const plan of plans) {
    if (plan.action === "create") {
      const [thread] = await db
        .insert(storyThreads)
        .values({ slug: `gecici-${plan.withStoryId}`, title: "", firstAt: now, lastAt: now })
        .returning({ id: storyThreads.id });
      const threadId = thread!.id;
      created.set(`pending:${plan.withStoryId}`, threadId);
      await db
        .update(stories)
        .set({ threadId })
        .where(
          and(inArray(stories.id, [plan.storyId, plan.withStoryId]), isNull(stories.threadId)),
        );
      touched.add(threadId);
      report.created++;
    } else {
      const threadId = created.get(plan.threadId) ?? plan.threadId;
      await db
        .update(stories)
        .set({ threadId })
        .where(and(eq(stories.id, plan.storyId), isNull(stories.threadId)));
      touched.add(threadId);
      report.joined++;
    }
  }
  for (const threadId of touched) await refreshThread(db, threadId);
  return report;
}

function pairKey(a: string, b: string): string {
  return a < b ? `${a}|${b}` : `${b}|${a}`;
}

/** Yapay zekâya gidecek kısa açıklama: özetin ilk iki cümlesi. */
function firstSentences(text: string): string {
  const sentences = text.match(/[^.!?]+[.!?]+/g) ?? [text];
  return sentences.slice(0, 2).join("").trim().slice(0, 400);
}

async function markChecked(db: Database, ids: string[], now: Date): Promise<void> {
  for (let i = 0; i < ids.length; i += 500) {
    await db
      .update(stories)
      .set({ threadCheckedAt: now })
      .where(inArray(stories.id, ids.slice(i, i + 500)));
  }
}

/** Hikâyenin başlığını, sayısını ve tarih aralığını haberlerinden yeniden hesaplar. */
export async function refreshThread(db: Database, threadId: string): Promise<void> {
  const members = await db
    .select({
      id: stories.id,
      publishedAt: stories.publishedAt,
      importanceScore: stories.importanceScore,
      title: storySummaries.title,
    })
    .from(stories)
    .innerJoin(
      storySummaries,
      and(eq(storySummaries.storyId, stories.id), eq(storySummaries.lang, "tr")),
    )
    .where(and(eq(stories.threadId, threadId), isNotNull(stories.publishedAt)));
  if (members.length === 0) {
    await db.delete(storyThreads).where(eq(storyThreads.id, threadId));
    return;
  }
  const times = members.map((m) => m.publishedAt!.getTime());
  const lead = [...members].sort((a, b) => b.importanceScore - a.importanceScore)[0]!;
  const [current] = await db
    .select({ slug: storyThreads.slug })
    .from(storyThreads)
    .where(eq(storyThreads.id, threadId));
  // Adres bir kez verilir; başlık değişse de eski bağlantılar çalışsın.
  const slug = current?.slug.startsWith("gecici-")
    ? slugify(lead.title, threadId.replace(/-/g, "").slice(0, 6))
    : current?.slug;
  await db
    .update(storyThreads)
    .set({
      title: lead.title,
      slug,
      storyCount: members.length,
      firstAt: new Date(Math.min(...times)),
      lastAt: new Date(Math.max(...times)),
      updatedAt: sql`now()`,
    })
    .where(eq(storyThreads.id, threadId));
}
