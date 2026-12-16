import { and, asc, desc, eq, max, notExists, sql } from "drizzle-orm";
import { schema, type Database, type Transaction } from "@bulten/database";

const { issueItems, issues, stories, storySummaries } = schema;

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
