import {
  and,
  desc,
  eq,
  gte,
  inArray,
  isNotNull,
  isNull,
  ne,
  notExists,
  or,
  sql,
} from "drizzle-orm";
import { schema, type Database } from "@bulten/database";
import { getVapidKeys } from "@bulten/database/push";
import { FALLBACK_SUMMARY_MODEL } from "./fallback";

const { pushSentStories, pushSubscriptions, stories, storySummaries } = schema;

/** Bundan eski "Çok önemli" haberler bildirilmez (worker uzun süre durmuş olsa bile). */
export const PUSH_LOOKBACK_MS = 6 * 60 * 60 * 1000;
/** Bir çalışmada en çok bu kadar haber bildirilir; telefon bildirimle dolmasın. */
export const MAX_PUSH_STORIES_PER_RUN = 3;
/** Üst üste bu kadar başarısız gönderimden sonra kayıt silinir. */
export const MAX_PUSH_FAILURES = 5;
const BODY_MAX = 160;

export interface PushPayload {
  title: string;
  body: string;
  url: string;
  tag: string;
}

export interface PushTarget {
  endpoint: string;
  keys: { p256dh: string; auth: string };
}

/**
 * Tek bir tarayıcıya bildirim gönderir. Push servisinin HTTP durum kodunu
 * döndürür ya da hata fırlatır (hatanın statusCode alanı varsa o kullanılır).
 */
export type PushSender = (target: PushTarget, payload: PushPayload) => Promise<unknown>;

export interface PushReport {
  stories: number;
  sent: number;
  removed: number;
  failed: number;
}

export function shorten(text: string, max = BODY_MAX): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max);
  const space = cut.lastIndexOf(" ");
  return `${cut.slice(0, space > max / 2 ? space : max).replace(/[,;:.\s]+$/, "")}…`;
}

function statusOf(error: unknown): number | undefined {
  const code = (error as { statusCode?: unknown } | null)?.statusCode;
  return typeof code === "number" ? code : undefined;
}

/**
 * Yapay zekânın "Çok önemli" (piyasayı çok etkileyebilir) işaretlediği yeni
 * haberleri, bildirime izin vermiş tüm tarayıcılara gönderir. Her haber bir
 * kez bildirilir; geçici kartlar Türkçe özet gelince bildirilir.
 */
export async function sendPushAlerts(
  db: Database,
  send: PushSender,
  options: { siteUrl: string; now?: Date },
): Promise<PushReport> {
  const now = options.now ?? new Date();
  const report: PushReport = { stories: 0, sent: 0, removed: 0, failed: 0 };

  const candidates = await db
    .select({
      id: stories.id,
      slug: stories.slug,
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
        gte(stories.publishedAt, new Date(now.getTime() - PUSH_LOOKBACK_MS)),
        eq(storySummaries.marketMoving, true),
        or(isNull(storySummaries.model), ne(storySummaries.model, FALLBACK_SUMMARY_MODEL)),
        notExists(
          db
            .select({ one: sql`1` })
            .from(pushSentStories)
            .where(eq(pushSentStories.storyId, stories.id)),
        ),
      ),
    )
    .orderBy(desc(stories.publishedAt))
    .limit(MAX_PUSH_STORIES_PER_RUN);
  if (candidates.length === 0) return report;

  const audience = await db
    .select({
      id: pushSubscriptions.id,
      endpoint: pushSubscriptions.endpoint,
      p256dh: pushSubscriptions.p256dh,
      auth: pushSubscriptions.auth,
    })
    .from(pushSubscriptions);

  const gone = new Set<string>();
  for (const story of candidates) {
    // Önce "gönderildi" diye işaretlenir: yarıda kesilen bir çalışma aynı
    // haberi ikinci kez bildirmesin (kaçan bildirim, çift bildirimden iyidir).
    const claimed = await db
      .insert(pushSentStories)
      .values({ storyId: story.id })
      .onConflictDoNothing()
      .returning({ storyId: pushSentStories.storyId });
    if (claimed.length === 0) continue;
    report.stories++;

    const payload: PushPayload = {
      title: `Çok önemli: ${story.title}`,
      body: shorten(story.whatHappened),
      url: new URL(`/haber/${story.slug}`, options.siteUrl).toString(),
      tag: `haber-${story.id}`,
    };
    let delivered = 0;
    const ok: string[] = [];
    const failedIds: string[] = [];
    for (const sub of audience) {
      if (gone.has(sub.id)) continue;
      try {
        await send(
          { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
          payload,
        );
        delivered++;
        ok.push(sub.id);
      } catch (error) {
        const status = statusOf(error);
        if (status === 404 || status === 410) {
          // Kullanıcı izni kaldırmış ya da tarayıcıyı silmiş.
          gone.add(sub.id);
        } else {
          failedIds.push(sub.id);
          report.failed++;
        }
      }
    }
    report.sent += delivered;
    await db
      .update(pushSentStories)
      .set({ recipients: delivered })
      .where(eq(pushSentStories.storyId, story.id));
    if (ok.length > 0) {
      await db
        .update(pushSubscriptions)
        .set({ failures: 0, lastSentAt: new Date() })
        .where(inArray(pushSubscriptions.id, ok));
    }
    if (failedIds.length > 0) {
      await db
        .update(pushSubscriptions)
        .set({ failures: sql`${pushSubscriptions.failures} + 1` })
        .where(inArray(pushSubscriptions.id, failedIds));
    }
  }

  const removed = await db
    .delete(pushSubscriptions)
    .where(
      or(
        gone.size > 0 ? inArray(pushSubscriptions.id, [...gone]) : sql`false`,
        gte(pushSubscriptions.failures, MAX_PUSH_FAILURES),
      ),
    )
    .returning({ id: pushSubscriptions.id });
  report.removed = removed.length;
  return report;
}

/** web-push kütüphanesiyle gönderen; anahtarlar veritabanından gelir. */
export async function createWebPushSender(db: Database, siteUrl: string): Promise<PushSender> {
  const { default: webpush } = await import("web-push");
  const keys = await getVapidKeys(db);
  // Push servisleri sorun olduğunda ulaşabilecekleri bir adres ister.
  const subject = siteUrl.startsWith("https://") ? siteUrl : "mailto:bulteninvesting@gmail.com";
  webpush.setVapidDetails(subject, keys.publicKey, keys.privateKey);
  return (target, payload) =>
    webpush.sendNotification(target, JSON.stringify(payload), {
      TTL: 12 * 60 * 60,
      urgency: "high",
      timeout: 15_000,
    });
}
