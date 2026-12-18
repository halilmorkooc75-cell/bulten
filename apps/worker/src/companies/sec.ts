import { and, eq, isNotNull, max, notInArray } from "drizzle-orm";
import { COMPANIES, type Company } from "@bulten/config/companies";
import { schema, type Database } from "@bulten/database";
import type { FetchLike } from "../sources/types";

/**
 * Halka açık şirketlerin son 5 yıllık bilançosu, ABD SEC'in ücretsiz XBRL
 * API'sinden (data.sec.gov "companyfacts"). ABD dışı şirketler de SEC'e
 * yıllık 20-F raporu verdiği için çoğu burada bulunur (TSMC, ASML, Baidu).
 *
 * SEC, otomatik istemcilerden kendini tanıtan bir User-Agent ister ve
 * saniyede 10 istekten fazlasını engeller; az sayıda şirket olduğu için
 * istekler sırayla atılır.
 */

export const FINANCIAL_YEARS = 5;
/** Bilançolar yılda bir değişir; haftada bir yenilemek yeter. */
export const REFRESH_AFTER_MS = 7 * 86_400_000;

const USER_AGENT = process.env.SEC_USER_AGENT || "BultenBot/0.1 (yapay zeka haber sitesi)";
const ANNUAL_FORMS = new Set(["10-K", "10-K/A", "20-F", "20-F/A", "40-F", "40-F/A"]);

type SecFact = {
  start?: string;
  end: string;
  val: number;
  fy?: number;
  fp?: string;
  form?: string;
  filed?: string;
  accn?: string;
};
type SecConcept = { units: Record<string, SecFact[]> };
export type SecCompanyFacts = {
  cik: number;
  entityName: string;
  facts: Record<string, Record<string, SecConcept>>;
};

type Metric =
  | "revenue"
  | "operatingIncome"
  | "netIncome"
  | "totalAssets"
  | "totalLiabilities"
  | "equity"
  | "cash"
  | "epsDiluted";

/**
 * Her kalem için aday XBRL etiketleri, öncelik sırasıyla. Şirketler yıllar
 * içinde etiket değiştirebildiği için (ör. NVIDIA) yıl yıl ilk bulunan alınır.
 */
const CONCEPTS: Record<
  Metric,
  { kind: "duration" | "instant"; tags: string[]; perShare?: boolean }
> = {
  revenue: {
    kind: "duration",
    tags: [
      "us-gaap:Revenues",
      "us-gaap:RevenueFromContractWithCustomerExcludingAssessedTax",
      "us-gaap:SalesRevenueNet",
      "ifrs-full:Revenue",
    ],
  },
  operatingIncome: {
    kind: "duration",
    tags: ["us-gaap:OperatingIncomeLoss", "ifrs-full:ProfitLossFromOperatingActivities"],
  },
  netIncome: {
    kind: "duration",
    tags: [
      "us-gaap:NetIncomeLoss",
      "us-gaap:ProfitLoss",
      "ifrs-full:ProfitLossAttributableToOwnersOfParent",
      "ifrs-full:ProfitLoss",
    ],
  },
  totalAssets: { kind: "instant", tags: ["us-gaap:Assets", "ifrs-full:Assets"] },
  totalLiabilities: { kind: "instant", tags: ["us-gaap:Liabilities", "ifrs-full:Liabilities"] },
  equity: {
    kind: "instant",
    tags: [
      "us-gaap:StockholdersEquity",
      "us-gaap:StockholdersEquityIncludingPortionAttributableToNoncontrollingInterest",
      "ifrs-full:EquityAttributableToOwnersOfParent",
      "ifrs-full:Equity",
    ],
  },
  cash: {
    kind: "instant",
    tags: ["us-gaap:CashAndCashEquivalentsAtCarryingValue", "ifrs-full:CashAndCashEquivalents"],
  },
  /** Seyreltilmiş hisse başına kâr; F/K oranı bununla hesaplanır. */
  epsDiluted: {
    kind: "duration",
    tags: ["us-gaap:EarningsPerShareDiluted", "ifrs-full:DilutedEarningsLossPerShare"],
    perShare: true,
  },
};

export type AnnualFinancials = {
  periodEnd: string;
  fiscalYear: number;
  currency: string;
  form: string | null;
  filedAt: string | null;
  sourceUrl: string | null;
} & Record<Metric, number | null>;

