import { createHash } from "node:crypto";
import { and, desc, eq, gte, inArray, isNotNull, isNull, ne, or, sql } from "drizzle-orm";
import { findCompaniesInText, getCompany } from "@bulten/config/companies";
import { hasFilter, matchesFilter, type TopicFilter } from "@bulten/config/topics";
import { renderInstantAlert, type IssueEmailStory } from "@bulten/email-templates";
import { schema, type Database } from "@bulten/database";
import { PermanentSendError, type Mailer, type OutgoingEmail } from "../email/mailer";
import { FALLBACK_SUMMARY_MODEL } from "./fallback";
import { BATCH_SIZE } from "./send-issue";
import { primarySourceNames } from "./source-names";

const { instantDeliveries, stories, storySummaries, storyTags, subscribers, tags } = schema;

/** Bundan eski haberler anlık e-postaya girmez (worker uzun süre durmuş olsa bile). */
export const INSTANT_LOOKBACK_MS = 24 * 60 * 60 * 1000;
/** Bir e-postada en çok bu kadar haber; fazlası "gönderildi" sayılır, sitede okunur. */
export const MAX_STORIES_PER_EMAIL = 10;

export interface InstantOptions {
  siteUrl: string;
  batchDelayMs?: number;
  now?: Date;
}

export interface InstantReport {
  subscribers: number;
  emails: number;
  stories: number;
  failed: number;
}

interface CandidateStory {
  id: string;
  card: IssueEmailStory;
  text: string;
  categories: string[];
  /** Haberde anılan şirketlerin slug'ları. */
  companies: string[];
  publishedAt: Date;
}

export interface Subscription extends TopicFilter {
  frequency: string;
  companies: string[];
}

/**
 * Haber bu aboneye anlık gitmeli mi.
 * - Takip edilen şirketlerden biri haberde geçiyorsa her zaman gider.
 * - Anlık abonelikte seçilen konulara uyan haberler de gider.
 * - Anlık abone hiç konu seçmemişse: şirket takip etmiyorsa her haber,
 *   ediyorsa yalnız o şirketlerin haberleri ("sadece firmaya özel" takip).
 * - Haftalık abonede yalnız takip edilen şirketlerin haberleri anlık gelir.
 */
export function matchesSubscription(
  story: Pick<CandidateStory, "text" | "categories" | "companies">,
  subscription: Subscription,
): boolean {
  if (subscription.companies.some((slug) => story.companies.includes(slug))) return true;
  if (subscription.frequency !== "instant") return false;
  if (hasFilter(subscription)) return matchesFilter(story, subscription);
  return subscription.companies.length === 0;
}

/** Son 24 saatte yayınlanmış, özeti olan haberler; en önemliden başlayarak. */
async function recentStories(db: Database, siteUrl: string, since: Date) {
  const rows = await db
    .select({
      id: stories.id,
      slug: stories.slug,
      primaryUrl: stories.primaryUrl,
      publishedAt: stories.publishedAt,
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
        gte(stories.publishedAt, since),
        // Kaynak metninden hazırlanan geçici kart Türkçe özeti gelince gönderilir.
        or(isNull(storySummaries.model), ne(storySummaries.model, FALLBACK_SUMMARY_MODEL)),
      ),
    )
    .orderBy(desc(stories.importanceScore), desc(stories.publishedAt));
  if (rows.length === 0) return [];

  const tagRows = await db
    .select({ storyId: storyTags.storyId, slug: tags.slug })
    .from(storyTags)
    .innerJoin(tags, eq(storyTags.tagId, tags.id))
    .where(
      inArray(
        storyTags.storyId,
        rows.map((row) => row.id),
      ),
    );

  const sourceNames = await primarySourceNames(db, rows);

  return rows.map((row): CandidateStory => ({
    id: row.id,
    card: {
      title: row.title,
      whatHappened: row.whatHappened,
      whyItMatters: row.whyItMatters,
      url: new URL(`/haber/${row.slug}`, siteUrl).toString(),
      sourceUrl: row.primaryUrl,
      sourceName: sourceNames.get(row.id),
    },
    text: `${row.title} ${row.whatHappened} ${row.whyItMatters}`,
    categories: tagRows.filter((t) => t.storyId === row.id).map((t) => t.slug),
    companies: findCompaniesInText(
      { title: row.title, body: `${row.whatHappened} ${row.whyItMatters}` },
      Number.POSITIVE_INFINITY,
    ).map((company) => company.slug),
    publishedAt: row.publishedAt!,
  }));
}

/**
 * Anlık aboneliği olan her aboneye, son çalışmadan beri yayınlanan ve
 * seçtiği konulara uyan haberleri tek bir e-postada gönderir. Her haber bir
 * aboneye yalnızca bir kez gider; abone olmadan önce yayınlanan haberler
 * gönderilmez.
 */
