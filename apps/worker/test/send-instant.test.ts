import { randomUUID } from "node:crypto";
import { eq, inArray } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createDatabase, schema, type DatabaseConnection } from "@bulten/database";
import { runMigrations } from "@bulten/database/migrate";
import { seedDatabase } from "@bulten/database/seed";
import { PermanentSendError, type Mailer, type OutgoingEmail } from "../src/email/mailer";
import { matchesSubscription, sendInstantAlerts } from "../src/pipeline/send-instant";

describe("şirket takibi eşleştirmesi", () => {
  const nvidiaStory = { text: "NVIDIA yeni çip", categories: [], companies: ["nvidia"] };
  const otherStory = { text: "Başka bir haber", categories: ["acik-kaynak"], companies: [] };
  const base = { keywords: [], categories: [], companies: [] };

  it("takip edilen şirketin haberi her abonelik türünde gider", () => {
    const weekly = { ...base, frequency: "weekly", companies: ["nvidia"] };
    expect(matchesSubscription(nvidiaStory, weekly)).toBe(true);
    expect(matchesSubscription(otherStory, weekly)).toBe(false);
  });

  it("konu seçmeyen anlık abone şirket takip ediyorsa yalnız onları alır", () => {
    const onlyCompanies = { ...base, frequency: "instant", companies: ["nvidia"] };
    expect(matchesSubscription(nvidiaStory, onlyCompanies)).toBe(true);
    expect(matchesSubscription(otherStory, onlyCompanies)).toBe(false);
    expect(matchesSubscription(otherStory, { ...base, frequency: "instant" })).toBe(true);
  });

  it("konu filtresi ile şirket takibi birlikte çalışır", () => {
    const both = {
      ...base,
      frequency: "instant",
      categories: ["acik-kaynak"],
      companies: ["openai"],
    };
    expect(matchesSubscription(otherStory, both)).toBe(true);
    expect(matchesSubscription(nvidiaStory, both)).toBe(false);
    // Haftalık abonede konu filtresi anlık gönderim yapmaz.
    expect(matchesSubscription(otherStory, { ...both, frequency: "weekly" })).toBe(false);
  });
});

const SITE = "https://ornek.com";

class FakeMailer implements Mailer {
  sent: OutgoingEmail[] = [];
  failNext: Error | null = null;

  async sendBatch(emails: OutgoingEmail[]) {
    if (this.failNext) {
      const error = this.failNext;
      this.failNext = null;
      throw error;
    }
    this.sent.push(...emails);
    return emails.map(() => `msg-${randomUUID()}`);
  }

  to(email: string) {
    return this.sent.filter((e) => e.to === email);
  }
}

const url = process.env.DATABASE_URL;

