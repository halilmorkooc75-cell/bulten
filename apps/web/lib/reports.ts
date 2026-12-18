import { createHash } from "node:crypto";
import { and, count, desc, eq, gte, inArray, or, sql, type SQL } from "drizzle-orm";
import { schema, type Database } from "@bulten/database";

import { REPORT_NOTE_MAX, type ReportReason } from "./report-reasons";

export {
  isReportReason,
  REPORT_NOTE_MAX,
  REPORT_REASONS,
  type ReportReason,
} from "./report-reasons";

const { stories, storyReports, storySummaries } = schema;

/** Aynı kişiden (IP ya da üye) bir saatte en çok bu kadar şikayet kabul edilir. */
export const REPORTS_PER_HOUR = 10;

/** IP adresi açık saklanmaz; yalnız tekrar/seri şikayeti ayırt etmeye yarayan özeti. */
export function hashIp(ip: string | null): string | null {
  return ip ? createHash("sha256").update(`bulten-sikayet:${ip}`).digest("hex") : null;
}

export interface NewReport {
  storyId: string;
  reason: ReportReason;
  note?: string | null;
  subscriberId?: string | null;
  ipHash?: string | null;
}

export type ReportResult = "ok" | "duplicate" | "limit" | "not_found";

/**
 * Şikayeti kaydeder. Aynı kişi aynı haberi bir kez açık şikayet edebilir;
 * ikincisi sessizce "alındı" sayılır. Saatlik sınır seri gönderimi keser.
 */
export async function createStoryReport(
  db: Database,
  input: NewReport,
  now = new Date(),
): Promise<ReportResult> {
  const story = await db.query.stories.findFirst({
    where: eq(stories.id, input.storyId),
    columns: { id: true, status: true, publishedAt: true },
  });
  const visible =
    story?.publishedAt && (story.status === "approved" || story.status === "published");
  if (!visible) return "not_found";

  const who: SQL[] = [];
  if (input.subscriberId) who.push(eq(storyReports.subscriberId, input.subscriberId));
  if (input.ipHash) who.push(eq(storyReports.ipHash, input.ipHash));
  if (who.length > 0) {
    const sameReporter = or(...who)!;
    const duplicate = await db.query.storyReports.findFirst({
      where: and(
        sameReporter,
        eq(storyReports.storyId, input.storyId),
        eq(storyReports.status, "open"),
      ),
      columns: { id: true },
    });
    if (duplicate) return "duplicate";

    const hourAgo = new Date(now.getTime() - 60 * 60 * 1000);
    const [recent] = await db
      .select({ n: count() })
      .from(storyReports)
      .where(and(sameReporter, gte(storyReports.createdAt, hourAgo)));
    if ((recent?.n ?? 0) >= REPORTS_PER_HOUR) return "limit";
  }

  const note = input.note?.trim().slice(0, REPORT_NOTE_MAX) || null;
  await db.insert(storyReports).values({
    storyId: input.storyId,
    reason: input.reason,
    note,
    subscriberId: input.subscriberId ?? null,
    ipHash: input.ipHash ?? null,
    createdAt: now,
  });
  return "ok";
}

export interface ReportNotice {
  storyTitle: string;
  storySlug: string;
  reason: ReportReason;
  note: string | null;
  recipients: string[];
}

/**
 * Yöneticilere gidecek e-postanın bilgileri. Gelen kutusu dolmasın diye yalnız
 * bir haberin İLK bekleyen şikayetinde döner; sonrakiler yalnız panelde görünür.
 */
export async function reportNoticeFor(
  db: Database,
  storyId: string,
  reason: ReportReason,
  note: string | null,
): Promise<ReportNotice | null> {
  const [open] = await db
    .select({ n: count() })
    .from(storyReports)
    .where(and(eq(storyReports.storyId, storyId), eq(storyReports.status, "open")));
  if ((open?.n ?? 0) !== 1) return null;

  const [story, admins] = await Promise.all([
    db.query.stories.findFirst({
      where: eq(stories.id, storyId),
      columns: { slug: true },
      with: { summaries: { where: eq(storySummaries.lang, "tr"), columns: { title: true } } },
    }),
    db.query.adminUsers.findMany({ columns: { email: true } }),
  ]);
  if (!story) return null;
  return {
    storyTitle: story.summaries[0]?.title ?? story.slug,
    storySlug: story.slug,
    reason,
    note: note?.trim() || null,
    recipients: admins.map((a) => a.email),
  };
}

