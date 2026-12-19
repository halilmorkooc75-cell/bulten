import { createHash } from "node:crypto";
import { and, asc, eq, inArray, lte, sql } from "drizzle-orm";
import {
  personalize,
  renderWeeklyIssue,
  type IssueEmailStory,
  type RenderedEmail,
} from "@bulten/email-templates";
import { schema, type Database } from "@bulten/database";
import { PermanentSendError, type Mailer, type OutgoingEmail } from "../email/mailer";
import { primarySourceNames } from "./source-names";

const { issueDeliveries, issueItems, issues, stories, storySummaries, subscribers } = schema;

/** Resend toplu gönderim sınırı. */
export const BATCH_SIZE = 100;

export interface SendOptions {
  siteUrl: string;
  /** Resend hız sınırına takılmamak için batch'ler arası bekleme. */
  batchDelayMs?: number;
  now?: () => Date;
}

const url = (siteUrl: string, path: string) => new URL(path, siteUrl).toString();

/**
 * Zamanı gelmiş bültenleri "gönderiliyor" durumuna alır. Aynı anda iki
 * zamanlayıcı çalışsa da bir bülten yalnızca bir kez alınır.
 */
export async function claimDueIssues(db: Database, now = new Date()): Promise<string[]> {
  const rows = await db
    .update(issues)
    .set({ status: "sending" })
    .where(and(eq(issues.status, "scheduled"), lte(issues.scheduledFor, now)))
    .returning({ id: issues.id });
  return rows.map((row) => row.id);
}

/** Bülteni bir kez çizer; aboneye özel tek şey çıkış bağlantısıdır. */
export async function renderIssue(
  db: Database,
  issueId: string,
  siteUrl: string,
): Promise<RenderedEmail | null> {
  const issue = await db.query.issues.findFirst({
    where: eq(issues.id, issueId),
    with: {
      items: {
        orderBy: asc(issueItems.position),
        with: { story: { with: { summaries: { where: eq(storySummaries.lang, "tr") } } } },
      },
    },
  });
  if (!issue) return null;

  const sourceNames = await primarySourceNames(
    db,
    issue.items.map(({ story }) => story),
  );
  const cards: IssueEmailStory[] = issue.items.flatMap(({ story }) => {
    const summary = story.summaries[0];
    if (!summary) return [];
    return [
      {
        title: summary.title,
        whatHappened: summary.whatHappened,
        whyItMatters: summary.whyItMatters,
        url: url(siteUrl, `/haber/${story.slug}`),
        sourceUrl: story.primaryUrl,
        sourceName: sourceNames.get(story.id),
      },
    ];
  });
  if (cards.length === 0) return null;

  return renderWeeklyIssue({
    siteUrl,
    issue: {
      number: issue.number,
      title: issue.title,
      intro: issue.intro?.trim() || null,
      url: url(siteUrl, `/bultenler/${issue.slug}`),
    },
    stories: cards,
  });
}

/** Gönderim ilk başladığında haftalık e-posta isteyen aktif aboneleri listeye yazar. */
async function snapshotAudience(db: Database, issueId: string): Promise<void> {
  const [existing] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(issueDeliveries)
    .where(eq(issueDeliveries.issueId, issueId));
  if (existing && existing.count > 0) return;

  await db.execute(sql`
    insert into ${issueDeliveries} (issue_id, subscriber_id)
    select ${issueId}, ${subscribers.id} from ${subscribers}
    where ${subscribers.status} = 'active' and ${subscribers.weeklyReport} = true
    on conflict do nothing
  `);
}

export function buildOutgoing(
  rendered: RenderedEmail,
  recipient: { email: string; unsubscribeToken: string; subscriberId: string },
  issueId: string,
  siteUrl: string,
): OutgoingEmail {
  const pageUrl = new URL("/abonelik/cik", siteUrl);
  pageUrl.searchParams.set("token", recipient.unsubscribeToken);
  const oneClickUrl = new URL("/api/abonelik/cik", siteUrl);
  oneClickUrl.searchParams.set("token", recipient.unsubscribeToken);

  const preferencesUrl = new URL("/abonelik/tercihler", siteUrl);
  preferencesUrl.searchParams.set("token", recipient.unsubscribeToken);

  const email = personalize(rendered, pageUrl.toString(), preferencesUrl.toString());
  return {
    to: recipient.email,
    subject: email.subject,
    html: email.html,
    text: email.text,
    headers: {
      // RFC 8058: Gmail ve Outlook'taki "Aboneliği iptal et" düğmesi.
      "List-Unsubscribe": `<${oneClickUrl.toString()}>`,
      "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
    },
    tags: [
      { name: "issue_id", value: issueId },
      { name: "subscriber_id", value: recipient.subscriberId },
    ],
  };
}

export type SendOutcome =
  | { status: "sent"; sent: number; failed: number; skipped: number }
  | { status: "skipped"; reason: "not_sending" | "empty_issue" };

