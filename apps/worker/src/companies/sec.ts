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

export const USER_AGENT = process.env.SEC_USER_AGENT || "BultenBot/0.1 (yapay zeka haber sitesi)";
const ANNUAL_FORMS = new Set(["10-K", "10-K/A", "20-F", "20-F/A", "40-F", "40-F/A"]);
/** Çeyrek rakamları 10-Q'larda; 3. çeyreğe kadar olan dönemler 10-K'de karşılaştırma olarak da geçer. */
const QUARTERLY_FORMS = new Set(["10-Q", "10-Q/A", "10-K", "10-K/A"]);
export const FINANCIAL_QUARTERS = 12;
/**
 * ABD dışı şirketler çeyrek sonuçlarını 6-K ile verir; SEC bunları XBRL
 * olarak yayımlamaz. Bu şirketler için çeyreklik veri beklenmez.
 */
const NO_QUARTERLY_XBRL = new Set(["tsmc", "asml", "baidu"]);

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

export type QuarterlyFinancials = {
  periodStart: string;
  periodEnd: string;
  fiscalYear: number;
  fiscalQuarter: number;
  currency: string;
  derived: boolean;
  form: string | null;
  filedAt: string | null;
  sourceUrl: string | null;
} & Record<Metric, number | null>;

type Period = { start: string; end: string; latest: SecFact; earliest: SecFact };

/** Bir etiketin ~3 aylık (ya da ~1 yıllık) dönemleri, bitiş tarihine göre. */
function durationPeriods(
  facts: SecCompanyFacts,
  tag: string,
  unit: string,
  forms: Set<string>,
  minDays: number,
  maxDays: number,
) {
  const byEnd = new Map<string, Period>();
  for (const fact of concept(facts, tag)?.units[unit] ?? []) {
    if (!fact.form || !forms.has(fact.form) || !fact.start) continue;
    const length = days(fact.start, fact.end);
    if (length < minDays || length > maxDays) continue;
    const current = byEnd.get(fact.end);
    if (!current) {
      byEnd.set(fact.end, { start: fact.start, end: fact.end, latest: fact, earliest: fact });
      continue;
    }
    if ((fact.filed ?? "") > (current.latest.filed ?? "")) current.latest = fact;
    if ((fact.filed ?? "") < (current.earliest.filed ?? "")) current.earliest = fact;
  }
  return byEnd;
}

function instantValues(facts: SecCompanyFacts, tag: string, unit: string) {
  const byEnd = new Map<string, SecFact>();
  for (const fact of concept(facts, tag)?.units[unit] ?? []) {
    if (fact.start || !fact.form || !QUARTERLY_FORMS.has(fact.form)) continue;
    const current = byEnd.get(fact.end);
    if (!current || (fact.filed ?? "") > (current.filed ?? "")) byEnd.set(fact.end, fact);
  }
  return byEnd;
}

/**
 * Bir kalemin çeyrek değerleri. SEC'te 4. çeyrek ayrı verilmez; yıllık
 * değerden aynı mali yılın ilk üç çeyreği çıkarılarak bulunur.
 */
