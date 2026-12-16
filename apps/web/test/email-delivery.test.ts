import { createHmac, randomBytes, randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { schema, type DatabaseConnection } from "@bulten/database";
import {
  createDraftIssue,
  getIssueStats,
  scheduleIssue,
  unscheduleIssue,
} from "@/lib/admin/issues";
import { createManualStory } from "@/lib/admin/stories";
import { recordWebhookEvent, type ResendWebhookEvent } from "@/lib/email-events";
import { connectTestDatabase, databaseUrl } from "./helpers";

vi.mock("server-only", () => ({}));

describe.skipIf(!databaseUrl)("e-posta gönderimi ve olaylar", () => {
  let conn: DatabaseConnection;
  const subscriberIds: string[] = [];

  beforeAll(async () => {
    conn = await connectTestDatabase();
  });

  afterAll(async () => {
    for (const id of subscriberIds) {
      await conn?.db.delete(schema.subscribers).where(eq(schema.subscribers.id, id));
    }
    await conn?.close();
  });

  async function subscriber() {
    const [row] = await conn.db
      .insert(schema.subscribers)
      .values({
        email: `olay-${randomUUID()}@example.com`,
        status: "active",
        unsubscribeToken: randomUUID(),
      })
      .returning();
    subscriberIds.push(row!.id);
    return row!;
  }

  async function issueWithStory() {
    const issueId = await createDraftIssue(conn.db);
    const storyId = await createManualStory(conn.db, {
      url: `https://example.com/olay/${randomUUID()}`,
      title: "Olay testi haberi",
      whatHappened: "Bir model duyuruldu.",
      whyItMatters: "Hızlı ve ucuz.",
      categories: [],
    });
    await conn.db.insert(schema.issueItems).values({ issueId, storyId, position: 1 });
    return issueId;
  }

  const event = (
    type: string,
    data: Partial<ResendWebhookEvent["data"]> = {},
  ): ResendWebhookEvent => ({
    type,
    created_at: new Date().toISOString(),
    data: { email_id: randomUUID(), ...data },
  });

  it("zamanlama: haberli taslak zamanlanır, iptal edilince taslağa döner", async () => {
    const empty = await createDraftIssue(conn.db);
    await expect(scheduleIssue(conn.db, empty, new Date())).rejects.toThrow(/en az bir haber/);

    const issueId = await issueWithStory();
    const when = new Date(Date.now() + 3_600_000);
    await scheduleIssue(conn.db, issueId, when);
    let issue = await conn.db.query.issues.findFirst({ where: eq(schema.issues.id, issueId) });
    expect(issue?.status).toBe("scheduled");
    expect(issue?.scheduledFor?.getTime()).toBe(when.getTime());
    await expect(scheduleIssue(conn.db, issueId, when)).rejects.toThrow(/taslak/);

    expect(await unscheduleIssue(conn.db, issueId)).toBe(true);
    issue = await conn.db.query.issues.findFirst({ where: eq(schema.issues.id, issueId) });
    expect(issue?.status).toBe("draft");
    expect(await unscheduleIssue(conn.db, issueId)).toBe(false);
  });

  it("olaylar etiketlerden bültene ve aboneye bağlanır, tekrar gelen olay sayılmaz", async () => {
    const issueId = await issueWithStory();
    const sub = await subscriber();
    const tags = { issue_id: issueId, subscriber_id: sub.id };
    const webhookId = `msg_${randomUUID()}`;

    expect(await recordWebhookEvent(conn.db, webhookId, event("email.opened", { tags }))).toBe(
      "recorded",
    );
    expect(await recordWebhookEvent(conn.db, webhookId, event("email.opened", { tags }))).toBe(
      "duplicate",
    );
    // Aynı abone iki kez açsa da istatistikte bir kişi.
    await recordWebhookEvent(conn.db, `msg_${randomUUID()}`, event("email.opened", { tags }));
    await recordWebhookEvent(
      conn.db,
      `msg_${randomUUID()}`,
      event("email.clicked", { tags, click: { link: "https://example.com/x" } }),
    );
    expect(await recordWebhookEvent(conn.db, `msg_${randomUUID()}`, event("domain.updated"))).toBe(
      "ignored",
    );

    const stats = await getIssueStats(conn.db, issueId);
    expect(stats.opened).toBe(1);
    expect(stats.clicked).toBe(1);
  });

  it("etiket yoksa gönderim kaydından bulur; kalıcı geri dönen ve şikâyet eden adres durdurulur", async () => {
    const issueId = await issueWithStory();
    const bouncer = await subscriber();
    const softBouncer = await subscriber();
    const complainer = await subscriber();
    const messageId = randomUUID();
    await conn.db.insert(schema.issueDeliveries).values({
      issueId,
      subscriberId: bouncer.id,
      status: "sent",
      providerMessageId: messageId,
    });

    await recordWebhookEvent(
      conn.db,
      `msg_${randomUUID()}`,
      event("email.bounced", { email_id: messageId, bounce: { type: "Permanent" } }),
    );
    await recordWebhookEvent(
      conn.db,
      `msg_${randomUUID()}`,
      event("email.bounced", {
        tags: { issue_id: issueId, subscriber_id: softBouncer.id },
        bounce: { type: "Transient" },
      }),
    );
    await recordWebhookEvent(
      conn.db,
      `msg_${randomUUID()}`,
      event("email.complained", { tags: { issue_id: issueId, subscriber_id: complainer.id } }),
    );

    const status = async (id: string) =>
      (await conn.db.query.subscribers.findFirst({ where: eq(schema.subscribers.id, id) }))?.status;
    expect(await status(bouncer.id)).toBe("bounced");
    expect(await status(softBouncer.id)).toBe("active");
    expect(await status(complainer.id)).toBe("complained");
    expect((await getIssueStats(conn.db, issueId)).bounced).toBe(2);
  });

  it("webhook adresi imzasız ya da sahte imzalı isteği reddeder", async () => {
    const secretBytes = randomBytes(24);
    process.env.RESEND_API_KEY = "re_test";
    process.env.RESEND_WEBHOOK_SECRET = `whsec_${secretBytes.toString("base64")}`;
    vi.doMock("@/lib/db", () => ({ getDb: () => conn.db }));
    const { POST } = await import("@/app/api/webhooks/resend/route");

    const sub = await subscriber();
    const body = JSON.stringify(event("email.delivered", { tags: { subscriber_id: sub.id } }));
    const id = `msg_${randomUUID()}`;
    const timestamp = Math.floor(Date.now() / 1000).toString();
    const sign = (key: Buffer) =>
      `v1,${createHmac("sha256", key).update(`${id}.${timestamp}.${body}`).digest("base64")}`;
    const request = (signature: string) =>
      new Request("https://ornek.com/api/webhooks/resend", {
        method: "POST",
        body,
        headers: { "svix-id": id, "svix-timestamp": timestamp, "svix-signature": signature },
      });

    expect((await POST(request(sign(randomBytes(24))))).status).toBe(401);
    const ok = await POST(request(sign(secretBytes)));
    expect(ok.status).toBe(200);
    expect(await ok.json()).toEqual({ outcome: "recorded" });
  });
});
