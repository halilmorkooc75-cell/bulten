import { and, asc, desc, eq } from "drizzle-orm";
import { schema, type Database } from "@bulten/database";

export type CompanyFinancialRow = typeof schema.companyFinancials.$inferSelect;

/**
 * Şirketin son yıllık bilançoları (yeniden eskiye). Tablo henüz yoksa
 * (yeni sürüm, worker migration'ı uygulamadan önce yayınlandıysa) sayfa
 * çökmesin diye boş liste döner.
 */
export async function getCompanyFinancials(
  db: Database,
  slug: string,
): Promise<CompanyFinancialRow[]> {
  try {
    return await db
      .select()
      .from(schema.companyFinancials)
      .where(eq(schema.companyFinancials.companySlug, slug))
      .orderBy(desc(schema.companyFinancials.periodEnd))
      .limit(5);
  } catch (error) {
    console.warn(`[companies] ${slug} bilançosu okunamadı: ${(error as Error).message}`);
    return [];
  }
}

/** Her şirketin en son yıllık geliri; katalogda gösterilir. */
export async function getLatestRevenues(db: Database): Promise<Map<string, CompanyFinancialRow>> {
  try {
    const rows = await db
      .selectDistinctOn([schema.companyFinancials.companySlug])
      .from(schema.companyFinancials)
      .orderBy(schema.companyFinancials.companySlug, desc(schema.companyFinancials.periodEnd));
    return new Map(rows.map((row) => [row.companySlug, row]));
  } catch (error) {
    console.warn(`[companies] gelirler okunamadı: ${(error as Error).message}`);
    return new Map();
  }
}

const CURRENCY_SUFFIX: Record<string, string> = {
  USD: "$",
  EUR: "€",
  CNY: "yuan",
  TWD: "Tayvan doları",
};

/** 215938000000 → "215,9 milyar $". */
export function formatMoney(value: number | null | undefined, currency: string): string {
  if (value === null || value === undefined) return "—";
  const suffix = CURRENCY_SUFFIX[currency] ?? currency;
  const abs = Math.abs(value);
  const [divisor, unit] =
    abs >= 1e12
      ? [1e12, "trilyon"]
      : abs >= 1e9
        ? [1e9, "milyar"]
        : abs >= 1e6
          ? [1e6, "milyon"]
          : [1, ""];
  const number = new Intl.NumberFormat("tr-TR", {
    maximumFractionDigits: divisor === 1 ? 0 : abs / divisor >= 100 ? 0 : 1,
  }).format(value / divisor);
  return [number, unit, suffix].filter(Boolean).join(" ");
}

/** Mali yıl etiketi: takvim yılıyla bitmeyenlerde bitiş ayı da yazılır. */
export function fiscalYearLabel(row: Pick<CompanyFinancialRow, "fiscalYear" | "periodEnd">) {
  const month = Number(row.periodEnd.slice(5, 7));
  if (month === 12) return String(row.fiscalYear);
  const monthName = new Intl.DateTimeFormat("tr-TR", { month: "short", timeZone: "UTC" }).format(
    new Date(`${row.periodEnd}T00:00:00Z`),
  );
  return `${row.fiscalYear} (${monthName})`;
}

export type CompanyReportRow = Omit<typeof schema.companyReports.$inferSelect, "statements">;
export type CompanyReport = typeof schema.companyReports.$inferSelect;

/** Şirketin son 5 yıllık SEC raporları (tablolar olmadan), yeniden eskiye. */
export async function listCompanyReports(db: Database, slug: string): Promise<CompanyReportRow[]> {
  const { companyReports: t } = schema;
  try {
    return await db
      .select({
        accession: t.accession,
        companySlug: t.companySlug,
        form: t.form,
        periodEnd: t.periodEnd,
        filedAt: t.filedAt,
        fiscalYear: t.fiscalYear,
        fiscalQuarter: t.fiscalQuarter,
        documentUrl: t.documentUrl,
        fetchedAt: t.fetchedAt,
      })
      .from(t)
      .where(eq(t.companySlug, slug))
      .orderBy(desc(t.periodEnd), asc(t.filedAt));
  } catch (error) {
    console.warn(`[companies] ${slug} raporları okunamadı: ${(error as Error).message}`);
    return [];
  }
}

export async function getCompanyReport(
  db: Database,
  slug: string,
  accession: string,
): Promise<CompanyReport | null> {
  const { companyReports: t } = schema;
  const [row] = await db
    .select()
    .from(t)
    .where(and(eq(t.companySlug, slug), eq(t.accession, accession)))
    .limit(1);
  return row ?? null;
}

function shortMonth(isoDate: string) {
  return new Intl.DateTimeFormat("tr-TR", {
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${isoDate}T00:00:00Z`));
}

/** Mali yılı takvim yılıyla aynı mı (Aralık'ta biten yıl). */
export function isCalendarYear(
  row: Pick<CompanyReportRow, "fiscalYear" | "fiscalQuarter" | "periodEnd">,
) {
  const month = Number(row.periodEnd.slice(5, 7));
  return month === row.fiscalQuarter * 3 && Number(row.periodEnd.slice(0, 4)) === row.fiscalYear;
}

/**
 * Rapor etiketi: "2026 3. çeyrek" ya da mali yılı farklı şirketlerde
 * "2027 mali yılı 3. çeyrek (Eki 2026)". Yıllık rapor (10-K) 4. çeyreği kapsar.
 */
export function reportLabel(
  row: Pick<CompanyReportRow, "fiscalYear" | "fiscalQuarter" | "periodEnd" | "form">,
) {
  const part = row.form.startsWith("10-K")
    ? "yıllık rapor (4. çeyrek)"
    : `${row.fiscalQuarter}. çeyrek`;
  const amended = row.form.endsWith("/A") ? ", düzeltme" : "";
  if (isCalendarYear(row)) return `${row.fiscalYear} ${part}${amended}`;
  return `${row.fiscalYear} mali yılı ${part} (${shortMonth(row.periodEnd)})${amended}`;
}
