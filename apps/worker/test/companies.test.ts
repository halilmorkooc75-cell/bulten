import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Company } from "@bulten/config/companies";
import { createDatabase, schema, type DatabaseConnection } from "@bulten/database";
import { runMigrations } from "@bulten/database/migrate";
import {
  extractAnnualFinancials,
  extractQuarterlyFinancials,
  fiscalQuarterOf,
  refreshCompanyFinancials,
  type SecCompanyFacts,
} from "../src/companies/sec";

/** SEC companyfacts yanıtının küçültülmüş hâli. */
function fact(end: string, val: number, extra: Record<string, unknown> = {}) {
  return {
    end,
    val,
    form: "10-K",
    fp: "FY",
    filed: `${Number(end.slice(0, 4)) + 1}-02-20`,
    ...extra,
  };
}
function annual(year: number, val: number, extra: Record<string, unknown> = {}) {
  return fact(`${year}-12-31`, val, { start: `${year}-01-01`, ...extra });
}
/** 2024'ün n. çeyreği (10-Q). */
function quarter(n: 1 | 2 | 3, val: number, extra: Record<string, unknown> = {}) {
  const [start, end] = (
    {
      1: ["2024-01-01", "2024-03-31"],
      2: ["2024-04-01", "2024-06-30"],
      3: ["2024-07-01", "2024-09-30"],
    } as const
  )[n];
  return fact(end, val, {
    start,
    form: "10-Q",
    fp: `Q${n}`,
    filed: `${end.slice(0, 8)}28`,
    ...extra,
  });
}

const facts: SecCompanyFacts = {
  cik: 123,
  entityName: "Örnek AI",
  facts: {
    "us-gaap": {
      // Şirket 2022'de etiket değiştirmiş: eski yıllar başka etikette.
      RevenueFromContractWithCustomerExcludingAssessedTax: {
        units: { USD: [annual(2019, 50), annual(2020, 60), annual(2021, 70)] },
      },
      Revenues: {
        units: {
          USD: [
            annual(2022, 80),
            annual(2023, 90),
            annual(2024, 100, { accn: "0000123-25-000010" }),
            // Çeyreklik değer yıllık sayılmamalı.
            fact("2024-12-31", 30, { start: "2024-10-01", form: "10-K" }),
            // 10-Q yıllık rapor değildir.
            annual(2024, 999, { form: "10-Q" }),
            // Sonraki yıl düzeltilmiş (restated) rakam kazanır.
            annual(2023, 95, { filed: "2025-02-20" }),
            quarter(1, 20),
            quarter(2, 25),
            quarter(3, 25, { accn: "0000123-24-000030" }),
          ],
        },
      },
      NetIncomeLoss: {
        units: {
          USD: [annual(2023, -5), annual(2024, 12), quarter(1, 2), quarter(2, 3), quarter(3, 4)],
        },
      },
      EarningsPerShareDiluted: {
        units: { "USD/shares": [annual(2023, -0.05), annual(2024, 2.94)] },
      },
      Assets: {
        units: {
          USD: [
            fact("2024-12-31", 500),
            fact("2023-12-31", 400),
            fact("2024-09-30", 450, { form: "10-Q" }),
          ],
        },
      },
      StockholdersEquity: { units: { USD: [fact("2024-12-31", 300)] } },
    },
  },
};

