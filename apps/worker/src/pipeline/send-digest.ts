import { createHash } from "node:crypto";
import { and, asc, desc, eq, gte, inArray, isNotNull, isNull, lte, ne, or, sql } from "drizzle-orm";
import {
  personalize,
  renderDigest,
  type DigestModelLaunch,
  type IssueEmailStory,
} from "@bulten/email-templates";
import { schema, type Database } from "@bulten/database";
import type { IntroWriter } from "../ai/intro";
import { costUsd } from "../ai/pricing";
import type { WeeklyStockMove } from "../companies/stocks";
import { PermanentSendError, type Mailer, type OutgoingEmail } from "../email/mailer";
import { FALLBACK_SUMMARY_MODEL } from "./fallback";
import { primarySourceNames } from "./source-names";
import { spentTodayUsd } from "./summarize";

const {
  digestDeliveries,
  digests,
  llmUsage,
  podcastEpisodes,
  stories,
  storySummaries,
  subscribers,
} = schema;

export type DigestKind = "daily" | "weekly";

/** Özetler Türkiye saatine göre gönderilir. */
const TIME_ZONE = "Europe/Istanbul";
/** Gönderim saati (TR): günlük her sabah, haftalık pazartesi sabahı. */
export const DIGEST_HOUR = 8;
export const DAILY_STORY_COUNT = 5;
export const WEEKLY_STORY_COUNT = 8;
/** Haftalık raporun "Yeni modeller" bölümünde en çok bu kadar başlık. */
const MAX_MODEL_LAUNCHES = 6;
const DAY_MS = 86_400_000;
const DEFAULT_BATCH_SIZE = 100;

const MONTHS = [
  "Ocak",
  "Şubat",
  "Mart",
  "Nisan",
  "Mayıs",
  "Haziran",
  "Temmuz",
  "Ağustos",
  "Eylül",
  "Ekim",
  "Kasım",
  "Aralık",
];

/** Bir anın Türkiye saatindeki takvim günü, saati ve haftanın günü (1 = pazartesi). */
export function istanbulTime(now: Date): { date: string; hour: number; weekday: number } {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      timeZone: TIME_ZONE,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      hourCycle: "h23",
      weekday: "short",
    })
      .formatToParts(now)
      .map((part) => [part.type, part.value]),
  );
  const weekday = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].indexOf(parts.weekday!) + 1;
  return {
    date: `${parts.year}-${parts.month}-${parts.day}`,
    hour: Number(parts.hour),
    weekday,
  };
}