export async function sendInstantAlerts(
  db: Database,
  mailer: Mailer,
  options: InstantOptions,
): Promise<InstantReport> {
  const now = options.now ?? new Date();
  const report: InstantReport = { subscribers: 0, emails: 0, stories: 0, failed: 0 };

  const audience = await db
    .select({
      id: subscribers.id,
      email: subscribers.email,
      unsubscribeToken: subscribers.unsubscribeToken,
      frequency: subscribers.frequency,
      keywords: subscribers.keywords,
      categories: subscribers.categories,
      companies: subscribers.companies,
      confirmedAt: subscribers.confirmedAt,
      createdAt: subscribers.createdAt,
    })
    .from(subscribers)
    .where(
      and(
        eq(subscribers.status, "active"),
        // Haftalık aboneler de takip ettikleri şirketlerin haberlerini anlık alır.
        or(eq(subscribers.frequency, "instant"), sql`cardinality(${subscribers.companies}) > 0`),
      ),
    );
  report.subscribers = audience.length;
  if (audience.length === 0) return report;

  const candidates = await recentStories(
    db,
    options.siteUrl,
    new Date(now.getTime() - INSTANT_LOOKBACK_MS),
  );
  if (candidates.length === 0) return report;

  const alreadySent = await db
    .select({ subscriberId: instantDeliveries.subscriberId, storyId: instantDeliveries.storyId })
    .from(instantDeliveries)
    .where(
      inArray(
        instantDeliveries.storyId,
        candidates.map((story) => story.id),
      ),
    );
  const sentKeys = new Set(alreadySent.map((row) => `${row.subscriberId}:${row.storyId}`));

  const pending: { subscriber: (typeof audience)[number]; matched: CandidateStory[] }[] = [];
  for (const subscriber of audience) {
    const since = subscriber.confirmedAt ?? subscriber.createdAt;
    const matched = candidates.filter(
      (story) =>
        story.publishedAt >= since &&
        !sentKeys.has(`${subscriber.id}:${story.id}`) &&
        matchesSubscription(story, subscriber),
    );
    if (matched.length > 0) pending.push({ subscriber, matched });
  }

  const batchSize = mailer.maxBatchSize ?? BATCH_SIZE;
  for (let i = 0; i < pending.length; i += batchSize) {
    const group = pending.slice(i, i + batchSize);
    const emails: OutgoingEmail[] = await Promise.all(
      group.map(async ({ subscriber, matched }) => {
        const token = { token: subscriber.unsubscribeToken };
        const link = (path: string) => {
          const url = new URL(path, options.siteUrl);
          url.search = new URLSearchParams(token).toString();
          return url.toString();
        };
        const email = await renderInstantAlert({
          siteUrl: options.siteUrl,
          stories: matched.slice(0, MAX_STORIES_PER_EMAIL).map((story) => story.card),
          topics: [
            ...subscriber.companies.map((slug) => getCompany(slug)?.name ?? slug),
            ...(subscriber.frequency === "instant"
              ? [...subscriber.keywords, ...subscriber.categories]
              : []),
          ],
          preferencesUrl: link("/abonelik/tercihler"),
          unsubscribeUrl: link("/abonelik/cik"),
        });
        return {
          to: subscriber.email,
          ...email,
          headers: {
            "List-Unsubscribe": `<${link("/api/abonelik/cik")}>`,
            "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
          },
          tags: [
            { name: "kind", value: "instant" },
            { name: "subscriber_id", value: subscriber.id },
          ],
        };
      }),
    );

    // Aynı içerik yeniden denenirse Resend ikinci kez göndermez.
    const idempotencyKey = `instant-${createHash("sha256")
      .update(
        group.map((p) => `${p.subscriber.id}:${p.matched.map((s) => s.id).join(",")}`).join(";"),
      )
      .digest("hex")
      .slice(0, 32)}`;

    let ids: string[] | null = null;
    let error: string | null = null;
    try {
      ids = await mailer.sendBatch(emails, idempotencyKey);
    } catch (err) {
      if (!(err instanceof PermanentSendError)) throw err;
      error = err.message.slice(0, 500);
    }

    const sentAt = new Date();
    await db
      .insert(instantDeliveries)
      .values(
        group.flatMap(({ subscriber, matched }, index) =>
          matched.map((story) => ({
            subscriberId: subscriber.id,
            storyId: story.id,
            status: ids ? ("sent" as const) : ("failed" as const),
            providerMessageId: ids?.[index] ?? null,
            error,
            sentAt: ids ? sentAt : null,
          })),
        ),
      )
      .onConflictDoNothing();

    if (ids) {
      report.emails += group.length;
      report.stories += group.reduce((total, p) => total + p.matched.length, 0);
    } else {
      report.failed += group.length;
    }
    if (options.batchDelayMs && i + batchSize < pending.length) {
      await new Promise((r) => setTimeout(r, options.batchDelayMs));
    }
  }
  return report;
}
