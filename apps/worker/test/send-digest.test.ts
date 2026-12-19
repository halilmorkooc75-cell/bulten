import { randomInt, randomUUID } from "node:crypto";
import { eq, inArray } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createDatabase, schema, type DatabaseConnection } from "@bulten/database";
import { runMigrations } from "@bulten/database/migrate";
import type { IntroWriter } from "../src/ai/intro";
import { weeklyChange } from "../src/companies/stocks";
import type { Mailer, OutgoingEmail } from "../src/email/mailer";
import {
  dueDigests,
  findModelLaunches,
  istanbulTime,
  sendDueDigests,
  type DigestStory,
} from "../src/pipeline/send-digest";

describe("özet zamanlaması (Türkiye saati)", () => {
  it("Türkiye saatine çevirir", () => {
    // 2026-12-21 pazartesi, 05:30 UTC = 08:30 TR.
    expect(istanbulTime(new Date("2026-12-21T05:30:00Z"))).toEqual({
      date: "2026-12-21",
      hour: 8,
      weekday: 1,
    });
    // 22:30 UTC pazar = pazartesi 01:30 TR.
    expect(istanbulTime(new Date("2026-12-20T22:30:00Z"))).toEqual({
      date: "2026-12-21",
      hour: 1,
      weekday: 1,
    });
  });

  it("günlük özet 08:00'den sonra, haftalık rapor pazartesi 08:00'den salı sonuna kadar", () => {
    expect(dueDigests(new Date("2026-12-19T04:59:00Z"))).toEqual([]);
    expect(dueDigests(new Date("2026-12-19T05:01:00Z"))).toEqual([
      { kind: "daily", periodKey: "2026-12-19" },
    ]);
    expect(dueDigests(new Date("2026-12-21T04:30:00Z"))).toEqual([]);
    expect(dueDigests(new Date("2026-12-21T05:10:00Z"))).toEqual([
      { kind: "daily", periodKey: "2026-12-21" },
      { kind: "weekly", periodKey: "2026-12-21" },
    ]);
    // Salı sabah 08:00'den önce de haftalık rapor (gecikmişse) gider.
    expect(dueDigests(new Date("2026-12-22T02:00:00Z"))).toEqual([
      { kind: "weekly", periodKey: "2026-12-21" },
    ]);
    expect(dueDigests(new Date("2026-12-23T10:00:00Z"))).toEqual([
      { kind: "daily", periodKey: "2026-12-23" },
    ]);
  });
});

describe("haftalık hisse değişimi", () => {
  const day = (d: number) => Date.UTC(2026, 11, d, 21);

  it("son kapanışı bir hafta önceki kapanışla karşılaştırır", () => {
    const change = weeklyChange([
      { time: day(10), close: 90 },
      { time: day(11), close: 100 },
      { time: day(14), close: 104 },
      { time: day(18), close: 110 },
    ]);
    expect(change?.close).toBe(110);
    expect(change?.changePercent).toBeCloseTo(10);
  });

  it("bir haftalık veri yoksa hesaplamaz", () => {
    expect(
      weeklyChange([
        { time: day(17), close: 1 },
        { time: day(18), close: 2 },
      ]),
    ).toBeNull();
    expect(weeklyChange([])).toBeNull();
  });
});

describe("yeni model duyuruları", () => {
  const story = (title: string): DigestStory => ({
    id: randomUUID(),
    title,
    card: {
      title,
      whatHappened: "",
      whyItMatters: "",
      url: `https://ornek.com/haber/${encodeURIComponent(title)}`,
      sourceUrl: "https://example.com",
    },
  });

  it("model adı ve duyuru fiili geçen başlıkları seçer", () => {
    const launches = findModelLaunches([
      story("OpenAI GPT-6'yı tanıttı"),
      story("Anthropic, Claude Opus 6 modelini kullanıma sundu"),
      story("NVIDIA hisseleri rekor kırdı"),
      story("Gemini hakkında yeni dava açıldı"),
    ]);
    expect(launches.map((l) => l.title)).toEqual([
      "OpenAI GPT-6'yı tanıttı",
      "Anthropic, Claude Opus 6 modelini kullanıma sundu",
    ]);
  });
});

const SITE = "https://ornek.com";

class FakeMailer implements Mailer {
  sent: OutgoingEmail[] = [];

