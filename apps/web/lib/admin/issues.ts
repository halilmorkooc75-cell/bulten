import { and, asc, desc, eq, max, notExists, sql } from "drizzle-orm";
import { schema, type Database, type Transaction } from "@bulten/database";

const { emailEvents, issueDeliveries, issueItems, issues, stories, storySummaries } = schema;

export type IssueStatus = (typeof schema.issueStatus.enumValues)[number];

export async function listIssues(db: Database) {
  return db.query.issues.findMany({
    orderBy: desc(issues.number),
    with: { items: { columns: { storyId: true } } },
  });
}

/** Bir sonraki sayı numarasıyla boş bir taslak açar. */
export async function createDraftIssue(db: Database): Promise<string> {
  return db.transaction(async (tx) => {
    // Aynı anda iki taslak açılırsa numara çakışmasın.
    await tx.execute(sql`lock table ${issues} in share row exclusive mode`);
    const [row] = await tx.select({ last: max(issues.number) }).from(issues);
    // Testlerin kullandığı negatif numaralar gerçek numaralandırmayı etkilemesin.
    const number = Math.max(row?.last ?? 0, 0) + 1;
    const [issue] = await tx
      .insert(issues)
      .values({ number, slug: `sayi-${number}`, title: `Bülten #${number}` })
      .returning({ id: issues.id });
    return issue!.id;
  });
}

export async function getIssue(db: Database, id: string) {
  return db.query.issues.findFirst({
    where: eq(issues.id, id),
    with: {
      items: {
        orderBy: asc(issueItems.position),
        with: {
          story: {
            with: {
              summaries: { where: eq(storySummaries.lang, "tr") },
              storyTags: { with: { tag: true } },
            },
          },
        },
      },
    },
  });
}

/** Onaylanmış ama henüz hiçbir bültene girmemiş hikâyeler, önem sırasıyla. */
export async function listCandidateStories(db: Database, limit = 40) {
  return db.query.stories.findMany({
    where: and(
      eq(stories.status, "approved"),
      notExists(
        db
          .select({ one: sql`1` })
          .from(issueItems)
          .where(eq(issueItems.storyId, stories.id)),
      ),
    ),
    orderBy: [desc(stories.importanceScore), desc(stories.publishedAt)],
    limit,
    with: { summaries: { where: eq(storySummaries.lang, "tr") } },
  });
}

function assertEditable(issue: { status: IssueStatus } | undefined) {
  if (!issue) throw new Error("Bülten bulunamadı");
  if (issue.status === "sending" || issue.status === "sent") {
    throw new Error("Gönderilmiş ya da gönderilmekte olan bülten değiştirilemez");
  }
}

export interface IssueDetailsInput {
  title: string;
  intro: string | null;
  scheduledFor: Date | null;
}

export async function updateIssueDetails(db: Database, id: string, input: IssueDetailsInput) {
  assertEditable(await db.query.issues.findFirst({ where: eq(issues.id, id) }));
  await db
    .update(issues)
    .set({ title: input.title, intro: input.intro, scheduledFor: input.scheduledFor })
    .where(eq(issues.id, id));
}

export async function addStoriesToIssue(db: Database, issueId: string, storyIds: string[]) {
  if (storyIds.length === 0) return;
  await db.transaction(async (tx) => {
    assertEditable(await tx.query.issues.findFirst({ where: eq(issues.id, issueId) }));
    const [row] = await tx
      .select({ last: max(issueItems.position) })
      .from(issueItems)
      .where(eq(issueItems.issueId, issueId));
    let position = row?.last ?? 0;
    await tx
      .insert(issueItems)
      .values(storyIds.map((storyId) => ({ issueId, storyId, position: ++position })))
      .onConflictDoNothing();
  });
}

export async function removeStoryFromIssue(db: Database, issueId: string, storyId: string) {
  await db.transaction(async (tx) => {
    assertEditable(await tx.query.issues.findFirst({ where: eq(issues.id, issueId) }));
    await tx
      .delete(issueItems)
      .where(and(eq(issueItems.issueId, issueId), eq(issueItems.storyId, storyId)));
    await compactPositions(tx, issueId);
  });
}