function quarterlyPeriods(facts: SecCompanyFacts, metric: Metric, currency: string) {
  const { tags, perShare } = CONCEPTS[metric];
  const unit = perShare ? `${currency}/shares` : currency;
  const quarters = new Map<string, Period & { derived: boolean; value: number }>();
  for (const tag of tags) {
    const q = durationPeriods(facts, tag, unit, QUARTERLY_FORMS, 80, 100);
    for (const [end, period] of q) {
      const existing = quarters.get(end);
      if (!existing) {
        quarters.set(end, { ...period, derived: false, value: period.latest.val });
      } else if ((period.earliest.filed ?? "") < (existing.earliest.filed ?? "")) {
        // Etiket değişmiş olabilir: kaynak rapor, rakamın ilk yayımlandığı rapor olsun.
        existing.earliest = period.earliest;
      }
    }
    // Hisse başı kâr toplanamaz (hisse sayısı değişir); 4. çeyrek türetilmez.
    if (perShare) continue;
    for (const [end, year] of durationPeriods(facts, tag, unit, ANNUAL_FORMS, 340, 380)) {
      if (quarters.has(end)) continue;
      const inYear = [...q.values()].filter(
        (p) => days(year.start, p.start) >= -3 && days(p.end, year.end) > 20,
      );
      if (inYear.length !== 3) continue;
      const lastEnd = inYear
        .map((p) => p.end)
        .sort()
        .at(-1)!;
      const start = new Date(Date.parse(lastEnd) + DAY_MS).toISOString().slice(0, 10);
      const value = year.latest.val - inYear.reduce((sum, p) => sum + p.latest.val, 0);
      quarters.set(end, { ...year, start, derived: true, value });
    }
  }
  return quarters;
}

/** Şirketin mali yıl sonları (yıllık raporlardaki gelir/kâr dönemlerinden), eskiden yeniye. */
function fiscalYearEnds(facts: SecCompanyFacts, currency: string): string[] {
  const ends = new Set<string>();
  for (const tag of [...CONCEPTS.revenue.tags, ...CONCEPTS.netIncome.tags]) {
    for (const end of durationPeriods(facts, tag, currency, ANNUAL_FORMS, 340, 380).keys()) {
      ends.add(end);
    }
  }
  return [...ends].sort();
}

/**
 * Çeyreğin mali yılı ve sırası. SEC'teki fy/fp alanları raporun dönemini
 * gösterir (karşılaştırma rakamlarında yanıltır); bu yüzden şirketin mali
 * yıl sonuna göre hesaplanır. Mali yıl, bittiği takvim yılıyla anılır
 * (NVIDIA'nın Ocak 2027'de biten yılı = 2027 mali yılı).
 */
export function fiscalQuarterOf(end: string, yearEnds: string[]) {
  // Çeyreği kapsayan mali yıl sonu; bilinmiyorsa son bilinen yıl sonundan ileri sayılır.
  let yearEnd = yearEnds.find((e) => days(end, e) >= -10);
  if (!yearEnd) {
    const last = yearEnds.at(-1) ?? `${end.slice(0, 4)}-12-31`;
    const date = new Date(`${last}T00:00:00Z`);
    while (days(end, date.toISOString().slice(0, 10)) < -10) {
      date.setUTCFullYear(date.getUTCFullYear() + 1);
    }
    yearEnd = date.toISOString().slice(0, 10);
  }
  const quartersLeft = Math.round(days(end, yearEnd) / 91.3);
  return {
    fiscalYear: Number(yearEnd.slice(0, 4)),
    fiscalQuarter: Math.min(4, Math.max(1, 4 - quartersLeft)),
  };
}

