import { and, asc, desc, eq, gte, sql } from "drizzle-orm";
import { Queue, type Job } from "bullmq";
import {
  ISSUE_INTRO_QUEUE,
  SEND_ISSUE_QUEUE,
  SEND_TEST_JOB,
  type IssueIntroJobData,
  type SendIssueJobData,
} from "@bulten/config/queues";
import { createDatabase, schema } from "@bulten/database";
import { createAiProvider } from "./ai/provider";
import { emailTransport } from "@bulten/config/email";
import { refreshCompanyReports } from "./companies/reports";
import { refreshCompanyFinancials } from "./companies/sec";
import { createMailer, type Mailer } from "./email/mailer";
import { env } from "./env";
import { fetchSource } from "./jobs/ingest";
import { writeIssueIntro } from "./pipeline/intro";
import { fetchWeeklyStockMoves } from "./companies/stocks";
import { sendDueDigests } from "./pipeline/send-digest";
import { edgeTts, ensureDailyPodcast } from "./pipeline/podcast";
import { sendInstantAlerts } from "./pipeline/send-instant";
import { createWebPushSender, sendPushAlerts } from "./pipeline/send-push";
import { claimDueIssues, sendIssue, sendTestIssue } from "./pipeline/send-issue";
import { summarizeStoriesInBatches, summarizeStory } from "./pipeline/summarize";
import { publishWithoutSummary, upgradeFallbackSummaries } from "./pipeline/fallback";
import { checkFeedHealth } from "./pipeline/health";
import { assignStoryThreads } from "./pipeline/threads";
import { GeminiClient } from "./ai/gemini";
import { GeminiThreadJudge } from "./ai/threads";
import { GeminiReleaseJudge } from "./ai/model-releases";
import { updateModelReleases } from "./pipeline/model-releases";
import { Redis } from "ioredis";

/**
 * Ücretsiz barındırma için tek seferlik çalışma: sürekli açık bir sunucu
 * yerine zamanlanmış bir görev (ör. GitHub Actions) bunu sık sık çağırır.
 *
 * Sırasıyla: kaynakları tarar, bekleyen hikâyeleri özetler, admin panelinin
 * kuyruğa bıraktığı işleri (giriş yazısı, test e-postası) yapar ve zamanı
 * gelen bültenleri gönderir; en sonda yeni yayınlanan haberleri anlık
 * abonelere iletir. Sonra kapanır. Redis'i yalnızca panelden gelen işleri
 * okumak için kullanır; böylece ücretsiz Redis kotası aşılmaz.
 */

/**
 * Ücretsiz katmanın günlük istek sınırına sığmak için: saatte en çok bu kadar
 * hikâye, toplu destekleyen sağlayıcıda SUMMARY_BATCH_SIZE'lık gruplarla
 * (varsayılan 45 hikâye = saatte 3 istek, günde ~72 istek).
 */
const MAX_SUMMARIES_PER_RUN = Number(process.env.MAX_SUMMARIES_PER_RUN || 45);
const SUMMARY_BATCH_SIZE = Number(process.env.SUMMARY_BATCH_SIZE || 15);
/** Bundan eski, hâlâ özetlenmemiş hikâyelerle uğraşılmaz. */
const SUMMARY_LOOKBACK_MS = 3 * 86_400_000;
/**
 * Bu kadar dakikadır özetlenemeyen haber, kaynak metninden hazırlanan geçici
 * kartla yayınlanır; Türkçe özet gelince kart güncellenir.
 */
const FALLBACK_AFTER_MS = Number(process.env.FALLBACK_AFTER_MINUTES || 30) * 60_000;
/** Bu kadar saattir yeni haber yayınlanmadıysa yöneticiye e-posta gider. */
const STALE_ALERT_MS = Number(process.env.STALE_ALERT_HOURS || 4) * 3_600_000;

const { db, close: closeDb } = createDatabase(env.DATABASE_URL, { max: 4 });
const connection = { url: env.REDIS_URL, maxRetriesPerRequest: null };
const started = Date.now();

const ai = createAiProvider(env);
const introWriter = ai?.introWriter ?? null;
const mailer: Mailer | null = createMailer(emailTransport(env));

async function step(name: string, fn: () => Promise<void>) {
  try {
    await fn();
  } catch (error) {
    // Bir adımın hatası diğerlerini durdurmasın; görev yine de başarısız sayılır.
    process.exitCode = 1;
    console.error(`[run-once] ${name} başarısız:`, error);
  }
}

