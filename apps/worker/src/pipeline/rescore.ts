import { eq, sql } from "drizzle-orm";
import { schema, type Database } from "@bulten/database";
import { computeImportance } from "./score";

const { rawItems, sources, stories } = schema;

/** Bir hikâyenin önem puanını güncel sinyallerle yeniden hesaplar ve kaydeder. */
export async function rescoreStory(
  db: Database,
  storyId: string,
  now = new Date(),
): Promise<number> {
  const story = await db.query.stories.findFirst({ where: eq(stories.id, storyId) });
  if (!story) throw new Error(`Hikâye bulunamadı: ${storyId}`);

  const [signals] = await db
    .select({
      hnPoints: sql<number | null>`max((${rawItems.metrics}->>'hnPoints')::int)`.mapWith(Number),
      githubStarsInPeriod: sql<
        number | null
      >`max((${rawItems.metrics}->>'githubStarsInPeriod')::int)`.mapWith(Number),
    })
    .from(rawItems)
    .where(eq(rawItems.storyId, storyId));

  const trust = await db
    .selectDistinct({ trustScore: sources.trustScore })
    .from(rawItems)
    .innerJoin(sources, eq(rawItems.sourceId, sources.id))
    .where(eq(rawItems.storyId, storyId));

  const score = computeImportance({
    trustScores: trust.map((t) => t.trustScore),
    sourceCount: story.sourceCount,
    hnPoints: signals?.hnPoints ?? undefined,
    githubStarsInPeriod: signals?.githubStarsInPeriod ?? undefined,
    llmImportance: story.llmImportance ?? undefined,
    ageHours: (now.getTime() - story.firstSeenAt.getTime()) / 3_600_000,
  });

  await db.update(stories).set({ importanceScore: score }).where(eq(stories.id, storyId));
  return score;
}
