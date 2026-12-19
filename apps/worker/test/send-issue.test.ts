import { randomInt, randomUUID } from "node:crypto";
import { and, eq, inArray } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createDatabase, schema, type DatabaseConnection } from "@bulten/database";
import { runMigrations } from "@bulten/database/migrate";
import { PermanentSendError, type Mailer, type OutgoingEmail } from "../src/email/mailer";
import { buildOutgoing, claimDueIssues, sendIssue } from "../src/pipeline/send-issue";

const SITE = "https://ornek.com";

class FakeMailer implements Mailer {
  batches: { emails: OutgoingEmail[]; key: string }[] = [];
  failNext: Error | null = null;

  async sendBatch(emails: OutgoingEmail[], key: string) {
    if (this.failNext) {
      const error = this.failNext;
      this.failNext = null;
      throw error;
    }
    this.batches.push({ emails, key });
    return emails.map(() => `msg-${randomUUID()}`);
  }

  get recipients() {
    return this.batches.flatMap((batch) => batch.emails.map((email) => email.to));
  }
}

const url = process.env.DATABASE_URL;

describe.skipIf(!url)("bülten gönderimi", () => {
  let conn: DatabaseConnection;
  const createdSubscribers: string[] = [];

  beforeAll(async () => {
    conn = createDatabase(url!, { max: 2 });
    await runMigrations(conn.db);
  });

  afterAll(async () => {
    // Test aboneleri kalırsa sonraki gönderimlerin alıcı listesine girer.
    if (createdSubscribers.length > 0) {
      await conn?.db
        .delete(schema.subscribers)
        .where(inArray(schema.subscribers.id, createdSubscribers));
    }
    await conn?.close();
  });

  async function makeSubscriber(status: "active" | "pending" | "unsubscribed") {
    const email = `gonderim-${randomUUID()}@example.com`;
    const [row] = await conn.db
      .insert(schema.subscribers)
      .values({ email, status, weeklyReport: true, unsubscribeToken: randomUUID() })
      .returning();
    createdSubscribers.push(row!.id);
    return row!;
  }

  async function makeIssue(opts: { withStory?: boolean; scheduledFor?: Date } = {}) {
    const [issue] = await conn.db
      .insert(schema.issues)
      .values({
        number: -randomInt(1, 2 ** 31 - 1),
        slug: `test-${randomUUID()}`,
        title: "Test bülteni",
        intro: "Giriş.",
        status: "scheduled",
        scheduledFor: opts.scheduledFor ?? new Date(Date.now() - 60_000),
      })
      .returning();
    if (opts.withStory !== false) {
      const [story] = await conn.db
        .insert(schema.stories)
        .values({
          slug: `test-${randomUUID()}`,
          primaryUrl: "https://example.com/haber",
          status: "approved",
          publishedAt: new Date(),
        })
        .returning();
      await conn.db.insert(schema.storySummaries).values({
        storyId: story!.id,
        title: "Gönderim testi",
        whatHappened: "Bir şey oldu.",
        whyItMatters: "Önemli.",
      });
      await conn.db
        .insert(schema.issueItems)
        .values({ issueId: issue!.id, storyId: story!.id, position: 1 });
    }
    return issue!;
  }

  const deliveriesOf = (issueId: string, subscriberIds: string[]) =>
    conn.db.query.issueDeliveries.findMany({
      where: and(
        eq(schema.issueDeliveries.issueId, issueId),
        inArray(schema.issueDeliveries.subscriberId, subscriberIds),
      ),
    });

  it("zamanı gelen bülteni bir kez alır, gelecektekine dokunmaz", async () => {
    const due = await makeIssue();
    const future = await makeIssue({ scheduledFor: new Date(Date.now() + 3_600_000) });
    const claimed = await claimDueIssues(conn.db);
    expect(claimed).toContain(due.id);
    expect(claimed).not.toContain(future.id);
    expect(await claimDueIssues(conn.db)).not.toContain(due.id);
  });

  it("yalnızca aktif abonelere bir kez gönderir, yarıda kalırsa kaldığı yerden sürer", async () => {
    const active = [await makeSubscriber("active"), await makeSubscriber("active")];
    const pending = await makeSubscriber("pending");
    const issue = await makeIssue();
    await claimDueIssues(conn.db);

    const mailer = new FakeMailer();
    mailer.failNext = new Error("rate_limit_exceeded");
    await expect(sendIssue(conn.db, mailer, issue.id, { siteUrl: SITE })).rejects.toThrow();
    expect(
      (await conn.db.query.issues.findFirst({ where: eq(schema.issues.id, issue.id) }))?.status,
    ).toBe("sending");

    // Bu arada biri ayrılır; ikinci denemede ona gönderilmez.
    await conn.db
      .update(schema.subscribers)
      .set({ status: "unsubscribed" })
      .where(eq(schema.subscribers.id, active[1]!.id));

    const outcome = await sendIssue(conn.db, mailer, issue.id, { siteUrl: SITE });
    expect(outcome.status).toBe("sent");
    expect(mailer.recipients).toContain(active[0]!.email);
    expect(mailer.recipients).not.toContain(active[1]!.email);
    expect(mailer.recipients).not.toContain(pending.email);

    const rows = await deliveriesOf(issue.id, [active[0]!.id, active[1]!.id, pending.id]);
    expect(rows.find((r) => r.subscriberId === active[0]!.id)?.status).toBe("sent");
    expect(rows.find((r) => r.subscriberId === active[0]!.id)?.providerMessageId).toMatch(/^msg-/);
    expect(rows.find((r) => r.subscriberId === active[1]!.id)?.status).toBe("failed");
    expect(rows.some((r) => r.subscriberId === pending.id)).toBe(false);

    const sentIssue = await conn.db.query.issues.findFirst({
      where: eq(schema.issues.id, issue.id),
      with: { items: { with: { story: true } } },
    });
    expect(sentIssue?.status).toBe("sent");
    expect(sentIssue?.sentAt).toBeInstanceOf(Date);
    expect(sentIssue?.items[0]?.story.status).toBe("published");

    // Tekrar çağrılırsa kimseye ikinci kez gitmez.
    const again = new FakeMailer();
    expect(await sendIssue(conn.db, again, issue.id, { siteUrl: SITE })).toEqual({
      status: "skipped",
      reason: "not_sending",
    });
    expect(again.batches).toHaveLength(0);
  });

  it("kalıcı hata grubu başarısız işaretler ama bülteni durdurmaz", async () => {
    const subscriber = await makeSubscriber("active");
    const issue = await makeIssue();
    await claimDueIssues(conn.db);
    const mailer = new FakeMailer();
    mailer.failNext = new PermanentSendError("validation_error");
    const outcome = await sendIssue(conn.db, mailer, issue.id, { siteUrl: SITE });
    expect(outcome.status).toBe("sent");
    const [row] = await deliveriesOf(issue.id, [subscriber.id]);
    expect(row?.status).toBe("failed");
    expect(row?.error).toContain("validation_error");
    expect(mailer.batches).toHaveLength(0);
  });

  it("haberi olmayan bülten gönderilmez, taslağa döner", async () => {
    const issue = await makeIssue({ withStory: false });
    await claimDueIssues(conn.db);
    expect(await sendIssue(conn.db, new FakeMailer(), issue.id, { siteUrl: SITE })).toEqual({
      status: "skipped",
      reason: "empty_issue",
    });
    expect(
      (await conn.db.query.issues.findFirst({ where: eq(schema.issues.id, issue.id) }))?.status,
    ).toBe("draft");
  });

  it("her e-postada aboneye özel çıkış bağlantısı ve tek tıkla çıkış başlığı var", () => {
    const email = buildOutgoing(
      {
        subject: "Konu",
        html: '<a href="https://bulten.invalid/__abonelikten_cik__">çık</a>',
        text: "",
      },
      { email: "a@example.com", unsubscribeToken: "tok123", subscriberId: "sub-1" },
      "issue-1",
      SITE,
    );
    expect(email.html).toContain("https://ornek.com/abonelik/cik?token=tok123");
    expect(email.headers["List-Unsubscribe"]).toBe(
      "<https://ornek.com/api/abonelik/cik?token=tok123>",
    );
    expect(email.headers["List-Unsubscribe-Post"]).toBe("List-Unsubscribe=One-Click");
    expect(email.tags).toEqual([
      { name: "issue_id", value: "issue-1" },
      { name: "subscriber_id", value: "sub-1" },
    ]);
  });
});