async function ingest() {
  const active = await db.query.sources.findMany({ where: eq(schema.sources.isActive, true) });
  const noQueue = { add: async () => undefined as never };
  let newStories = 0;
  await Promise.all(
    active.map(async (source) => {
      try {
        const result = await fetchSource({ db, summarizeQueue: noQueue }, source.id);
        if (!result.skipped) newStories += result.newStoryIds.length;
      } catch (error) {
        console.warn(`[ingest] ${source.slug}: ${(error as Error).message}`);
      }
    }),
  );
  console.log(`[ingest] ${active.length} kaynak tarandı, ${newStories} yeni hikâye`);
}

/** Bu turda yapay zekâ özeti başarısız olduysa geçici kartları güncellemeyi deneme. */
let aiUnavailable = false;

async function summarize() {
  if (env.AUTO_PUBLISH) {
    // Otomatik yayında, daha önce özetlenip onay bekleyen haberler de yayına alınır.
    const published = await db
      .update(schema.stories)
      .set({
        status: "approved",
        publishedAt: sql`coalesce(${schema.stories.publishedAt}, now())`,
      })
      .where(eq(schema.stories.status, "summarized"))
      .returning({ id: schema.stories.id });
    if (published.length > 0) {
      console.log(`[summarize] onay bekleyen ${published.length} haber yayına alındı`);
    }
  }
  if (!ai) {
    console.warn("[summarize] yapay zekâ anahtarı yok: özetleme atlandı.");
    return;
  }
  // Sürekli çalışan worker'daki 10 dakikalık bekleme burada yok: toplama adımı
  // tüm kaynakları az önce taradı, yani aynı haberin diğer kaynakları da geldi.
  // Böylece yeni haber, bir sonraki turu beklemeden aynı turda yayına çıkar.
  const now = new Date();
  const pending = await db
    .select({ id: schema.stories.id })
    .from(schema.stories)
    .where(
      and(
        eq(schema.stories.status, "new"),
        gte(schema.stories.firstSeenAt, new Date(now.getTime() - SUMMARY_LOOKBACK_MS)),
      ),
    )
    .orderBy(desc(schema.stories.importanceScore), asc(schema.stories.firstSeenAt))
    .limit(MAX_SUMMARIES_PER_RUN);

  if (ai.batchSummarizer) {
    const report = await summarizeStoriesInBatches(
      db,
      ai.batchSummarizer,
      pending.map((row) => row.id),
      {
        dailyBudgetUsd: env.LLM_DAILY_BUDGET_USD,
        batchSize: SUMMARY_BATCH_SIZE,
        autoPublish: env.AUTO_PUBLISH,
      },
    );
    aiUnavailable = report.failed > 0 || report.stoppedEarly === "rate_limited";
    console.log(
      `[summarize] ${ai.name}: ${report.summarized}/${pending.length} hikâye özetlendi` +
        (report.failed ? `, ${report.failed} başarısız` : "") +
        (report.stoppedEarly ? ` (durdu: ${report.stoppedEarly}, kalanlar sonraki çalışmada)` : ""),
    );
    return;
  }

  let done = 0;
  for (const { id } of pending) {
    try {
      const outcome = await summarizeStory(db, ai.summarizer, id, {
        dailyBudgetUsd: env.LLM_DAILY_BUDGET_USD,
        autoPublish: env.AUTO_PUBLISH,
      });
      if (outcome.status === "skipped" && outcome.reason === "budget_exceeded") {
        console.warn("[summarize] günlük bütçe doldu, kalanlar sonraki çalışmaya kaldı");
        break;
      }
      if (outcome.status === "summarized") done++;
    } catch (error) {
      console.warn(`[summarize] ${id}: ${(error as Error).message}`);
    }
  }
  console.log(`[summarize] ${ai.name}: ${done}/${pending.length} hikâye özetlendi`);
}

/**
 * Akışın durmaması için: önce geçici kartla yayınlanmış haberlerin Türkçe
 * özetini yeniden dener, sonra uzun süredir özetlenemeyen haberleri geçici
 * kartla yayınlar.
 */
async function keepFeedFlowing() {
  if (ai?.batchSummarizer && !aiUnavailable) {
    try {
      const upgraded = await upgradeFallbackSummaries(db, ai.batchSummarizer, {
        lookbackMs: SUMMARY_LOOKBACK_MS,
        limit: SUMMARY_BATCH_SIZE,
      });
      if (upgraded > 0) console.log(`[fallback] ${upgraded} geçici kart Türkçe özetle güncellendi`);
    } catch (error) {
      console.warn(`[fallback] geçici kartlar güncellenemedi: ${(error as Error).message}`);
    }
  }
  const published = await publishWithoutSummary(db, {
    olderThanMs: FALLBACK_AFTER_MS,
    lookbackMs: SUMMARY_LOOKBACK_MS,
    limit: MAX_SUMMARIES_PER_RUN,
  });
  if (published > 0) {
    console.warn(
      `[fallback] özetlenemeyen ${published} haber kaynak metniyle geçici olarak yayınlandı`,
    );
  }
}