export function shiftDate(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function dayLabel(date: string): string {
  const [, month, day] = date.split("-").map(Number);
  return `${day} ${MONTHS[month! - 1]}`;
}

/**
 * Şu an gönderilmesi gereken özetler ve dönemleri. Worker her ~10 dakikada
 * bir çalıştığı için saat 08:00'den sonraki ilk çalışmada gönderim başlar;
 * worker gecikirse günlük özet gün içinde, haftalık rapor salı akşamına kadar
 * yine gider.
 */
export function dueDigests(now: Date): { kind: DigestKind; periodKey: string }[] {
  const { date, hour, weekday } = istanbulTime(now);
  const due: { kind: DigestKind; periodKey: string }[] = [];
  if (hour >= DIGEST_HOUR) due.push({ kind: "daily", periodKey: date });
  if ((weekday === 1 && hour >= DIGEST_HOUR) || weekday === 2) {
    due.push({ kind: "weekly", periodKey: shiftDate(date, 1 - weekday) });
  }
  return due;
}

export interface DigestStory {
  id: string;
  title: string;
  card: IssueEmailStory;
}

/** Bir zaman aralığında yayınlanmış, Türkçe özeti olan haberler; en önemliden başlayarak. */
export async function topStories(
  db: Database,
  siteUrl: string,
  range: { from: Date; to: Date },
  limit: number,
): Promise<DigestStory[]> {
  const rows = await db
    .select({
      id: stories.id,
      slug: stories.slug,
      primaryUrl: stories.primaryUrl,
      title: storySummaries.title,
      whatHappened: storySummaries.whatHappened,
      whyItMatters: storySummaries.whyItMatters,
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
        gte(stories.publishedAt, range.from),
        lte(stories.publishedAt, range.to),
        // Kaynak metninden hazırlanan geçici kartlar özete girmez.
        or(isNull(storySummaries.model), ne(storySummaries.model, FALLBACK_SUMMARY_MODEL)),
      ),
    )
    .orderBy(
      desc(storySummaries.marketMoving),
      desc(stories.importanceScore),
      desc(stories.publishedAt),
    )
    .limit(limit);
  const names = await primarySourceNames(db, rows);
  return rows.map((row) => ({
    id: row.id,
    title: row.title,
    card: {
      title: row.title,
      whatHappened: row.whatHappened,
      whyItMatters: row.whyItMatters,
      url: new URL(`/haber/${row.slug}`, siteUrl).toString(),
      sourceUrl: row.primaryUrl,
      sourceName: names.get(row.id),
    },
  }));
}

const MODEL_NAMES =
  /\b(GPT|o[1-9]|Claude|Gemini|Gemma|Llama|Mistral|Mixtral|Grok|Qwen|DeepSeek|Sora|Veo|Imagen|Phi|Nova|Kimi|Midjourney|Stable Diffusion|Flux|Codex|Copilot|Command)\b/i;
const LAUNCH_WORDS =
  /(tanıt|duyur|yayınla|yayımla|çıkar|piyasaya|kullanıma sun|erişime aç|yeni model|sürümü|launch|release|introduc|unveil)/i;

/** Haftanın haber başlıklarından yeni model duyurularını seçer (yapay zekâ çağrısı yok). */
export function findModelLaunches(list: DigestStory[]): DigestModelLaunch[] {
  return list
    .filter((story) => MODEL_NAMES.test(story.title) && LAUNCH_WORDS.test(story.title))
    .slice(0, MAX_MODEL_LAUNCHES)
    .map((story) => ({ title: story.title, url: story.card.url }));
}

export interface DigestDeps {
  siteUrl: string;
  /** Haftalık raporun giriş yazısı için (haftada bir istek); yoksa giriş yazısı olmaz. */
  introWriter?: IntroWriter | null;
  dailyBudgetUsd?: number;
  /** Haftalık hisse hareketleri; yoksa ya da hata verirse bölüm çıkmaz. */
  fetchStocks?: () => Promise<WeeklyStockMove[]>;
}

interface BuiltDigest {
  subject: string;
  html: string;
  text: string;
  storyIds: string[];
}

async function buildDaily(
  db: Database,
  periodKey: string,
  now: Date,
  deps: DigestDeps,
): Promise<BuiltDigest | null> {
  const list = await topStories(
    db,
    deps.siteUrl,
    { from: new Date(now.getTime() - DAY_MS), to: now },
    DAILY_STORY_COUNT,
  );
  if (list.length === 0) return null;
  // Sesli bülten aynı çalışmada, e-postadan hemen önce üretilir.
  const [episode] = await db
    .select({ id: podcastEpisodes.id })
    .from(podcastEpisodes)
    .where(eq(podcastEpisodes.episodeDate, periodKey))
    .limit(1);
  const rendered = await renderDigest({
    kind: "daily",
    siteUrl: deps.siteUrl,
    podcastUrl: episode ? new URL(`/sesli-bulten#${periodKey}`, deps.siteUrl).toString() : null,
    title: `Günün özeti · ${dayLabel(periodKey)}`,
    dateLabel: now.toLocaleDateString("tr-TR", {
      timeZone: TIME_ZONE,
      day: "numeric",
      month: "long",
      year: "numeric",
      weekday: "long",
    }),
    stories: list.map((story) => story.card),
  });
  return { ...rendered, storyIds: list.map((story) => story.id) };
}

async function weeklyIntro(
  db: Database,
  title: string,
  list: DigestStory[],
  now: Date,
  deps: DigestDeps,
): Promise<string | null> {
  if (!deps.introWriter || list.length === 0) return null;
  if (deps.dailyBudgetUsd !== undefined && (await spentTodayUsd(db, now)) >= deps.dailyBudgetUsd) {
    return null;
  }
  try {
    const result = await deps.introWriter.write({
      issueTitle: title,
      stories: list.map(({ card }) => card),
    });
    await db.insert(llmUsage).values({
      purpose: "weekly_report",
      model: result.model,
      inputTokens: result.usage.inputTokens,
      outputTokens: result.usage.outputTokens,
      costUsd: costUsd(result.model, result.usage.inputTokens, result.usage.outputTokens),
    });
    return result.text;
  } catch (error) {
    // Giriş yazısı olmadan da rapor gider.
    console.warn(`[digest] haftalık giriş yazısı yazılamadı: ${(error as Error).message}`);
    return null;
  }
}

async function buildWeekly(
  db: Database,
  periodKey: string,
  now: Date,
  deps: DigestDeps,
): Promise<BuiltDigest | null> {
  // Pazartesi 08:00'e kadar geçen 7 gün (rapor gecikse de aynı hafta anlatılır).
  const mondayMorning = new Date(`${periodKey}T0${DIGEST_HOUR - 3}:00:00Z`);
  const range = { from: new Date(mondayMorning.getTime() - 7 * DAY_MS), to: now };
  const week = await topStories(db, deps.siteUrl, range, 60);
  if (week.length === 0) return null;
  const highlights = week.slice(0, WEEKLY_STORY_COUNT);
  const weekLabel = `${dayLabel(shiftDate(periodKey, -7))} – ${dayLabel(shiftDate(periodKey, -1))}`;
  const title = `Haftalık AI raporu · ${weekLabel}`;

  let stocks: WeeklyStockMove[] = [];
  if (deps.fetchStocks) {
    try {
      stocks = await deps.fetchStocks();
    } catch (error) {
      console.warn(`[digest] hisse verisi alınamadı: ${(error as Error).message}`);
    }
  }

  const rendered = await renderDigest({
    kind: "weekly",
    siteUrl: deps.siteUrl,
    title,
    dateLabel: `${weekLabel} ${periodKey.slice(0, 4)}`,
    intro: await weeklyIntro(db, title, highlights, now, deps),
    stories: highlights.map((story) => story.card),
    stocks: stocks.map((stock) => ({
      name: stock.name,
      ticker: stock.ticker,
      close: stock.close,
      currency: stock.currency,
      changePercent: stock.changePercent,
      url: new URL(`/sirketler/${stock.slug}`, deps.siteUrl).toString(),
    })),
    models: findModelLaunches(week),
    calendarUrl: new URL("/takvim", deps.siteUrl).toString(),
  });
  return { ...rendered, storyIds: highlights.map((story) => story.id) };
}

/**
 * Dönemin özetini bulur; yoksa çizip kaydeder ve o anki aboneleri gönderim
 * listesine yazar (ikisi tek işlemde: yarıda kalırsa ikisi de olmaz).
 * Henüz hiç haber yoksa null döner; bir sonraki çalışmada yeniden denenir.
 */
export async function ensureDigest(
  db: Database,
  kind: DigestKind,
  periodKey: string,
  now: Date,
  deps: DigestDeps,
): Promise<typeof digests.$inferSelect | null> {
  const find = () =>
    db.query.digests.findFirst({
      where: and(eq(digests.kind, kind), eq(digests.periodKey, periodKey)),
    });
  const existing = await find();
  if (existing) return existing;

  const built =
    kind === "daily"
      ? await buildDaily(db, periodKey, now, deps)
      : await buildWeekly(db, periodKey, now, deps);
  if (!built) return null;

  await db.transaction(async (tx) => {
    const [row] = await tx
      .insert(digests)
      .values({ kind, periodKey, ...built })
      .onConflictDoNothing()
      .returning({ id: digests.id });
    if (!row) return; // Aynı anda başka bir çalışma oluşturdu.
    const flag = kind === "daily" ? subscribers.dailyDigest : subscribers.weeklyReport;
    await tx.execute(sql`
      insert into ${digestDeliveries} (digest_id, subscriber_id)
      select ${row.id}, ${subscribers.id} from ${subscribers}
      where ${subscribers.status} = 'active' and ${flag} = true
      on conflict do nothing
    `);
  });
  return (await find()) ?? null;
}

function outgoing(
  digest: typeof digests.$inferSelect,
  recipient: { email: string; unsubscribeToken: string; subscriberId: string },
  siteUrl: string,
): OutgoingEmail {
  const link = (path: string) => {
    const url = new URL(path, siteUrl);
    url.searchParams.set("token", recipient.unsubscribeToken);
    return url.toString();
  };
  const email = personalize(
    { subject: digest.subject, html: digest.html, text: digest.text },
    link("/abonelik/cik"),
    link("/abonelik/tercihler"),
  );
  return {
    to: recipient.email,
    ...email,
    headers: {
      "List-Unsubscribe": `<${link("/api/abonelik/cik")}>`,
      "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
    },
    tags: [
      { name: "kind", value: digest.kind },
      { name: "subscriber_id", value: recipient.subscriberId },
    ],
  };
}

/** Son 24 saatte gönderilmiş özet e-postası sayısı (Gmail'in günlük sınırı için). */
export async function digestsSentLastDay(db: Database, now: Date): Promise<number> {
  const [row] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(digestDeliveries)
    .where(
      and(
        eq(digestDeliveries.status, "sent"),
        gte(digestDeliveries.sentAt, new Date(now.getTime() - DAY_MS)),
      ),
    );
  return row?.count ?? 0;
}

export interface DigestSendReport {
  sent: number;
  failed: number;
  skipped: number;
  /** Günlük sınıra takılıp sonraki çalışmaya kalan gönderim var mı. */
  capped: boolean;
}

/**
 * Özetin bekleyen alıcılarına gönderir. Yarıda kesilirse yeniden çağrılabilir:
 * gönderilmiş alıcılar atlanır. `maxEmails` dolunca durur; kalanlar sonraki
 * çalışmada gider.
 */
export async function sendDigest(
  db: Database,
  mailer: Mailer,
  digest: typeof digests.$inferSelect,
  options: { siteUrl: string; maxEmails: number; batchDelayMs?: number; now?: () => Date },
): Promise<DigestSendReport> {
  const now = options.now ?? (() => new Date());
  const report: DigestSendReport = { sent: 0, failed: 0, skipped: 0, capped: false };
  const batchSize = mailer.maxBatchSize ?? DEFAULT_BATCH_SIZE;

  for (;;) {
    const room = options.maxEmails - report.sent - report.failed;
    if (room <= 0) {
      report.capped = true;
      break;
    }
    const batch = await db
      .select({
        id: digestDeliveries.id,
        subscriberId: subscribers.id,
        email: subscribers.email,
        status: subscribers.status,
        unsubscribeToken: subscribers.unsubscribeToken,
        dailyDigest: subscribers.dailyDigest,
        weeklyReport: subscribers.weeklyReport,
      })
      .from(digestDeliveries)
      .innerJoin(subscribers, eq(digestDeliveries.subscriberId, subscribers.id))
      .where(and(eq(digestDeliveries.digestId, digest.id), eq(digestDeliveries.status, "pending")))
      .orderBy(asc(digestDeliveries.id))
      .limit(Math.min(batchSize, room));
    if (batch.length === 0) break;

    // Liste çıkarıldıktan sonra ayrılan ya da bu özeti kapatan aboneye gönderme.
    const wants = (row: (typeof batch)[number]) =>
      row.status === "active" && (digest.kind === "daily" ? row.dailyDigest : row.weeklyReport);
    const gone = batch.filter((row) => !wants(row));
    if (gone.length > 0) {
      await db
        .update(digestDeliveries)
        .set({ status: "failed", error: "gönderimden önce abonelik değişti" })
        .where(
          inArray(
            digestDeliveries.id,
            gone.map((row) => row.id),
          ),
        );
      report.skipped += gone.length;
    }
    const recipients = batch.filter(wants);
    if (recipients.length === 0) continue;

    const idempotencyKey = `digest-${digest.id}-${createHash("sha256")
      .update(recipients.map((row) => row.id).join(","))
      .digest("hex")
      .slice(0, 32)}`;
    try {
      const ids = await mailer.sendBatch(
        recipients.map((row) => outgoing(digest, row, options.siteUrl)),
        idempotencyKey,
      );
      const sentAt = now();
      await db.transaction(async (tx) => {
        for (const [i, row] of recipients.entries()) {
          await tx
            .update(digestDeliveries)
            .set({ status: "sent", providerMessageId: ids[i] ?? null, sentAt })
            .where(eq(digestDeliveries.id, row.id));
        }
      });
      report.sent += recipients.length;
    } catch (error) {
      if (!(error instanceof PermanentSendError)) throw error;
      await db
        .update(digestDeliveries)
        .set({ status: "failed", error: error.message.slice(0, 500) })
        .where(
          inArray(
            digestDeliveries.id,
            recipients.map((row) => row.id),
          ),
        );
      report.failed += recipients.length;
    }
    if (options.batchDelayMs) await new Promise((r) => setTimeout(r, options.batchDelayMs));
  }

  if (!report.capped) {
    await db
      .update(digests)
      .set({ completedAt: now() })
      .where(and(eq(digests.id, digest.id), isNull(digests.completedAt)));
  }
  return report;
}

export interface DigestRunReport {
  kind: DigestKind;
  periodKey: string;
  status: "sent" | "no_stories" | "done" | "cap_reached";
  sent?: number;
  failed?: number;
  skipped?: number;
}

/**
 * Zamanı gelen günlük özeti ve haftalık raporu oluşturur ve gönderir.
 * Gmail'in günde ~500 e-posta sınırına anlık e-postalarla birlikte sığmak
 * için özet e-postaları son 24 saatte `dailyCap` ile sınırlıdır.
 */
export async function sendDueDigests(
  db: Database,
  mailer: Mailer,
  deps: DigestDeps & { dailyCap: number; batchDelayMs?: number; now?: Date },
): Promise<DigestRunReport[]> {
  const now = deps.now ?? new Date();
  const reports: DigestRunReport[] = [];
  // Haftalık rapor önce: pazartesi sınır dolarsa daha seyrek olan gitsin.
  const due = dueDigests(now).sort((a, b) =>
    a.kind === "weekly" ? -1 : b.kind === "weekly" ? 1 : 0,
  );
  for (const { kind, periodKey } of due) {
    const digest = await ensureDigest(db, kind, periodKey, now, deps);
    if (!digest) {
      reports.push({ kind, periodKey, status: "no_stories" });
      continue;
    }
    if (digest.completedAt) {
      reports.push({ kind, periodKey, status: "done" });
      continue;
    }
    const room = deps.dailyCap - (await digestsSentLastDay(db, now));
    if (room <= 0) {
      reports.push({ kind, periodKey, status: "cap_reached" });
      continue;
    }
    const result = await sendDigest(db, mailer, digest, {
      siteUrl: deps.siteUrl,
      maxEmails: room,
      batchDelayMs: deps.batchDelayMs,
    });
    reports.push({
      kind,
      periodKey,
      status: result.capped ? "cap_reached" : "sent",
      sent: result.sent,
      failed: result.failed,
      skipped: result.skipped,
    });
  }
  return reports;
}