describe.skipIf(!url)("anlık haber e-postaları", () => {
  let conn: DatabaseConnection;
  const subscriberIds: string[] = [];
  const storyIds: string[] = [];
  // Diğer testlerin haberleriyle karışmasın diye her çalışmada eşsiz bir kelime.
  const word = `zxq${randomUUID().slice(0, 8)}`;

  beforeAll(async () => {
    conn = createDatabase(url!, { max: 2 });
    await runMigrations(conn.db);
    await seedDatabase(conn.db);
  });

  afterAll(async () => {
    if (subscriberIds.length > 0) {
      await conn?.db
        .delete(schema.subscribers)
        .where(inArray(schema.subscribers.id, subscriberIds));
    }
    if (storyIds.length > 0) {
      await conn?.db.delete(schema.stories).where(inArray(schema.stories.id, storyIds));
    }
    await conn?.close();
  });

  async function makeSubscriber(values: {
    frequency?: "instant" | "weekly";
    status?: "active" | "pending";
    keywords?: string[];
    categories?: string[];
    companies?: string[];
    confirmedAt?: Date;
  }) {
    const [row] = await conn.db
      .insert(schema.subscribers)
      .values({
        email: `anlik-${randomUUID()}@example.com`,
        unsubscribeToken: randomUUID(),
        status: values.status ?? "active",
        frequency: values.frequency ?? "instant",
        keywords: values.keywords ?? [],
        categories: values.categories ?? [],
        companies: values.companies ?? [],
        confirmedAt: values.confirmedAt ?? new Date(Date.now() - 60_000),
      })
      .returning();
    subscriberIds.push(row!.id);
    return row!;
  }

  async function makeStory(title: string, category?: string) {
    const [story] = await conn.db
      .insert(schema.stories)
      .values({
        slug: `anlik-${randomUUID()}`,
        primaryUrl: "https://example.com/haber",
        status: "approved",
        publishedAt: new Date(),
      })
      .returning();
    storyIds.push(story!.id);
    await conn.db.insert(schema.storySummaries).values({
      storyId: story!.id,
      title,
      whatHappened: "Bir şey oldu.",
      whyItMatters: "Önemli.",
    });
    if (category) {
      const tag = await conn.db.query.tags.findFirst({ where: eq(schema.tags.slug, category) });
      await conn.db.insert(schema.storyTags).values({ storyId: story!.id, tagId: tag!.id });
    }
    return story!;
  }

  it("yalnızca konusu uyan haberleri, her birini bir kez gönderir", async () => {
    const claudeFan = await makeSubscriber({ keywords: [`${word}claude`, `${word}chatgpt`] });
    const openSource = await makeSubscriber({ categories: ["acik-kaynak"] });
    const everything = await makeSubscriber({});
    const weekly = await makeSubscriber({ frequency: "weekly" });
    const pending = await makeSubscriber({ status: "pending" });
    const late = await makeSubscriber({
      keywords: [`${word}claude`],
      confirmedAt: new Date(Date.now() + 3_600_000),
    });

    const claude = await makeStory(`Anthropic ${word}Claude'un yeni sürümünü duyurdu`);
    const gemini = await makeStory(`Google ${word}Gemini güncellendi`, "acik-kaynak");

    const mailer = new FakeMailer();
    await sendInstantAlerts(conn.db, mailer, { siteUrl: SITE });

    const claudeMails = mailer.to(claudeFan.email);
    expect(claudeMails).toHaveLength(1);
    expect(claudeMails[0]!.subject).toContain(`${word}Claude'un`);
    expect(claudeMails[0]!.html).not.toContain(`${word}Gemini`);
    expect(claudeMails[0]!.html).toContain(
      `/abonelik/tercihler?token=${claudeFan.unsubscribeToken}`,
    );
    expect(claudeMails[0]!.headers["List-Unsubscribe"]).toContain(claudeFan.unsubscribeToken);

    const openMails = mailer.to(openSource.email);
    expect(openMails).toHaveLength(1);
    expect(openMails[0]!.html).toContain(`${word}Gemini`);
    expect(openMails[0]!.html).not.toContain(`${word}Claude`);

    // Filtresiz abone her ikisini de alır. E-postada en çok 10 haber olduğu ve diğer
    // testlerin haberleri de aynı anda yayında olabildiği için kayıtlardan bakılır.
    expect(mailer.to(everything.email)).toHaveLength(1);
    const everythingRows = await conn.db.query.instantDeliveries.findMany({
      where: eq(schema.instantDeliveries.subscriberId, everything.id),
    });
    expect(everythingRows.map((r) => r.storyId)).toEqual(
      expect.arrayContaining([claude.id, gemini.id]),
    );

    expect(mailer.to(weekly.email)).toHaveLength(0);
    expect(mailer.to(pending.email)).toHaveLength(0);
    // Abone olmadan önce yayınlanan haber gönderilmez.
    expect(mailer.to(late.email)).toHaveLength(0);

    const rows = await conn.db.query.instantDeliveries.findMany({
      where: eq(schema.instantDeliveries.subscriberId, claudeFan.id),
    });
    expect(rows.map((r) => r.storyId)).toEqual([claude.id]);
    expect(rows[0]!.status).toBe("sent");

    // İkinci çalışmada aynı haberler tekrar gitmez; yeni haber gider.
    const second = new FakeMailer();
    await sendInstantAlerts(conn.db, second, { siteUrl: SITE });
    expect(second.to(claudeFan.email)).toHaveLength(0);

    await makeStory(`OpenAI ${word}ChatGPT'ye hafıza ekledi`);
    const third = new FakeMailer();
    await sendInstantAlerts(conn.db, third, { siteUrl: SITE });
    expect(third.to(claudeFan.email)).toHaveLength(1);
    expect(third.to(openSource.email)).toHaveLength(0);
  });

  it("takip edilen şirketin haberini haftalık aboneye de anlık gönderir", async () => {
    const follower = await makeSubscriber({ frequency: "weekly", companies: ["cohere"] });
    const story = await makeStory(`Cohere ${word}Command modelini tanıttı`);
    await makeStory(`${word}başka bir şirketin haberi`);

    const mailer = new FakeMailer();
    await sendInstantAlerts(conn.db, mailer, { siteUrl: SITE });
    const mails = mailer.to(follower.email);
    expect(mails).toHaveLength(1);
    expect(mails[0]!.html).toContain(`${word}Command`);
    expect(mails[0]!.html).not.toContain(`${word}başka`);
    const rows = await conn.db.query.instantDeliveries.findMany({
      where: eq(schema.instantDeliveries.subscriberId, follower.id),
    });
    expect(rows.map((r) => r.storyId)).toContain(story.id);
  });

  it("kalıcı hatada gönderimi başarısız işaretler ve tekrar denemez", async () => {
    const subscriber = await makeSubscriber({ keywords: [`${word}hata`] });
    await makeStory(`${word}hata testi`);

    const mailer = new FakeMailer();
    mailer.failNext = new PermanentSendError("validation_error");
    const report = await sendInstantAlerts(conn.db, mailer, { siteUrl: SITE });
    expect(report.failed).toBeGreaterThan(0);

    const rows = await conn.db.query.instantDeliveries.findMany({
      where: eq(schema.instantDeliveries.subscriberId, subscriber.id),
    });
    expect(rows[0]?.status).toBe("failed");

    const retry = new FakeMailer();
    await sendInstantAlerts(conn.db, retry, { siteUrl: SITE });
    expect(retry.to(subscriber.email)).toHaveLength(0);
  });
});