/**
 * Aynı olayın gelişmelerini tek "hikâye" (zaman çizelgesi) altında toplar.
 * Gemini varsa adayları tek istekte onaylatır; yoksa yalnız çok benzer başlıklar bağlanır.
 */
async function storyThreads() {
  if (aiUnavailable) {
    console.log("[hikâye] yapay zekâ bu turda yoğun; hikâye eşleştirme sonraki çalışmaya kaldı");
    return;
  }
  const judge = env.GEMINI_API_KEY
    ? new GeminiThreadJudge(new GeminiClient(env.GEMINI_API_KEY), env.GEMINI_MODEL)
    : null;
  const report = await assignStoryThreads(db, { judge });
  if (report.checked > 0 || report.asked > 0) {
    console.log(
      `[hikâye] ${report.checked} haber denendi, ${report.asked} çift soruldu, ` +
        `${report.created} yeni hikâye, ${report.joined} haber mevcut hikâyeye eklendi`,
    );
  }
}

/** Şirketlerin resmî duyuru sayfalarındaki yeni model çıkışlarını takvime ekler. */
async function modelReleases() {
  const judge = env.GEMINI_API_KEY
    ? new GeminiReleaseJudge(new GeminiClient(env.GEMINI_API_KEY), env.GEMINI_MODEL)
    : null;
  const report = await updateModelReleases(db, { judge });
  console.log(
    `[takvim] ${report.newPosts} yeni resmî yazı, ${report.asked} yazıya bakıldı, ` +
      `eklenen: ${report.added.join(", ") || "yok"}` +
      (report.failed.length ? `, okunamayan: ${report.failed.join("; ")}` : ""),
  );
}

/** Uzun süredir yeni haber yoksa yöneticiyi e-postayla uyarır. */
async function feedHealth() {
  const redis = new Redis(env.REDIS_URL, { maxRetriesPerRequest: 2, lazyConnect: true });
  try {
    const health = await checkFeedHealth(db, {
      staleMs: STALE_ALERT_MS,
      adminEmail: process.env.ADMIN_EMAIL?.trim() || undefined,
      mailer,
      siteUrl: env.SITE_URL,
      store: {
        setOnce: async (key, ttl) => (await redis.set(key, "1", "EX", ttl, "NX")) === "OK",
      },
    });
    if (health.stale) {
      console.warn(
        `[health] son haber: ${health.lastPublishedAt?.toISOString() ?? "yok"}` +
          (health.alerted ? " — yöneticiye uyarı e-postası gönderildi" : ""),
      );
    }
  } finally {
    redis.disconnect();
  }
}

/** Panelin bıraktığı bekleyen işleri sırayla alır, işler ve kuyruktan siler. */
async function drain<T>(name: string, handle: (job: Job<T>) => Promise<void>) {
  const queue = new Queue<T>(name, { connection });
  try {
    const jobs = await queue.getJobs(["waiting", "prioritized", "delayed"]);
    for (const job of jobs) {
      try {
        await handle(job);
      } catch (error) {
        console.warn(`[${name}] ${job.id}: ${(error as Error).message}`);
      }
      await job.remove();
    }
  } finally {
    await queue.close();
  }
}

async function panelJobs() {
  await drain<IssueIntroJobData>(ISSUE_INTRO_QUEUE, async (job) => {
    if (!introWriter) return console.warn("[issue-intro] yapay zekâ anahtarı yok, atlandı");
    const outcome = await writeIssueIntro(db, introWriter, job.data.issueId, {
      dailyBudgetUsd: env.LLM_DAILY_BUDGET_USD,
    });
    console.log(`[issue-intro] ${job.data.issueId}: ${outcome.status}`);
  });
  await drain<SendIssueJobData>(SEND_ISSUE_QUEUE, async (job) => {
    if (job.name !== SEND_TEST_JOB || !job.data.testRecipient) return;
    if (!mailer) return console.warn("[send-issue] e-posta ayarlı değil, test atlandı");
    const sent = await sendTestIssue(db, mailer, job.data.issueId, job.data.testRecipient, {
      siteUrl: env.SITE_URL,
    });
    console.log(`[send-issue] test e-postası: ${sent ? "gönderildi" : "haber yok"}`);
  });
}

async function sendDue() {
  if (!mailer) {
    // Alan adı/Resend ayarlanana kadar bültenler "zamanlandı" durumunda bekler.
    console.warn("[send-issue] e-posta servisi ayarlı değil: bülten gönderimi atlandı.");
    return;
  }
  await claimDueIssues(db);
  // Önceki çalışmada yarıda kalanlar da dahil "gönderiliyor" olan her bülten.
  const sending = await db
    .select({ id: schema.issues.id })
    .from(schema.issues)
    .where(eq(schema.issues.status, "sending"));
  for (const { id } of sending) {
    const outcome = await sendIssue(db, mailer, id, { siteUrl: env.SITE_URL, batchDelayMs: 600 });
    console.log(`[send-issue] ${id}: ${JSON.stringify(outcome)}`);
  }
}