/** SEC verisinden en son `count` çeyreğin özet tablosu (yeniden eskiye). */
export function extractQuarterlyFinancials(
  facts: SecCompanyFacts,
  count = FINANCIAL_QUARTERS,
): QuarterlyFinancials[] {
  const currency = reportingCurrency(facts);
  if (!currency) return [];

  const durations = {} as Record<Metric, ReturnType<typeof quarterlyPeriods>>;
  const instants = {} as Record<Metric, Map<string, SecFact>>;
  for (const [metric, { kind, tags }] of Object.entries(CONCEPTS) as [
    Metric,
    (typeof CONCEPTS)[Metric],
  ][]) {
    if (kind === "duration") {
      durations[metric] = quarterlyPeriods(facts, metric, currency);
    } else {
      const merged = new Map<string, SecFact>();
      for (const tag of tags) {
        for (const [end, fact] of instantValues(facts, tag, currency)) {
          if (!merged.has(end)) merged.set(end, fact);
        }
      }
      instants[metric] = merged;
    }
  }

  const anchor = durations.revenue.size > 0 ? durations.revenue : durations.netIncome;
  const yearEnds = fiscalYearEnds(facts, currency);
  const ends = [...anchor.keys()].sort().reverse();
  const result: QuarterlyFinancials[] = [];
  let previousEnd: string | null = null;
  for (const end of ends) {
    // Dönem sonları birkaç gün kayabilir (52/53 haftalık yıllar); çok yakın iki dönemden yenisi.
    if (previousEnd && days(end, previousEnd) < 45) continue;
    previousEnd = end;
    const period = anchor.get(end)!;
    const { fiscalYear, fiscalQuarter } = fiscalQuarterOf(end, yearEnds);
    const row = {
      periodStart: period.start,
      periodEnd: end,
      fiscalYear,
      fiscalQuarter,
      currency,
      derived: period.derived,
      form: period.earliest.form ?? null,
      filedAt: period.earliest.filed ?? null,
      sourceUrl: filingUrl(facts.cik, period.earliest.accn),
    } as QuarterlyFinancials;
    for (const metric of Object.keys(CONCEPTS) as Metric[]) {
      const value =
        CONCEPTS[metric].kind === "duration"
          ? durations[metric].get(end)?.value
          : instants[metric].get(end)?.val;
      const valid = typeof value === "number" && Number.isFinite(value);
      row[metric] = !valid ? null : CONCEPTS[metric].perShare ? value : Math.round(value);
    }
    if (row.totalLiabilities === null && row.totalAssets !== null && row.equity !== null) {
      row.totalLiabilities = row.totalAssets - row.equity;
    }
    result.push(row);
    if (result.length >= count) break;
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
  const { companyFinancials, companyQuarterlyFinancials } = schema;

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

  // Çeyreklik tablo sonradan eklendi; boş olan şirketler bir kez yeniden çekilsin.
  const lastQuarterly = new Map(
    (
      await db
        .select({
          slug: companyQuarterlyFinancials.companySlug,
          at: max(companyQuarterlyFinancials.fetchedAt),
        })
        .from(companyQuarterlyFinancials)
        .groupBy(companyQuarterlyFinancials.companySlug)
    ).map((row) => [row.slug, row.at]),
  );
  const fresh = (at: Date | string | null | undefined) =>
    !!at && now.getTime() - new Date(at).getTime() < REFRESH_AFTER_MS;
  // 10-Q vermeyen (ABD dışı) şirketlerde çeyreklik veri hiç olmaz; onlar yalnız yıllığa bakar.
  const expectsQuarterly = (company: Company) => !NO_QUARTERLY_XBRL.has(company.slug);

  const report: RefreshReport = { refreshed: [], skipped: 0, failed: [] };
  for (const company of companies) {
    const quarterlyFresh = !expectsQuarterly(company) || fresh(lastQuarterly.get(company.slug));
    if (fresh(lastFetched.get(company.slug)) && quarterlyFresh) {
      report.skipped++;
      continue;
    }
    try {
      const facts = await fetchCompanyFacts(fetchFn, company.secCik!);
      const rows = extractAnnualFinancials(facts);
      const quarters = extractQuarterlyFinancials(facts);
      if (rows.length === 0 && quarters.length === 0) throw new Error("mali veri bulunamadı");
      await db.transaction(async (tx) => {
        for (const row of quarters) {
          const values = { ...row, companySlug: company.slug, fetchedAt: now };
          await tx
            .insert(companyQuarterlyFinancials)
            .values(values)
            .onConflictDoUpdate({
              target: [
                companyQuarterlyFinancials.companySlug,
                companyQuarterlyFinancials.periodEnd,
              ],
              set: values,
            });
        }
        if (quarters.length > 0) {
          await tx.delete(companyQuarterlyFinancials).where(
            and(
              eq(companyQuarterlyFinancials.companySlug, company.slug),
              notInArray(
                companyQuarterlyFinancials.periodEnd,
                quarters.map((q) => q.periodEnd),
              ),
            ),
          );
        }
        if (rows.length === 0) return;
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