/**
 * Bülteni bekleyen tüm alıcılara 100'erli gruplar hâlinde gönderir. Yarıda
 * kesilirse yeniden çağrılabilir: gönderilmiş alıcılar atlanır ve aynı grup
 * aynı idempotency anahtarıyla gittiği için Resend tekrar göndermez.
 */
export async function sendIssue(
  db: Database,
  mailer: Mailer,
  issueId: string,
  options: SendOptions,
): Promise<SendOutcome> {
  const now = options.now ?? (() => new Date());
  const issue = await db.query.issues.findFirst({ where: eq(issues.id, issueId) });
  if (issue?.status !== "sending") return { status: "skipped", reason: "not_sending" };

  const rendered = await renderIssue(db, issueId, options.siteUrl);
  if (!rendered) {
    // Haber kalmamış bir bülten gönderilmez; editör düzeltsin diye taslağa döner.
    await db.update(issues).set({ status: "draft" }).where(eq(issues.id, issueId));
    return { status: "skipped", reason: "empty_issue" };
  }

  await snapshotAudience(db, issueId);
  let sent = 0;
  let failed = 0;
  let skipped = 0;

  for (;;) {
    const batch = await db
      .select({
        id: issueDeliveries.id,
        subscriberId: subscribers.id,
        email: subscribers.email,
        status: subscribers.status,
        unsubscribeToken: subscribers.unsubscribeToken,
      })
      .from(issueDeliveries)
      .innerJoin(subscribers, eq(issueDeliveries.subscriberId, subscribers.id))
      .where(and(eq(issueDeliveries.issueId, issueId), eq(issueDeliveries.status, "pending")))
      .orderBy(asc(issueDeliveries.id))
      .limit(mailer.maxBatchSize ?? BATCH_SIZE);
    if (batch.length === 0) break;

    // Liste çıkarıldıktan sonra ayrılan ya da adresi geçersizleşen aboneye gönderme.
    const gone = batch.filter((row) => row.status !== "active");
    if (gone.length > 0) {
      await db
        .update(issueDeliveries)
        .set({ status: "failed", error: "gönderimden önce abonelik sona erdi" })
        .where(
          inArray(
            issueDeliveries.id,
            gone.map((row) => row.id),
          ),
        );
      skipped += gone.length;
    }
    const recipients = batch.filter((row) => row.status === "active");
    if (recipients.length === 0) continue;

    const idempotencyKey = `issue-${issueId}-${createHash("sha256")
      .update(recipients.map((row) => row.id).join(","))
      .digest("hex")
      .slice(0, 32)}`;
    const emails = recipients.map((row) => buildOutgoing(rendered, row, issueId, options.siteUrl));

    try {
      const ids = await mailer.sendBatch(emails, idempotencyKey);
      const sentAt = now();
      await db.transaction(async (tx) => {
        for (const [i, row] of recipients.entries()) {
          await tx
            .update(issueDeliveries)
            .set({ status: "sent", providerMessageId: ids[i] ?? null, sentAt })
            .where(eq(issueDeliveries.id, row.id));
        }
      });
      sent += recipients.length;
    } catch (error) {
      if (!(error instanceof PermanentSendError)) throw error;
      await db
        .update(issueDeliveries)
        .set({ status: "failed", error: error.message.slice(0, 500) })
        .where(
          inArray(
            issueDeliveries.id,
            recipients.map((row) => row.id),
          ),
        );
      failed += recipients.length;
    }

    if (options.batchDelayMs) await new Promise((r) => setTimeout(r, options.batchDelayMs));
  }

  await db.transaction(async (tx) => {
    await tx.update(issues).set({ status: "sent", sentAt: now() }).where(eq(issues.id, issueId));
    // Bültene giren haberler artık "bültende yayınlandı" durumunda.
    await tx
      .update(stories)
      .set({ status: "published" })
      .where(
        and(
          eq(stories.status, "approved"),
          inArray(
            stories.id,
            db
              .select({ id: issueItems.storyId })
              .from(issueItems)
              .where(eq(issueItems.issueId, issueId)),
          ),
        ),
      );
  });
  return { status: "sent", sent, failed, skipped };
}

/** Bültenin "[Test]" kopyasını tek bir adrese gönderir; gönderim kayıtlarına dokunmaz. */
export async function sendTestIssue(
  db: Database,
  mailer: Mailer,
  issueId: string,
  to: string,
  options: SendOptions,
): Promise<boolean> {
  const rendered = await renderIssue(db, issueId, options.siteUrl);
  if (!rendered) return false;
  const email = buildOutgoing(
    { ...rendered, subject: `[Test] ${rendered.subject}` },
    { email: to, unsubscribeToken: "test", subscriberId: "test" },
    issueId,
    options.siteUrl,
  );
  await mailer.sendBatch([email], `test-${issueId}-${Date.now()}`);
  return true;
}