  async sendBatch(emails: OutgoingEmail[]) {
    this.sent.push(...emails);
    return emails.map(() => `msg-${randomUUID()}`);
  }

  to(email: string) {
    return this.sent.filter((e) => e.to === email);
  }
}

const url = process.env.DATABASE_URL;

/** Diğer test çalışmalarıyla çakışmasın diye uzak bir yılda rastgele bir pazartesi, 08:10 TR. */
function randomMondayMorning(): Date {
  const date = new Date(Date.UTC(2100 + randomInt(0, 800), randomInt(0, 12), 1, 5, 10));
  while (date.getUTCDay() !== 1) date.setUTCDate(date.getUTCDate() + 1);
  return date;
}

describe.skipIf(!url)("günlük özet ve haftalık rapor gönderimi", () => {
  let conn: DatabaseConnection;
  const subscriberIds: string[] = [];
  const storyIds: string[] = [];
  const now = randomMondayMorning();
  const word = `zdg${randomUUID().slice(0, 8)}`;

  beforeAll(async () => {
    conn = createDatabase(url!, { max: 2 });
    await runMigrations(conn.db);
  });

  afterAll(async () => {
    if (conn) {
      // Uzak yıldaki dönemler yalnız bu teste ait.
      const keys = [0, 1].map((d) =>
        new Date(now.getTime() + d * 86_400_000).toISOString().slice(0, 10),
      );
      await conn.db.delete(schema.digests).where(inArray(schema.digests.periodKey, keys));
      if (subscriberIds.length > 0) {
        await conn.db
          .delete(schema.subscribers)
          .where(inArray(schema.subscribers.id, subscriberIds));
      }
      if (storyIds.length > 0) {
        await conn.db.delete(schema.stories).where(inArray(schema.stories.id, storyIds));
      }
      await conn.close();
    }
  });

  async function makeSubscriber(values: {
    dailyDigest?: boolean;
    weeklyReport?: boolean;
    status?: "active" | "pending";
  }) {
    const [row] = await conn.db
      .insert(schema.subscribers)
      .values({
        email: `ozet-${randomUUID()}@example.com`,
        unsubscribeToken: randomUUID(),
        status: values.status ?? "active",
        dailyDigest: values.dailyDigest ?? false,
        weeklyReport: values.weeklyReport ?? false,
        confirmedAt: new Date(),
      })
      .returning();
    subscriberIds.push(row!.id);
    return row!;
  }

  async function makeStory(title: string, options: { importance: number; marketMoving?: boolean }) {
    const [story] = await conn.db
      .insert(schema.stories)
      .values({
        slug: `ozet-${randomUUID()}`,
        primaryUrl: "https://example.com/haber",
        status: "approved",
        importanceScore: options.importance,
        publishedAt: new Date(now.getTime() - 3_600_000),
      })
      .returning();
    storyIds.push(story!.id);
    await conn.db.insert(schema.storySummaries).values({
      storyId: story!.id,
      title,
      whatHappened: `${word} bir şey oldu.`,
      whyItMatters: "Önemli.",
      marketMoving: options.marketMoving ?? false,
    });
    return story!;
  }

  it("seçenekleri açık abonelere günde/haftada bir kez gönderir", async () => {
    const daily = await makeSubscriber({ dailyDigest: true });
    const weekly = await makeSubscriber({ weeklyReport: true });
    const both = await makeSubscriber({ dailyDigest: true, weeklyReport: true });
    const none = await makeSubscriber({});
    const pending = await makeSubscriber({
      status: "pending",
      dailyDigest: true,
      weeklyReport: true,
    });

    for (let i = 1; i <= 6; i++) await makeStory(`${word} haber ${i}`, { importance: i });
    await makeStory(`${word} piyasa haberi`, { importance: 0, marketMoving: true });
    await makeStory(`OpenAI ${word} GPT-9 modelini tanıttı`, { importance: 0.5 });

    let introCalls = 0;
    const introWriter: IntroWriter = {
      async write() {
        introCalls++;
        return {
          text: `${word} haftanın giriş yazısı.`,
          model: "gemini-test",
          usage: { inputTokens: 1, outputTokens: 1 },
        };
      },
    };
    const fetchStocks = async () => [
      {
        slug: "nvidia",
        name: "NVIDIA",
        ticker: "NVDA",
        close: 141.22,
        currency: "USD",
        changePercent: 4.25,
      },
    ];

    const mailer = new FakeMailer();
    const reports = await sendDueDigests(conn.db, mailer, {
      siteUrl: SITE,
      introWriter,
      fetchStocks,
      dailyCap: 100,
      now,
    });
    expect(reports.map((r) => [r.kind, r.status, r.sent])).toEqual([
      ["weekly", "sent", 2],
      ["daily", "sent", 2],
    ]);
    expect(introCalls).toBe(1);

    const dailyMail = mailer.to(daily.email);
    expect(dailyMail).toHaveLength(1);
    expect(dailyMail[0]!.subject).toContain("Günün özeti");
    // Piyasayı etkileyen haber önce, sonra önem sırasıyla; toplam 5 haber.
    const html = dailyMail[0]!.html;
    const order = [`${word} piyasa haberi`, `${word} haber 6`, `${word} haber 5`];
    const positions = order.map((t) => html.indexOf(t));
    expect(positions.every((p) => p > 0)).toBe(true);
    expect([...positions].sort((a, b) => a - b)).toEqual(positions);
    expect(html).not.toContain(`${word} haber 2`);
    expect(html).toContain(`/abonelik/cik?token=${daily.unsubscribeToken}`);
    expect(dailyMail[0]!.headers["List-Unsubscribe"]).toContain(daily.unsubscribeToken);

    const weeklyMail = mailer.to(weekly.email);
    expect(weeklyMail).toHaveLength(1);
    expect(weeklyMail[0]!.subject).toContain("Haftalık AI raporu");
    expect(weeklyMail[0]!.html).toContain(`${word} haftanın giriş yazısı.`);
    expect(weeklyMail[0]!.html).toContain("Hisse hareketleri");
    expect(weeklyMail[0]!.html).toContain("+%4,3");
    expect(weeklyMail[0]!.html).toContain(`GPT-9 modelini tanıttı`);
    expect(weeklyMail[0]!.html).toContain(`${SITE}/takvim`);

    expect(mailer.to(both.email)).toHaveLength(2);
    expect(mailer.to(none.email)).toHaveLength(0);
    expect(mailer.to(pending.email)).toHaveLength(0);

    // Aynı dönemde ikinci çalışma kimseye tekrar göndermez, yapay zekâyı tekrar çağırmaz.
    const second = new FakeMailer();
    const again = await sendDueDigests(conn.db, second, {
      siteUrl: SITE,
      introWriter,
      fetchStocks,
      dailyCap: 100,
      now: new Date(now.getTime() + 20 * 60_000),
    });
    expect(second.sent).toHaveLength(0);
    expect(again.map((r) => r.status)).toEqual(["done", "done"]);
    expect(introCalls).toBe(1);
  });

  it("günlük sınır dolunca kalanları sonraki çalışmaya bırakır; özeti kapatan atlanır", async () => {
    const tomorrow = new Date(now.getTime() + 86_400_000);
    const first = await makeSubscriber({ dailyDigest: true });
    const second = await makeSubscriber({ dailyDigest: true });
    await conn.db
      .update(schema.stories)
      .set({ publishedAt: new Date(tomorrow.getTime() - 3_600_000) })
      .where(inArray(schema.stories.id, storyIds));

    const mailer = new FakeMailer();
    const capped = await sendDueDigests(conn.db, mailer, {
      siteUrl: SITE,
      dailyCap: 1,
      now: tomorrow,
    });
    // Salı: haftalık rapor zaten gönderildi, günlük özet sınıra takıldı.
    expect(capped).toEqual([
      expect.objectContaining({ kind: "weekly", status: "done" }),
      expect.objectContaining({ kind: "daily", status: "cap_reached", sent: 1 }),
    ]);
    const firstRun = mailer.sent.length;
    expect(firstRun).toBe(1);

    // Kalanlardan biri özeti kapatırsa ona gönderilmez.
    const waiting = mailer.to(first.email).length === 1 ? second : first;
    await conn.db
      .update(schema.subscribers)
      .set({ dailyDigest: false })
      .where(eq(schema.subscribers.id, waiting.id));

    const rest = await sendDueDigests(conn.db, mailer, {
      siteUrl: SITE,
      dailyCap: 100,
      now: tomorrow,
    });
    expect(mailer.to(waiting.email)).toHaveLength(0);
    const daily = rest.find((r) => r.kind === "daily");
    expect(daily?.status).toBe("sent");
    expect(daily?.skipped).toBe(1);
  });
});