describe("SEC bilanço ayrıştırma", () => {
  it("son 5 yılı, etiket değişse de yıl yıl birleştirir", () => {
    const rows = extractAnnualFinancials(facts);
    expect(rows.map((r) => r.fiscalYear)).toEqual([2024, 2023, 2022, 2021, 2020]);
    expect(rows.map((r) => r.revenue)).toEqual([100, 95, 80, 70, 60]);
    expect(rows[0]).toMatchObject({
      currency: "USD",
      netIncome: 12,
      totalAssets: 500,
      equity: 300,
      // Yükümlülük verilmemişse varlık - özkaynak.
      totalLiabilities: 200,
      cash: null,
      // Hisse başı kâr yuvarlanmaz.
      epsDiluted: 2.94,
      sourceUrl: "https://www.sec.gov/Archives/edgar/data/123/000012325000010/",
    });
    expect(rows[1]!.netIncome).toBe(-5);
  });

  it("çeyrekleri çıkarır; 4. çeyreği yıllık rakamdan hesaplar", () => {
    const rows = extractQuarterlyFinancials(facts);
    expect(rows.map((r) => [r.fiscalYear, r.fiscalQuarter, r.revenue])).toEqual([
      [2024, 4, 30],
      [2024, 3, 25],
      [2024, 2, 25],
      [2024, 1, 20],
    ]);
    // Gelirin 4. çeyreği 10-K'de ayrıca var; net kâr ise 12 - (2 + 3 + 4).
    expect(rows[0]!.netIncome).toBe(3);
    expect(rows[1]).toMatchObject({
      periodStart: "2024-07-01",
      totalAssets: 450,
      derived: false,
      form: "10-Q",
      sourceUrl: "https://www.sec.gov/Archives/edgar/data/123/000012324000030/",
    });
  });

  it("4. çeyrek yoksa yıllıktan türetir ve işaretler", () => {
    const only: SecCompanyFacts = {
      cik: 5,
      entityName: "Türetme",
      facts: {
        "us-gaap": {
          Revenues: {
            units: { USD: [annual(2024, 100), quarter(1, 20), quarter(2, 25), quarter(3, 30)] },
          },
        },
      },
    };
    const [q4] = extractQuarterlyFinancials(only);
    expect(q4).toMatchObject({
      fiscalQuarter: 4,
      periodStart: "2024-10-01",
      periodEnd: "2024-12-31",
      revenue: 25,
      derived: true,
      epsDiluted: null,
    });
  });

  it("mali çeyreği şirketin yıl sonuna göre bulur", () => {
    // NVIDIA: mali yıl ocak sonunda biter.
    const ends = ["2025-01-26", "2026-01-25"];
    expect(fiscalQuarterOf("2025-10-26", ends)).toEqual({ fiscalYear: 2026, fiscalQuarter: 3 });
    expect(fiscalQuarterOf("2026-01-25", ends)).toEqual({ fiscalYear: 2026, fiscalQuarter: 4 });
    // Henüz yıllık rapor yok: son yıl sonundan ileri sayılır.
    expect(fiscalQuarterOf("2026-04-26", ends)).toEqual({ fiscalYear: 2027, fiscalQuarter: 1 });
    // Hiç yıllık rapor yok: takvim yılı varsayılır.
    expect(fiscalQuarterOf("2026-09-30", [])).toEqual({ fiscalYear: 2026, fiscalQuarter: 3 });
  });

  it("ana para birimini seçer (çevrilmiş dolar değerlerini değil)", () => {
    const ifrs: SecCompanyFacts = {
      cik: 1,
      entityName: "Tayvan",
      facts: {
        "ifrs-full": {
          Revenue: {
            units: {
              TWD: [annual(2023, 2000, { form: "20-F" }), annual(2024, 2500, { form: "20-F" })],
              USD: [annual(2024, 80, { form: "20-F" })],
            },
          },
        },
      },
    };
    const rows = extractAnnualFinancials(ifrs);
    expect(rows.map((r) => [r.currency, r.revenue])).toEqual([
      ["TWD", 2500],
      ["TWD", 2000],
    ]);
  });
});

const url = process.env.DATABASE_URL;

describe.skipIf(!url)("bilançoları yenileme", () => {
  let conn: DatabaseConnection;
  const company = { slug: "test-sirket-sec", secCik: 123 } as Company;

  beforeAll(async () => {
    conn = createDatabase(url!, { max: 2 });
    await runMigrations(conn.db);
    await conn.db
      .delete(schema.companyFinancials)
      .where(eq(schema.companyFinancials.companySlug, company.slug));
    await conn.db
      .delete(schema.companyQuarterlyFinancials)
      .where(eq(schema.companyQuarterlyFinancials.companySlug, company.slug));
  });

  afterAll(async () => {
    await conn.db
      .delete(schema.companyFinancials)
      .where(eq(schema.companyFinancials.companySlug, company.slug));
    await conn.db
      .delete(schema.companyQuarterlyFinancials)
      .where(eq(schema.companyQuarterlyFinancials.companySlug, company.slug));
    await conn?.close();
  });

  it("yazar, bir hafta içinde yeniden çekmez, hata eski veriyi silmez", async () => {
    let calls = 0;
    const okFetch = (async () => {
      calls++;
      return new Response(JSON.stringify(facts), { status: 200 });
    }) as typeof fetch;
    const now = new Date("2026-12-18T10:00:00Z");

    const first = await refreshCompanyFinancials(conn.db, {
      fetch: okFetch,
      companies: [company],
      now,
      delayMs: 0,
    });
    expect(first.refreshed).toEqual([company.slug]);
    const rows = await conn.db
      .select()
      .from(schema.companyFinancials)
      .where(eq(schema.companyFinancials.companySlug, company.slug));
    expect(rows).toHaveLength(5);
    const quarters = await conn.db
      .select()
      .from(schema.companyQuarterlyFinancials)
      .where(eq(schema.companyQuarterlyFinancials.companySlug, company.slug));
    expect(quarters).toHaveLength(4);

    const second = await refreshCompanyFinancials(conn.db, {
      fetch: okFetch,
      companies: [company],
      now: new Date(now.getTime() + 86_400_000),
      delayMs: 0,
    });
    expect(second.skipped).toBe(1);
    expect(calls).toBe(1);

    const failing = (async () => new Response("", { status: 503 })) as typeof fetch;
    const third = await refreshCompanyFinancials(conn.db, {
      fetch: failing,
      companies: [company],
      now: new Date(now.getTime() + 8 * 86_400_000),
      delayMs: 0,
    });
    expect(third.failed).toEqual([company.slug]);
    const after = await conn.db
      .select()
      .from(schema.companyFinancials)
      .where(eq(schema.companyFinancials.companySlug, company.slug));
    expect(after).toHaveLength(5);
  });
});
