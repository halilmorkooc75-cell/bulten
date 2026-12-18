import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { DatabaseConnection } from "@bulten/database";
import { createManualStory } from "@/lib/admin/stories";
import { fiscalYearLabel, formatMoney, getCompanyFinancials } from "@/lib/site/companies";
import { listStoriesMentioning } from "@/lib/site/stories";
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
  });

  it("bilançosu olmayan şirket için boş liste döner", async () => {
    expect(await getCompanyFinancials(conn.db, "yok-boyle-sirket")).toEqual([]);
  });
});