const DAY_MS = 86_400_000;
function days(start: string, end: string) {
  return (Date.parse(end) - Date.parse(start)) / DAY_MS;
}

function concept(facts: SecCompanyFacts, tag: string): SecConcept | undefined {
  const [taxonomy, name] = tag.split(":") as [string, string];
  return facts.facts[taxonomy]?.[name];
}

/**
 * Şirketin raporlama para birimi: gelir kalemlerinde en çok yıllık değeri
 * olan birim. TSMC gibi şirketler son yılı ayrıca dolara çevirip verir;
 * ana para birimi (TWD) yine de en çok değere sahiptir.
 */
function reportingCurrency(facts: SecCompanyFacts): string | null {
  const counts = new Map<string, number>();
  for (const tag of [...CONCEPTS.revenue.tags, ...CONCEPTS.totalAssets.tags]) {
    for (const [unit, values] of Object.entries(concept(facts, tag)?.units ?? {})) {
      if (!/^[A-Z]{3}$/.test(unit)) continue;
      const annual = values.filter((v) => v.form && ANNUAL_FORMS.has(v.form)).length;
      counts.set(unit, (counts.get(unit) ?? 0) + annual);
    }
  }
  let best: string | null = null;
  for (const [unit, count] of counts) {
    if (count > 0 && (best === null || count > counts.get(best)!)) best = unit;
  }
  return best;
}

/** Bir etiketin yıllık değerleri, dönem sonu tarihine göre; aynı dönem için en son verilen rapor kazanır. */
function annualValues(
  facts: SecCompanyFacts,
  tag: string,
  kind: "duration" | "instant",
  unit: string,
) {
  const byEnd = new Map<string, SecFact>();
  for (const fact of concept(facts, tag)?.units[unit] ?? []) {
    if (!fact.form || !ANNUAL_FORMS.has(fact.form)) continue;
    if (kind === "duration") {
      // Yıllık raporlarda çeyrek ve altı aylık rakamlar da bulunur; yalnız ~1 yıllık dönemler.
      if (!fact.start) continue;
      const length = days(fact.start, fact.end);
      if (length < 340 || length > 380) continue;
    } else if (fact.start) {
      continue;
    }
    const current = byEnd.get(fact.end);
    if (!current || (fact.filed ?? "") > (current.filed ?? "")) byEnd.set(fact.end, fact);
  }
  return byEnd;
}

function filingUrl(cik: number, accn: string | undefined) {
  if (!accn) return null;
  return `https://www.sec.gov/Archives/edgar/data/${cik}/${accn.replaceAll("-", "")}/`;
}

/** SEC verisinden en son `years` mali yılın özet tablosu (yeniden eskiye). */
export function extractAnnualFinancials(
  facts: SecCompanyFacts,
  years = FINANCIAL_YEARS,
): AnnualFinancials[] {
  const currency = reportingCurrency(facts);
  if (!currency) return [];

  const values = {} as Record<Metric, Map<string, SecFact>>;
  for (const [metric, { kind, tags, perShare }] of Object.entries(CONCEPTS) as [
    Metric,
    (typeof CONCEPTS)[Metric],
  ][]) {
    const merged = new Map<string, SecFact>();
    for (const tag of tags) {
      const unit = perShare ? `${currency}/shares` : currency;
      for (const [end, fact] of annualValues(facts, tag, kind, unit)) {
        if (!merged.has(end)) merged.set(end, fact);
      }
    }
    values[metric] = merged;
  }

  // Dönemler gelir (yoksa toplam varlık) tablosundan; mali yıl sonları ayda bir kayabildiği için
  // (52/53 haftalık yıllar) aynı yıl içinde biten iki dönemden yenisi alınır.
  const anchor = values.revenue.size > 0 ? values.revenue : values.totalAssets;
  const ends = [...anchor.keys()].sort().reverse();
  const seenYears = new Set<number>();
  const result: AnnualFinancials[] = [];
  for (const end of ends) {
    const year = Number(end.slice(0, 4));
    if (seenYears.has(year)) continue;
    seenYears.add(year);
    const source = anchor.get(end)!;
    const row = {
      periodEnd: end,
      fiscalYear: year,
      currency,
      form: source.form ?? null,
      filedAt: source.filed ?? null,
      sourceUrl: filingUrl(facts.cik, source.accn),
    } as AnnualFinancials;
    for (const metric of Object.keys(CONCEPTS) as Metric[]) {
      const value = values[metric].get(end)?.val;
      const valid = typeof value === "number" && Number.isFinite(value);
      // Hisse başı kâr kuruşlu kalır; diğer tutarlar tam birime yuvarlanır.
      row[metric] = !valid ? null : CONCEPTS[metric].perShare ? value : Math.round(value);
    }
    // Bazı şirketler toplam yükümlülüğü ayrıca vermez: varlık - özkaynak.
    if (row.totalLiabilities === null && row.totalAssets !== null && row.equity !== null) {
      row.totalLiabilities = row.totalAssets - row.equity;
    }
    result.push(row);
    if (result.length >= years) break;
  }
  return result;
}

