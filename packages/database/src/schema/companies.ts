import {
  bigint,
  boolean,
  doublePrecision,
  date,
  integer,
  pgTable,
  primaryKey,
  text,
  timestamp,
  varchar,
} from "drizzle-orm/pg-core";

const money = (name: string) => bigint(name, { mode: "number" });

/**
 * Halka açık şirketlerin yıllık mali tabloları. Şirket profilleri kodda
 * (@bulten/config/companies) durur; bu tabloyu worker, ABD SEC'in herkese
 * açık XBRL verisinden (10-K / 20-F yıllık raporları) doldurur. Her şirket
 * için en son 5 mali yıl tutulur. Tutarlar raporlama para biriminde, tam
 * birimdir (ör. dolar).
 */
export const companyFinancials = pgTable(
  "company_financials",
  {
    companySlug: varchar("company_slug", { length: 64 }).notNull(),
    /** Mali yılın bittiği gün; NVIDIA gibi şirketlerde ocak sonudur. */
    periodEnd: date("period_end", { mode: "string" }).notNull(),
    fiscalYear: integer("fiscal_year").notNull(),
    currency: varchar("currency", { length: 3 }).notNull(),
    revenue: money("revenue"),
    operatingIncome: money("operating_income"),
    netIncome: money("net_income"),
    totalAssets: money("total_assets"),
    totalLiabilities: money("total_liabilities"),
    equity: money("equity"),
    cash: money("cash"),
    /** Seyreltilmiş hisse başına kâr (raporlama para biriminde). */
    epsDiluted: doublePrecision("eps_diluted"),
    /** Kaynak rapor türü: 10-K, 20-F... */
    form: varchar("form", { length: 10 }),
    filedAt: date("filed_at", { mode: "string" }),
    sourceUrl: text("source_url"),
    fetchedAt: timestamp("fetched_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.companySlug, t.periodEnd] })],
);

/**
 * Halka açık şirketlerin çeyreklik mali tabloları (10-Q ve 10-K). SEC
 * 4. çeyreği ayrıca vermez; worker onu yıllık rakamdan ilk üç çeyreği
 * çıkararak hesaplar (`derived`). Son 12 çeyrek tutulur.
 */
export const companyQuarterlyFinancials = pgTable(
  "company_quarterly_financials",
  {
    companySlug: varchar("company_slug", { length: 64 }).notNull(),
    periodStart: date("period_start", { mode: "string" }).notNull(),
    periodEnd: date("period_end", { mode: "string" }).notNull(),
    fiscalYear: integer("fiscal_year").notNull(),
    /** 1-4; şirketin kendi mali yılına göre. */
    fiscalQuarter: integer("fiscal_quarter").notNull(),
    currency: varchar("currency", { length: 3 }).notNull(),
    revenue: money("revenue"),
    operatingIncome: money("operating_income"),
    netIncome: money("net_income"),
    totalAssets: money("total_assets"),
    totalLiabilities: money("total_liabilities"),
    equity: money("equity"),
    cash: money("cash"),
    epsDiluted: doublePrecision("eps_diluted"),
    /** 4. çeyrek yıllık rapordan hesaplandıysa true. */
    derived: boolean("derived").notNull().default(false),
    form: varchar("form", { length: 10 }),
    filedAt: date("filed_at", { mode: "string" }),
    sourceUrl: text("source_url"),
    fetchedAt: timestamp("fetched_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.companySlug, t.periodEnd] })],
);
