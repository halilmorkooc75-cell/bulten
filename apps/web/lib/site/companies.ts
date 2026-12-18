import { and, asc, between, desc, eq } from "drizzle-orm";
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

/**
 * Raporun yerleştirileceği takvim yılı ve takvim çeyreği (Oca–Mar = 1 …
 * Eki–Ara = 4): dönem sonuna en yakın takvim çeyreği sonu, yani dönemle en
 * çok örtüşen takvim çeyreği. NVIDIA'nın Ağu–Eki çeyreği 3. çeyreğe, Ocak'ta
 * biten yılı önceki takvim yılının 4. çeyreğine düşer.
 */
export function calendarQuarterOf(periodEnd: string) {
  const end = Date.parse(`${periodEnd}T00:00:00Z`);
  const year = Number(periodEnd.slice(0, 4));
  let best = { year, quarter: 1, distance: Infinity };
  for (const y of [year - 1, year, year + 1]) {
    for (const quarter of [1, 2, 3, 4]) {
      // Çeyreğin son günü: sonraki çeyreğin ilk gününden bir gün önce.
      const quarterEnd = Date.UTC(y, quarter * 3, 0);
      const distance = Math.abs(end - quarterEnd);
      if (distance < best.distance) best = { year: y, quarter, distance };
    }
  }
  return { year: best.year, quarter: best.quarter };
}

const SHORT_MONTH = new Intl.DateTimeFormat("tr-TR", { month: "short", timeZone: "UTC" });

/**
 * Dönemin kapsadığı aylar: "Ağu–Eki 2026", yıl dönümünde "Kas 2025–Oca 2026".
 * Yıllık rapor için 12 ay: "Şub 2025–Oca 2026".
 */
export function periodMonthsLabel(periodEnd: string, months = 3) {
  const end = new Date(`${nominalPeriodEnd(periodEnd)}T00:00:00Z`);
  const start = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth() - (months - 1), 1));
  const endYear = end.getUTCFullYear();
  const startYear = start.getUTCFullYear();
  const from = SHORT_MONTH.format(start);
  const to = SHORT_MONTH.format(end);
  if (months === 12 && end.getUTCMonth() === 11) return String(endYear);
  return startYear === endYear
    ? `${from}–${to} ${endYear}`
    : `${from} ${startYear}–${to} ${endYear}`;
}

/** Mali yılın bittiği ay adı (ör. "Haziran"); takvim yılıyla bitiyorsa null. */
export function fiscalYearEndMonth(periodEnd: string) {
  const end = nominalPeriodEnd(periodEnd);
  if (end.slice(5, 7) === "12") return null;
  return new Intl.DateTimeFormat("tr-TR", { month: "long", timeZone: "UTC" }).format(
    new Date(`${end}T00:00:00Z`),
  );
}

/** Çeyrekleri takvim çeyrekleriyle birebir örtüşüyor mu (Mar/Haz/Eyl/Ara'da bitiyor mu). */
export function alignsWithCalendar(periodEnd: string) {
  return Number(nominalPeriodEnd(periodEnd).slice(5, 7)) % 3 === 0;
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

/**
 * Yıllık raporla aynı mali yılın 3. çeyrek raporu (10-Q): yıl sonundan
 * yaklaşık 3 ay önce biter. Son çeyreğin hesaplanması için gerekir.
 */
export async function getThirdQuarterReport(
  db: Database,
  slug: string,
  annual: Pick<CompanyReport, "periodEnd">,
): Promise<CompanyReport | null> {
  const { companyReports: t } = schema;
  const end = Date.parse(`${annual.periodEnd}T00:00:00Z`);
  const day = (offset: number) => new Date(end - offset * 86_400_000).toISOString().slice(0, 10);
  const [row] = await db
    .select()
    .from(t)
    .where(
      and(eq(t.companySlug, slug), eq(t.form, "10-Q"), between(t.periodEnd, day(110), day(70))),
    )
    .orderBy(desc(t.periodEnd))
    .limit(1);
  return row ?? null;
}

type LabelRow = Pick<CompanyReportRow, "fiscalYear" | "fiscalQuarter" | "periodEnd" | "form">;

const isAnnual = (row: Pick<CompanyReportRow, "form">) => row.form.startsWith("10-K");

/**
 * Sitedeki tabloyla aynı dilde rapor etiketi. Çeyrek: "2026 3. çeyrek
 * (Ağu–Eki 2026)"; yıllık: "2025 yıllık rapor (Şub 2025–Oca 2026)";
 * mali 4. çeyrek (yıllık rapordan hesaplanan): `quarter4: true`.
 */
export function reportLabel(row: LabelRow, options: { quarter4?: boolean } = {}) {
  const { year, quarter } = calendarQuarterOf(row.periodEnd);
  const amended = row.form.endsWith("/A") ? ", düzeltme" : "";
  if (isAnnual(row) && !options.quarter4) {
    const months = periodMonthsLabel(row.periodEnd, 12);
    return months === String(year)
      ? `${year} yıllık rapor${amended}`
      : `${year} yıllık rapor (${months})${amended}`;
  }
  return `${year} ${quarter}. çeyrek (${periodMonthsLabel(row.periodEnd)})${amended}`;
}

/**
 * Şirketin kendi mali takvimindeki adı, tablodaki takvim adından farklıysa:
 * "Şirketin 2027 mali yılı 3. çeyreği". Aynıysa null.
 */
export function fiscalPeriodNote(row: LabelRow, options: { quarter4?: boolean } = {}) {
  const { year, quarter } = calendarQuarterOf(row.periodEnd);
  if (isAnnual(row) && !options.quarter4) {
    return row.fiscalYear === year && fiscalYearEndMonth(row.periodEnd) === null
      ? null
      : `Şirketin ${row.fiscalYear} mali yılı`;
  }
  const fiscalQuarter = isAnnual(row) ? 4 : row.fiscalQuarter;
  if (row.fiscalYear === year && fiscalQuarter === quarter) return null;
  return `Şirketin ${row.fiscalYear} mali yılı ${fiscalQuarter}. çeyreği`;
}
