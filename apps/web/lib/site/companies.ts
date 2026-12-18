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

/**
 * Dönemin "adı" olan bitiş tarihi. 52/53 haftalık mali yıl kullanan şirketler
 * (NVIDIA, Apple, Intel, AMD, Broadcom…) çeyreği ay sonu yerine bir hafta
 * sonunda kapatır; 30 Nisan yerine 1 Mayıs'ta biten çeyrek aslında Nisan
 * çeyreğidir. Ayın ilk 7 gününde biten dönem önceki ayın son gününe çekilir,
 * böylece tabloda aylar kaymaz. Gerçek tarih SEC raporunda ve PDF'te durur.
 */
export function nominalPeriodEnd(isoDate: string) {
  const date = new Date(`${isoDate}T00:00:00Z`);
  if (date.getUTCDate() <= 7) date.setUTCDate(0);
  return date.toISOString().slice(0, 10);
}

/** Dönemin düştüğü takvim yılı ve takvim çeyreği (Oca–Mar = 1 … Eki–Ara = 4). */
export function calendarQuarterOf(periodEnd: string) {
  const end = nominalPeriodEnd(periodEnd);
  return { year: Number(end.slice(0, 4)), quarter: Math.ceil(Number(end.slice(5, 7)) / 3) };
}

/** Mali yılın bittiği ay adı (ör. "Haziran"); takvim yılıyla bitiyorsa null. */
export function fiscalYearEndMonth(periodEnd: string) {
  const end = nominalPeriodEnd(periodEnd);
  if (end.slice(5, 7) === "12") return null;
  return new Intl.DateTimeFormat("tr-TR", { month: "long", timeZone: "UTC" }).format(
    new Date(`${end}T00:00:00Z`),
  );
}

/** Mali yıl etiketi: takvim yılıyla bitmeyenlerde bitiş ayı da yazılır. */
export function fiscalYearLabel(row: Pick<CompanyFinancialRow, "fiscalYear" | "periodEnd">) {
  const end = nominalPeriodEnd(row.periodEnd);
  const month = Number(end.slice(5, 7));
  if (month === 12) return String(row.fiscalYear);
  const monthName = new Intl.DateTimeFormat("tr-TR", { month: "short", timeZone: "UTC" }).format(
    new Date(`${end}T00:00:00Z`),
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

/** Dönemin kısa ay adı, ör. "Nis 2026" (52/53 haftalık yıllarda kaymadan). */
export function periodMonthLabel(isoDate: string) {
  return new Intl.DateTimeFormat("tr-TR", {
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${nominalPeriodEnd(isoDate)}T00:00:00Z`));
}

/** Mali yılı takvim yılıyla aynı mı (Aralık'ta biten yıl). */
export function isCalendarYear(
  row: Pick<CompanyReportRow, "fiscalYear" | "fiscalQuarter" | "periodEnd">,
) {
  const end = nominalPeriodEnd(row.periodEnd);
  const month = Number(end.slice(5, 7));
  return month === row.fiscalQuarter * 3 && Number(end.slice(0, 4)) === row.fiscalYear;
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
  return `${row.fiscalYear} mali yılı ${part} (${periodMonthLabel(row.periodEnd)})${amended}`;
}
