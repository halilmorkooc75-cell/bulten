import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { schema, type DatabaseConnection } from "@bulten/database";
import { createManualStory } from "@/lib/admin/stories";
import {
  createStoryReport,
  hashIp,
  isReportReason,
  listReportedStories,
  openReportCount,
  reportNoticeFor,
  REPORTS_PER_HOUR,
  resolveStoryReports,
} from "@/lib/reports";
import { getPublicStory } from "@/lib/site/stories";
import { connectTestDatabase, databaseUrl } from "./helpers";

describe("şikayet yardımcıları", () => {
  it("yalnız bilinen nedenleri kabul eder", () => {
    expect(isReportReason("wrong")).toBe(true);
    expect(isReportReason("other")).toBe(true);
    expect(isReportReason("toString")).toBe(false);
    expect(isReportReason(null)).toBe(false);
  });

  it("IP adresini açık saklamaz", () => {
    const hash = hashIp("1.2.3.4");
    expect(hash).toMatch(/^[0-9a-f]{64}$/);
    expect(hash).not.toContain("1.2.3.4");
    expect(hashIp(null)).toBeNull();
  });
});

describe.skipIf(!databaseUrl)("haber şikayetleri", () => {
  let conn: DatabaseConnection;

  beforeAll(async () => {
    conn = await connectTestDatabase();
  });

  afterAll(async () => {
    await conn?.close();
  });

  async function newStory() {
    const id = randomUUID();
    return createManualStory(conn.db, {
      url: `https://example.com/sikayet/${id}`,
      title: `Şikayet deneme haberi ${id.slice(0, 8)}`,
      whatHappened: "Bir şey oldu ve bu deneme için yazıldı.",
      whyItMatters: "Şikayet akışını sınamak için önemli.",
      categories: [],
    });
  }

  it("şikayeti kaydeder, aynı kişinin tekrarını sayar ve panelde gruplar", async () => {
    const storyId = await newStory();
    const ipHash = hashIp(`10.0.0.${Math.floor(Math.random() * 250)}-${storyId}`);
    const before = await openReportCount(conn.db);

    expect(
      await createStoryReport(conn.db, {
        storyId,
        reason: "wrong",
        note: "  Tarih yanlış.  ",
        ipHash,
      }),
    ).toBe("ok");
    expect(await createStoryReport(conn.db, { storyId, reason: "spam", ipHash })).toBe("duplicate");
    expect(
      await createStoryReport(conn.db, { storyId, reason: "offensive", ipHash: hashIp(storyId) }),
    ).toBe("ok");

    expect(await openReportCount(conn.db)).toBe(before + 2);
    const open = await listReportedStories(conn.db, "open", 500);
    const item = open.find((s) => s.storyId === storyId);
    expect(item?.reportCount).toBe(2);
    expect(item?.reports.map((r) => r.note)).toContain("Tarih yanlış.");
  });

  it("yayından kaldırınca haber siteden çıkar ve şikayetler kapanır", async () => {
    const storyId = await newStory();
    await createStoryReport(conn.db, { storyId, reason: "misleading", ipHash: hashIp(storyId) });
    const story = await conn.db.query.stories.findFirst({
      where: eq(schema.stories.id, storyId),
    });
    expect(await getPublicStory(conn.db, story!.slug)).toBeTruthy();

    await resolveStoryReports(conn.db, storyId, "removed");

    expect(await getPublicStory(conn.db, story!.slug)).toBeUndefined();
    const open = await listReportedStories(conn.db, "open", 500);
    expect(open.some((s) => s.storyId === storyId)).toBe(false);
    const closed = await listReportedStories(conn.db, "closed", 500);
    expect(closed.find((s) => s.storyId === storyId)?.reports[0]?.status).toBe("removed");
    // Kaldırılan habere yeni şikayet gelmez.
    expect(await createStoryReport(conn.db, { storyId, reason: "spam", ipHash: hashIp("x") })).toBe(
      "not_found",
    );
  });

  it("yersiz bulunan şikayette haber yayında kalır", async () => {
    const storyId = await newStory();
    await createStoryReport(conn.db, { storyId, reason: "other", note: "Beğenmedim" });
    await resolveStoryReports(conn.db, storyId, "dismissed");
    const story = await conn.db.query.stories.findFirst({
      where: eq(schema.stories.id, storyId),
    });
    expect(story?.status).toBe("approved");
    expect(story?.publishedAt).not.toBeNull();
  });

  it("yöneticilere yalnız haberin ilk bekleyen şikayetinde e-posta bilgisi verir", async () => {
    await conn.db
      .insert(schema.adminUsers)
      .values({ email: "sikayet-editor@example.com" })
      .onConflictDoNothing();
    const storyId = await newStory();
    await createStoryReport(conn.db, { storyId, reason: "wrong", ipHash: hashIp(`a-${storyId}`) });
    const notice = await reportNoticeFor(conn.db, storyId, "wrong", " Tarih yanlış ");
    expect(notice?.storyTitle).toMatch(/^Şikayet deneme haberi/);
    expect(notice?.note).toBe("Tarih yanlış");
    expect(notice?.recipients).toContain("sikayet-editor@example.com");

    await createStoryReport(conn.db, { storyId, reason: "spam", ipHash: hashIp(`b-${storyId}`) });
    expect(await reportNoticeFor(conn.db, storyId, "spam", "")).toBeNull();
  });

  it("aynı kişiden saatte sınırdan fazla şikayet almaz", async () => {
    const ipHash = hashIp(`seri-${randomUUID()}`);
    for (let i = 0; i < REPORTS_PER_HOUR; i++) {
      expect(
        await createStoryReport(conn.db, { storyId: await newStory(), reason: "spam", ipHash }),
      ).toBe("ok");
    }
    expect(
      await createStoryReport(conn.db, { storyId: await newStory(), reason: "spam", ipHash }),
    ).toBe("limit");
  });
});