/** Admin menüsündeki rozet: bekleyen şikayet sayısı. */
export async function openReportCount(db: Database): Promise<number> {
  const [row] = await db
    .select({ n: count() })
    .from(storyReports)
    .where(eq(storyReports.status, "open"));
  return row?.n ?? 0;
}

export interface ReportedStory {
  storyId: string;
  slug: string;
  title: string;
  storyStatus: string;
  reportCount: number;
  lastReportAt: Date;
  reports: {
    id: string;
    reason: string;
    note: string | null;
    byMember: boolean;
    status: string;
    createdAt: Date;
  }[];
}

/**
 * Şikayet edilen haberler, haber başına gruplanmış: en çok şikayet alan üstte.
 * open: bekleyenler; closed: son kapatılanlar.
 */
export async function listReportedStories(
  db: Database,
  view: "open" | "closed",
  limit = 50,
): Promise<ReportedStory[]> {
  const statusFilter =
    view === "open"
      ? eq(storyReports.status, "open")
      : inArray(storyReports.status, ["removed", "dismissed"]);

  const groups = await db
    .select({
      storyId: storyReports.storyId,
      reportCount: count(),
      lastReportAt: sql<Date>`max(${storyReports.createdAt})`.mapWith(
        (v: string | Date) => new Date(v),
      ),
    })
    .from(storyReports)
    .where(statusFilter)
    .groupBy(storyReports.storyId)
    .orderBy(
      ...(view === "open"
        ? [desc(count()), desc(sql`max(${storyReports.createdAt})`)]
        : [desc(sql`max(${storyReports.createdAt})`)]),
    )
    .limit(limit);
  if (groups.length === 0) return [];

  const ids = groups.map((g) => g.storyId);
  const [storyRows, reportRows] = await Promise.all([
    db.query.stories.findMany({
      where: inArray(stories.id, ids),
      columns: { id: true, slug: true, status: true },
      with: { summaries: { where: eq(storySummaries.lang, "tr"), columns: { title: true } } },
    }),
    db.query.storyReports.findMany({
      where: and(inArray(storyReports.storyId, ids), statusFilter),
      orderBy: desc(storyReports.createdAt),
    }),
  ]);
  const byId = new Map(storyRows.map((s) => [s.id, s]));

  return groups.map((group) => {
    const story = byId.get(group.storyId);
    return {
      storyId: group.storyId,
      slug: story?.slug ?? "",
      title: story?.summaries[0]?.title ?? story?.slug ?? "(başlıksız haber)",
      storyStatus: story?.status ?? "rejected",
      reportCount: group.reportCount,
      lastReportAt: group.lastReportAt,
      reports: reportRows
        .filter((r) => r.storyId === group.storyId)
        .map((r) => ({
          id: r.id,
          reason: r.reason,
          note: r.note,
          byMember: r.subscriberId !== null,
          status: r.status,
          createdAt: r.createdAt,
        })),
    };
  });
}

/**
 * Editörün kararı. "removed": haber yayından kalkar (Reddedildi durumuna geçer,
 * gelen kutusundan geri alınabilir); "dismissed": haber yerinde kalır.
 * Her iki durumda o haberin bekleyen şikayetleri kapanır.
 */
export async function resolveStoryReports(
  db: Database,
  storyId: string,
  decision: "removed" | "dismissed",
  now = new Date(),
): Promise<void> {
  await db.transaction(async (tx) => {
    if (decision === "removed") {
      await tx
        .update(stories)
        .set({ status: "rejected", publishedAt: null })
        .where(eq(stories.id, storyId));
    }
    await tx
      .update(storyReports)
      .set({ status: decision, resolvedAt: now })
      .where(and(eq(storyReports.storyId, storyId), eq(storyReports.status, "open")));
  });
}
