import { and, count, desc, eq, ilike, inArray, sql, type SQL } from "drizzle-orm";
import { schema, type Database } from "@bulten/database";

const { memberPasswords, subscribers } = schema;

export async function countActiveSubscribers(db: Database): Promise<number> {
  const [row] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(subscribers)
    .where(and(eq(subscribers.status, "active"), eq(subscribers.weeklyReport, true)));
  return row?.count ?? 0;
}

export type SubscriberStatus = (typeof subscribers.$inferSelect)["status"];
export type SubscriberFrequency = (typeof subscribers.$inferSelect)["frequency"];

/** Abonenin aldığı e-postalar, panelde gösterilecek biçimde ("Anlık, Günlük özet"). */
export function subscriptionLabel(
  row: Pick<SubscriberRow, "frequency" | "dailyDigest" | "weeklyReport">,
): string {
  const parts = [
    row.frequency === "instant" ? "Anlık" : null,
    row.dailyDigest ? "Günlük özet" : null,
    row.weeklyReport ? "Haftalık rapor" : null,
  ].filter(Boolean);
  return parts.length > 0 ? parts.join(", ") : "Yalnız şirket takibi";
}

/** Paneldeki sekmeler. "left": çıkan, adresi geri dönen ya da spam diyen. */
export const SUBSCRIBER_VIEWS = ["all", "active", "pending", "left"] as const;
export type SubscriberView = (typeof SUBSCRIBER_VIEWS)[number];

const LEFT_STATUSES: SubscriberStatus[] = ["unsubscribed", "bounced", "complained"];

export const SUBSCRIBERS_PAGE_SIZE = 100;

export interface SubscriberRow {
  id: string;
  email: string;
  status: SubscriberStatus;
  frequency: SubscriberFrequency;
  dailyDigest: boolean;
  weeklyReport: boolean;
  keywords: string[];
  categories: string[];
  companies: string[];
  hasAccount: boolean;
  signupSource: string | null;
  createdAt: Date;
  confirmedAt: Date | null;
  unsubscribedAt: Date | null;
}

export interface SubscriberStats {
  total: number;
  active: number;
  pending: number;
  left: number;
  accounts: number;
  /** Haftalık AI raporunu alan aktif aboneler. */
  weekly: number;
  /** Günlük özeti alan aktif aboneler. */
  daily: number;
  instant: number;
  /** Son 7 günde abone olan (onaylanan) kişi sayısı. */
  newThisWeek: number;
}

export function isSubscriberView(value: unknown): value is SubscriberView {
  return typeof value === "string" && (SUBSCRIBER_VIEWS as readonly string[]).includes(value);
}

function viewCondition(view: SubscriberView): SQL | undefined {
  switch (view) {
    case "active":
      return eq(subscribers.status, "active");
    case "pending":
      return eq(subscribers.status, "pending");
    case "left":
      return inArray(subscribers.status, LEFT_STATUSES);
    default:
      return undefined;
  }
}

/** ILIKE içinde % ve _ joker sayılmasın. */
function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (c) => `\\${c}`);
}

export interface SubscriberQuery {
  view?: SubscriberView;
  search?: string;
  page?: number;
  /** CSV indirmede tüm satırlar için null. */
  pageSize?: number | null;
}