export async function fetchCompanyFacts(fetchFn: FetchLike, cik: number): Promise<SecCompanyFacts> {
  const url = `https://data.sec.gov/api/xbrl/companyfacts/CIK${String(cik).padStart(10, "0")}.json`;
  const response = await fetchFn(url, {
    headers: { "user-agent": USER_AGENT, accept: "application/json" },
    signal: AbortSignal.timeout(30_000),
  });
  if (!response.ok) throw new Error(`SEC ${cik} isteği ${response.status} döndü`);
  return (await response.json()) as SecCompanyFacts;
}

export type RefreshReport = { refreshed: string[]; skipped: number; failed: string[] };

/**
 * Bilançosu bir haftadan eski (ya da hiç olmayan) halka açık şirketleri
 * yeniler. Bir şirketin hatası diğerlerini durdurmaz; eski veri yerinde kalır.
 */
export async function refreshCompanyFinancials(
  db: Database,
  options: {
    fetch?: FetchLike;
    companies?: Company[];
    now?: Date;
    delayMs?: number;
  } = {},
): Promise<RefreshReport> {
  const fetchFn = options.fetch ?? fetch;
  const now = options.now ?? new Date();
  const delayMs = options.delayMs ?? 250;
  const companies = (options.companies ?? COMPANIES).filter((c) => c.secCik);
  const { companyFinancials } = schema;

  const lastFetched = new Map(
    (
      await db
        .select({ slug: companyFinancials.companySlug, at: max(companyFinancials.fetchedAt) })
        .from(companyFinancials)
        // Hisse başı kâr sütunu sonradan eklendi; boş olanlar bir kez yeniden çekilsin.
        .where(isNotNull(companyFinancials.epsDiluted))
        .groupBy(companyFinancials.companySlug)
    ).map((row) => [row.slug, row.at]),
  );

  const report: RefreshReport = { refreshed: [], skipped: 0, failed: [] };
  for (const company of companies) {
    const last = lastFetched.get(company.slug);
    if (last && now.getTime() - new Date(last).getTime() < REFRESH_AFTER_MS) {
      report.skipped++;
      continue;
    }
    try {
      const facts = await fetchCompanyFacts(fetchFn, company.secCik!);
      const rows = extractAnnualFinancials(facts);
      if (rows.length === 0) throw new Error("yıllık veri bulunamadı");
      await db.transaction(async (tx) => {
        for (const row of rows) {
          const values = { ...row, companySlug: company.slug, fetchedAt: now };
          await tx
            .insert(companyFinancials)
            .values(values)
            .onConflictDoUpdate({
              target: [companyFinancials.companySlug, companyFinancials.periodEnd],
              set: values,
            });
        }
        // Yalnız son 5 yıl kalsın.
        await tx.delete(companyFinancials).where(
          and(
            eq(companyFinancials.companySlug, company.slug),
            notInArray(
              companyFinancials.periodEnd,
              rows.map((r) => r.periodEnd),
            ),
          ),
        );
      });
      report.refreshed.push(company.slug);
    } catch (error) {
      report.failed.push(company.slug);
      console.warn(`[companies] ${company.slug}: ${(error as Error).message}`);
    }
    if (delayMs > 0) await new Promise((resolve) => setTimeout(resolve, delayMs));
  }
  return report;
}
