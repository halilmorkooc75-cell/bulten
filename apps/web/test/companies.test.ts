import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { DatabaseConnection } from "@bulten/database";
import { createManualStory } from "@/lib/admin/stories";
import {
  alignsWithCalendar,
  calendarQuarterOf,
  fiscalPeriodNote,
  fiscalYearEndMonth,
  fiscalYearLabel,
  formatMoney,
  getCompanyFinancials,
  nominalPeriodEnd,
  periodMonthsLabel,
  reportLabel,
} from "@/lib/site/companies";
import { listFeed, listStoriesMentioning } from "@/lib/site/stories";
import { connectTestDatabase, databaseUrl } from "./helpers";

describe("şirket sayfası yardımcıları", () => {
  it("tutarları Türkçe ve okunur yazar", () => {
    expect(formatMoney(215_938_000_000, "USD")).toBe("216 milyar $");
    expect(formatMoney(32_667_300_000, "EUR")).toBe("32,7 milyar €");
    expect(formatMoney(2_894_307_700_000, "TWD")).toBe("2,9 trilyon Tayvan doları");
    expect(formatMoney(-267_000_000, "USD")).toBe("-267 milyon $");
    expect(formatMoney(null, "USD")).toBe("—");
  });

  it("takvim yılıyla bitmeyen mali yıla ayı ekler", () => {
    expect(fiscalYearLabel({ fiscalYear: 2025, periodEnd: "2025-12-31" })).toBe("2025");
    expect(fiscalYearLabel({ fiscalYear: 2026, periodEnd: "2026-01-25" })).toMatch(/^2026 \(Oca/);
  });

  it("52/53 haftalık yıllarda ay başına taşan dönemi önceki aya yazar", () => {
    expect(nominalPeriodEnd("2022-05-01")).toBe("2022-04-30");
    expect(nominalPeriodEnd("2026-03-31")).toBe("2026-03-31");
    expect(nominalPeriodEnd("2026-01-25")).toBe("2026-01-25");
    expect(fiscalYearLabel({ fiscalYear: 2024, periodEnd: "2024-11-03" })).toMatch(/^2024 \(Eki/);
  });

  it("raporu dönemiyle en çok örtüşen takvim çeyreğine yerleştirir", () => {
    // Microsoft: çeyrekler takvimle aynı.
    expect(calendarQuarterOf("2025-09-30")).toEqual({ year: 2025, quarter: 3 });
    expect(calendarQuarterOf("2026-06-30")).toEqual({ year: 2026, quarter: 2 });
    // NVIDIA: Ağu–Eki 2026 → 3. çeyrek, Kas–Oca → önceki yılın 4. çeyreği, Şub–Nis 2022 → 1.
    expect(calendarQuarterOf("2026-10-25")).toEqual({ year: 2026, quarter: 3 });
    expect(calendarQuarterOf("2026-01-25")).toEqual({ year: 2025, quarter: 4 });
    expect(calendarQuarterOf("2022-05-01")).toEqual({ year: 2022, quarter: 1 });
    // Oracle: Mar–May → 2., Broadcom: Ağu–Eki (2 Kasım) → 3.
    expect(calendarQuarterOf("2026-05-31")).toEqual({ year: 2026, quarter: 2 });
    expect(calendarQuarterOf("2025-11-02")).toEqual({ year: 2025, quarter: 3 });
    // AMD 30 Aralık 2023, Intel 1 Nisan 2023.
    expect(calendarQuarterOf("2023-12-30")).toEqual({ year: 2023, quarter: 4 });
    expect(calendarQuarterOf("2023-04-01")).toEqual({ year: 2023, quarter: 1 });
  });

  it("dönemin aylarını ve şirketin mali adını yazar", () => {
    expect(periodMonthsLabel("2026-10-25")).toBe("Ağu–Eki 2026");
    expect(periodMonthsLabel("2026-01-25")).toBe("Kas 2025–Oca 2026");
    expect(periodMonthsLabel("2026-01-25", 12)).toBe("Şub 2025–Oca 2026");
    expect(periodMonthsLabel("2025-12-31", 12)).toBe("2025");
    expect(alignsWithCalendar("2023-04-01")).toBe(true);
    expect(alignsWithCalendar("2026-10-25")).toBe(false);
    expect(fiscalYearEndMonth("2026-06-30")).toBe("Haziran");
    expect(fiscalYearEndMonth("2025-12-31")).toBeNull();
    expect(fiscalYearEndMonth("2024-01-01")).toBeNull();

    const nvidiaQ3 = { fiscalYear: 2027, fiscalQuarter: 3, periodEnd: "2026-10-25", form: "10-Q" };
    expect(reportLabel(nvidiaQ3)).toBe("2026 3. çeyrek (Ağu–Eki 2026)");
    expect(fiscalPeriodNote(nvidiaQ3)).toBe("Şirketin 2027 mali yılı 3. çeyreği");
    const nvidiaAnnual = {
      fiscalYear: 2026,
      fiscalQuarter: 4,
      periodEnd: "2026-01-25",
      form: "10-K",
    };
    expect(reportLabel(nvidiaAnnual)).toBe("2025 yıllık rapor (Şub 2025–Oca 2026)");
    expect(reportLabel(nvidiaAnnual, { quarter4: true })).toBe(
      "2025 4. çeyrek (Kas 2025–Oca 2026)",
    );
    expect(fiscalPeriodNote(nvidiaAnnual, { quarter4: true })).toBe(
      "Şirketin 2026 mali yılı 4. çeyreği",
    );
    const intel = { fiscalYear: 2023, fiscalQuarter: 1, periodEnd: "2023-04-01", form: "10-Q" };
    expect(reportLabel(intel)).toBe("2023 1. çeyrek (Oca–Mar 2023)");
    expect(fiscalPeriodNote(intel)).toBeNull();
    const amd = { fiscalYear: 2023, fiscalQuarter: 4, periodEnd: "2023-12-30", form: "10-K" };
    expect(reportLabel(amd)).toBe("2023 yıllık rapor");
    expect(fiscalPeriodNote(amd)).toBeNull();
  });
});

describe.skipIf(!databaseUrl)("şirket sorguları", () => {
  let conn: DatabaseConnection;
  const name = `Zqco${randomUUID()
    .replace(/[^a-f]/g, "")
    .slice(0, 8)}`;

  beforeAll(async () => {
    conn = await connectTestDatabase();
  });

  afterAll(async () => {
    await conn?.close();
  });

  it("şirketi tam kelime olarak anan yayındaki haberleri bulur", async () => {
    const hit = await createManualStory(conn.db, {
      url: `https://example.com/${name}/1`,
      title: `${name}'ın yeni modeli`,
      whatHappened: "Şirket yeni bir model duyurdu.",
      whyItMatters: "Rekabet artıyor.",
      categories: [],
    });
    await createManualStory(conn.db, {
      url: `https://example.com/${name}/2`,
      title: `${name}x başka bir şey`,
      whatHappened: "İlgisiz.",
      whyItMatters: "İlgisiz.",
      categories: [],
    });
    const found = await listStoriesMentioning(conn.db, [name]);
    expect(found.map((s) => s.id)).toEqual([hit]);
    expect(await listStoriesMentioning(conn.db, [])).toEqual([]);

    // Ana sayfadaki şirket süzgeci aynı eşleştirmeyi kullanır.
    const feed = await listFeed(conn.db, { companyAliases: [name] });
    expect(feed.stories.map((s) => s.id)).toEqual([hit]);
  });

  it("bilançosu olmayan şirket için boş liste döner", async () => {
    expect(await getCompanyFinancials(conn.db, "yok-boyle-sirket")).toEqual([]);
  });
});

describe("şirket logoları", () => {
  it("listedeki her logo dosyası var ve güvenli bir SVG", async () => {
    const { readFileSync, readdirSync } = await import("node:fs");
    const { COMPANIES } = await import("@bulten/config/companies");
    const { COMPANY_LOGOS } = await import("@/components/site/company-card");
    const dir = new URL("../public/sirket-logolari/", import.meta.url);
    const files = readdirSync(dir).map((f) => f.replace(/\.svg$/, ""));
    expect([...COMPANY_LOGOS].sort()).toEqual(files.sort());
    const slugs = new Set(COMPANIES.map((c) => c.slug));
    for (const slug of COMPANY_LOGOS) {
      expect(slugs.has(slug)).toBe(true);
      const svg = readFileSync(new URL(`${slug}.svg`, dir), "utf8");
      expect(svg).toContain("<svg");
      expect(svg).not.toMatch(/<script|href="https?:/i);
    }
  });
});