export async function listSubscribers(
  db: Database,
  query: SubscriberQuery = {},
): Promise<{ rows: SubscriberRow[]; total: number }> {
  const conditions: SQL[] = [];
  const byView = viewCondition(query.view ?? "all");
  if (byView) conditions.push(byView);
  const search = query.search?.trim().toLowerCase();
  if (search) conditions.push(ilike(subscribers.email, `%${escapeLike(search)}%`));
  const where = conditions.length ? and(...conditions) : undefined;

  const pageSize = query.pageSize === undefined ? SUBSCRIBERS_PAGE_SIZE : query.pageSize;
  const page = Math.max(1, Math.floor(query.page ?? 1));

  const base = db
    .select({
      id: subscribers.id,
      email: subscribers.email,
      status: subscribers.status,
      frequency: subscribers.frequency,
      dailyDigest: subscribers.dailyDigest,
      weeklyReport: subscribers.weeklyReport,
      keywords: subscribers.keywords,
      categories: subscribers.categories,
      companies: subscribers.companies,
      hasAccount: sql<boolean>`${memberPasswords.subscriberId} is not null`,
      signupSource: subscribers.signupSource,
      createdAt: subscribers.createdAt,
      confirmedAt: subscribers.confirmedAt,
      unsubscribedAt: subscribers.unsubscribedAt,
    })
    .from(subscribers)
    .leftJoin(memberPasswords, eq(memberPasswords.subscriberId, subscribers.id))
    .where(where)
    .orderBy(desc(subscribers.createdAt), subscribers.email)
    .$dynamic();

  const rows =
    pageSize === null ? await base : await base.limit(pageSize).offset((page - 1) * pageSize);
  const [totalRow] = await db.select({ n: count() }).from(subscribers).where(where);
  return { rows, total: totalRow?.n ?? 0 };
}

export async function subscriberStats(db: Database, now = new Date()): Promise<SubscriberStats> {
  const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  const [row] = await db
    .select({
      total: sql<number>`count(*)::int`,
      active: sql<number>`count(*) filter (where ${subscribers.status} = 'active')::int`,
      pending: sql<number>`count(*) filter (where ${subscribers.status} = 'pending')::int`,
      left: sql<number>`count(*) filter (where ${inArray(subscribers.status, LEFT_STATUSES)})::int`,
      weekly: sql<number>`count(*) filter (where ${subscribers.status} = 'active' and ${subscribers.weeklyReport})::int`,
      daily: sql<number>`count(*) filter (where ${subscribers.status} = 'active' and ${subscribers.dailyDigest})::int`,
      instant: sql<number>`count(*) filter (where ${subscribers.status} = 'active' and ${subscribers.frequency} = 'instant')::int`,
      newThisWeek: sql<number>`count(*) filter (where ${subscribers.status} = 'active' and ${subscribers.confirmedAt} >= ${weekAgo.toISOString()}::timestamptz)::int`,
    })
    .from(subscribers);
  const [accounts] = await db.select({ n: count() }).from(memberPasswords);
  return {
    total: row?.total ?? 0,
    active: row?.active ?? 0,
    pending: row?.pending ?? 0,
    left: row?.left ?? 0,
    weekly: row?.weekly ?? 0,
    daily: row?.daily ?? 0,
    instant: row?.instant ?? 0,
    newThisWeek: row?.newThisWeek ?? 0,
    accounts: accounts?.n ?? 0,
  };
}

/** Excel'de açılabilen CSV (UTF-8 BOM, noktalı virgül ayraç). */
export function subscribersToCsv(rows: SubscriberRow[]): string {
  const cell = (value: string) => {
    // Formül enjeksiyonunu önle: =, +, -, @ ile başlayan hücreler metin sayılsın.
    const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
    return /[";\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
  };
  const iso = (d: Date | null) => (d ? d.toISOString() : "");
  const header = [
    "e-posta",
    "durum",
    "siklik",
    "gunluk_ozet",
    "haftalik_rapor",
    "uyelik",
    "kategoriler",
    "anahtar_kelimeler",
    "sirketler",
    "kayit",
    "onay",
    "cikis",
  ];
  const lines = rows.map((r) =>
    [
      r.email,
      r.status,
      r.frequency,
      r.dailyDigest ? "evet" : "hayir",
      r.weeklyReport ? "evet" : "hayir",
      r.hasAccount ? "evet" : "hayir",
      r.categories.join(", "),
      r.keywords.join(", "),
      r.companies.join(", "),
      iso(r.createdAt),
      iso(r.confirmedAt),
      iso(r.unsubscribedAt),
    ]
      .map(cell)
      .join(";"),
  );
  return `\uFEFF${[header.join(";"), ...lines].join("\r\n")}\r\n`;
}
