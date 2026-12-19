import { randomUUID } from "node:crypto";
import { inArray } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { schema, type DatabaseConnection } from "@bulten/database";
import {
  isSubscriberView,
  listSubscribers,
  subscriberStats,
  subscribersToCsv,
  type SubscriberRow,
} from "@/lib/admin/subscribers";
import { connectTestDatabase, databaseUrl } from "./helpers";

describe("abone CSV", () => {
  const base: SubscriberRow = {
    id: "1",
    email: "a@example.com",
    status: "active",
    frequency: "instant",
    dailyDigest: true,
    weeklyReport: false,
    keywords: ["claude", "gpt"],
    categories: [],
    companies: ["nvidia"],
    hasAccount: true,
    signupSource: null,
    createdAt: new Date("2026-12-01T10:00:00Z"),
    confirmedAt: null,
    unsubscribedAt: null,
  };

  it("Excel için BOM ve noktalı virgül kullanır", () => {
    const csv = subscribersToCsv([base]);
    expect(csv.startsWith("\uFEFFe-posta;durum")).toBe(true);
    expect(csv).toContain(
      "a@example.com;active;instant;evet;hayir;evet;;claude, gpt;nvidia;2026-12-01T10:00:00.000Z;;",
    );
  });

  it("formül gibi başlayan ve ayraç içeren hücreleri etkisizleştirir", () => {
    const csv = subscribersToCsv([{ ...base, keywords: ["=HYPERLINK(1)", 'a;"b"'] }]);
    expect(csv).toContain(`"'=HYPERLINK(1), a;""b"""`);
  });

  it("yalnız bilinen görünümleri kabul eder", () => {
    expect(isSubscriberView("left")).toBe(true);
    expect(isSubscriberView("toString")).toBe(false);
  });
});

describe.skipIf(!databaseUrl)("admin aboneler", () => {
  let conn: DatabaseConnection;
  const tag = randomUUID().slice(0, 8);
  const emails = {
    active: `aktif-${tag}@example.com`,
    pending: `bekleyen-${tag}@example.com`,
    left: `ayrilan-${tag}@example.com`,
  };

  beforeAll(async () => {
    conn = await connectTestDatabase();
    await conn.db.insert(schema.subscribers).values([
      {
        email: emails.active,
        status: "active",
        frequency: "weekly",
        unsubscribeToken: `t1-${tag}`,
        confirmedAt: new Date(),
      },
      { email: emails.pending, unsubscribeToken: `t2-${tag}` },
      {
        email: emails.left,
        status: "unsubscribed",
        unsubscribeToken: `t3-${tag}`,
        unsubscribedAt: new Date(),
      },
    ]);
  });

  afterAll(async () => {
    await conn?.db
      .delete(schema.subscribers)
      .where(inArray(schema.subscribers.email, Object.values(emails)));
    await conn?.close();
  });

  it("görünüme ve aramaya göre süzer", async () => {
    const all = await listSubscribers(conn.db, { search: tag });
    expect(all.total).toBe(3);
    expect(all.rows.map((r) => r.email).sort()).toEqual(Object.values(emails).sort());

    const active = await listSubscribers(conn.db, { view: "active", search: tag });
    expect(active.rows.map((r) => r.email)).toEqual([emails.active]);
    const left = await listSubscribers(conn.db, { view: "left", search: tag.toUpperCase() });
    expect(left.rows.map((r) => r.email)).toEqual([emails.left]);
    const pending = await listSubscribers(conn.db, { view: "pending", search: tag });
    expect(pending.rows[0]).toMatchObject({ email: emails.pending, hasAccount: false });

    // % joker olarak çalışmaz.
    expect((await listSubscribers(conn.db, { search: "%" })).total).toBe(0);
  });

  it("sayfalar ve özet sayıları verir", async () => {
    const page = await listSubscribers(conn.db, { search: tag, pageSize: 2, page: 2 });
    expect(page.total).toBe(3);
    expect(page.rows).toHaveLength(1);

    const stats = await subscriberStats(conn.db);
    expect(stats.active).toBeGreaterThanOrEqual(1);
    expect(stats.newThisWeek).toBeGreaterThanOrEqual(1);
    expect(stats.left).toBeGreaterThanOrEqual(1);
    expect(stats.total).toBe(stats.active + stats.pending + stats.left);
  });
});