/** Yeni yayınlanan haberleri anlık aboneliği olanlara, seçtikleri konulara göre gönderir. */
async function sendInstant() {
  if (!mailer) {
    console.warn("[instant] e-posta servisi ayarlı değil: anlık e-postalar atlandı.");
    return;
  }
  const report = await sendInstantAlerts(db, mailer, { siteUrl: env.SITE_URL, batchDelayMs: 600 });
  console.log(
    `[instant] ${report.subscribers} anlık abone, ${report.emails} e-posta (${report.stories} haber)` +
      (report.failed ? `, ${report.failed} başarısız` : ""),
  );
}

/** "Çok önemli" haberleri bildirime izin veren telefon ve tarayıcılara gönderir. */
async function sendPush() {
  const sender = await createWebPushSender(db, env.SITE_URL);
  const report = await sendPushAlerts(db, sender, { siteUrl: env.SITE_URL });
  if (report.stories > 0 || report.removed > 0) {
    console.log(
      `[push] ${report.stories} "Çok önemli" haber, ${report.sent} bildirim` +
        (report.failed ? `, ${report.failed} başarısız` : "") +
        (report.removed ? `, ${report.removed} geçersiz kayıt silindi` : ""),
    );
  }
}

/**
 * Gmail'in günde ~500 e-posta sınırı anlık e-postalarla paylaşılır: özet
 * e-postaları son 24 saatte en çok bu kadar (kalanlar sonraki çalışmada).
 */
const DIGEST_DAILY_CAP = Number(process.env.DIGEST_DAILY_CAP || 300);

/** Her sabah 08:00 (TR) günlük özet, pazartesi sabahı haftalık AI raporu. */
async function sendDigests() {
  if (!mailer) {
    console.warn("[digest] e-posta servisi ayarlı değil: özet e-postaları atlandı.");
    return;
  }
  const reports = await sendDueDigests(db, mailer, {
    siteUrl: env.SITE_URL,
    introWriter,
    dailyBudgetUsd: env.LLM_DAILY_BUDGET_USD,
    fetchStocks: () => fetchWeeklyStockMoves(),
    dailyCap: DIGEST_DAILY_CAP,
    batchDelayMs: 600,
  });
  for (const report of reports) {
    if (report.status === "done") continue;
    console.log(`[digest] ${JSON.stringify(report)}`);
  }
}

/** Her sabah 08:00'den (TR) sonra günün öne çıkan haberlerini sesli bültene çevirir. */
async function dailyPodcast() {
  const report = await ensureDailyPodcast(db, edgeTts, { siteUrl: env.SITE_URL });
  if (report.status === "created" || report.status === "no_stories") {
    console.log(`[podcast] ${JSON.stringify(report)}`);
  }
}

/** Halka açık AI şirketlerinin yıllık bilançoları (SEC); haftada bir yenilenir. */
async function companyFinancials() {
  const report = await refreshCompanyFinancials(db);
  console.log(
    `[companies] ${report.refreshed.length} şirketin bilançosu yenilendi, ${report.skipped} güncel` +
      (report.failed.length ? `, başarısız: ${report.failed.join(", ")}` : ""),
  );
}

/** Son 5 yılın çeyreklik/yıllık SEC raporlarındaki tam mali tablolar; her tur birkaç rapor. */
async function companyReports() {
  const report = await refreshCompanyReports(db);
  console.log(
    `[reports] ${report.fetched} yeni rapor (${report.companies} şirket)` +
      (report.failed.length ? `, başarısız: ${report.failed.join(", ")}` : ""),
  );
}

try {
  await db.execute(sql`select 1`);
  await step("panel işleri", panelJobs);
  await step("bülten gönderimi", sendDue);
  await step("toplama", ingest);
  await step("özetleme", summarize);
  await step("akış güvencesi", keepFeedFlowing);
  await step("hikâyeler", storyThreads);
  await step("model takvimi", modelReleases);
  await step("anlık bildirimler", sendPush);
  await step("anlık e-postalar", sendInstant);
  await step("sesli bülten", dailyPodcast);
  await step("özet e-postaları", sendDigests);
  await step("şirket bilançoları", companyFinancials);
  await step("şirket raporları", companyReports);
  await step("akış kontrolü", feedHealth);
} finally {
  await closeDb();
  console.log(`[run-once] bitti (${Math.round((Date.now() - started) / 1000)} sn)`);
}