/** Hikâyeyi bir üst ya da alt sıradakiyle yer değiştirir. */
export async function moveStoryInIssue(
  db: Database,
  issueId: string,
  storyId: string,
  direction: "up" | "down",
) {
  await db.transaction(async (tx) => {
    assertEditable(await tx.query.issues.findFirst({ where: eq(issues.id, issueId) }));
    const items = await tx
      .select()
      .from(issueItems)
      .where(eq(issueItems.issueId, issueId))
      .orderBy(asc(issueItems.position));
    const index = items.findIndex((item) => item.storyId === storyId);
    const other = items[direction === "up" ? index - 1 : index + 1];
    const current = items[index];
    if (!current || !other) return;

    // (issue_id, position) tekil; yer değiştirirken geçici olarak negatif pozisyon kullan.
    const where = (id: string) => and(eq(issueItems.issueId, issueId), eq(issueItems.storyId, id));
    await tx.update(issueItems).set({ position: -1 }).where(where(current.storyId));
    await tx.update(issueItems).set({ position: current.position }).where(where(other.storyId));
    await tx.update(issueItems).set({ position: other.position }).where(where(current.storyId));
  });
}

/** Sıradaki boşlukları kapatır: 1, 2, 3... */
async function compactPositions(tx: Transaction, issueId: string) {
  const items = await tx
    .select({ storyId: issueItems.storyId })
    .from(issueItems)
    .where(eq(issueItems.issueId, issueId))
    .orderBy(asc(issueItems.position));
  // (issue_id, position) tekil olduğu için önce negatif değerlere, sonra yerlerine taşı.
  for (const [i, item] of items.entries()) {
    await tx
      .update(issueItems)
      .set({ position: -(i + 1) })
      .where(and(eq(issueItems.issueId, issueId), eq(issueItems.storyId, item.storyId)));
  }
  await tx
    .update(issueItems)
    .set({ position: sql`-${issueItems.position}` })
    .where(eq(issueItems.issueId, issueId));
}

/** Taslağı zamanlar; worker zamanı gelince gönderir. Geçmiş bir zaman "hemen" demektir. */
export async function scheduleIssue(db: Database, id: string, when: Date) {
  await db.transaction(async (tx) => {
    const issue = await tx.query.issues.findFirst({
      where: eq(issues.id, id),
      with: { items: { with: { story: { with: { summaries: true } } } } },
    });
    if (!issue) throw new Error("Bülten bulunamadı");
    if (issue.status !== "draft") throw new Error("Yalnızca taslak bülten zamanlanabilir");
    if (!issue.items.some((item) => item.story.summaries.length > 0)) {
      throw new Error("Bültene en az bir haber ekleyin");
    }
    await tx
      .update(issues)
      .set({ status: "scheduled", scheduledFor: when })
      .where(and(eq(issues.id, id), eq(issues.status, "draft")));
  });
}

/** Zamanlanmış ama henüz gönderime başlanmamış bülteni taslağa geri alır. */
export async function unscheduleIssue(db: Database, id: string): Promise<boolean> {
  const rows = await db
    .update(issues)
    .set({ status: "draft" })
    .where(and(eq(issues.id, id), eq(issues.status, "scheduled")))
    .returning({ id: issues.id });
  return rows.length > 0;
}

export interface IssueStats {
  recipients: number;
  pending: number;
  sent: number;
  failed: number;
  /** Olay türüne göre benzersiz abone sayısı. */
  delivered: number;
  opened: number;
  clicked: number;
  bounced: number;
  complained: number;
}

export async function getIssueStats(db: Database, id: string): Promise<IssueStats> {
  const deliveries = await db
    .select({ status: issueDeliveries.status, count: sql<number>`count(*)::int` })
    .from(issueDeliveries)
    .where(eq(issueDeliveries.issueId, id))
    .groupBy(issueDeliveries.status);
  const events = await db
    .select({
      type: emailEvents.type,
      count: sql<number>`count(distinct ${emailEvents.subscriberId})::int`,
    })
    .from(emailEvents)
    .where(eq(emailEvents.issueId, id))
    .groupBy(emailEvents.type);

  const by = <T extends string>(rows: { status?: T; type?: T; count: number }[], key: T) =>
    rows.find((row) => (row.status ?? row.type) === key)?.count ?? 0;
  const pending = by(deliveries, "pending");
  const sent = by(deliveries, "sent");
  const failed = by(deliveries, "failed");
  return {
    recipients: pending + sent + failed,
    pending,
    sent,
    failed,
    delivered: by(events, "delivered"),
    opened: by(events, "opened"),
    clicked: by(events, "clicked"),
    bounced: by(events, "bounced"),
    complained: by(events, "complained"),
  };
}
