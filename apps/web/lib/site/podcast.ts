import "server-only";
import { desc, eq, inArray, and } from "drizzle-orm";
import { schema, type Database } from "@bulten/database";

const { podcastEpisodes, stories, storySummaries } = schema;

export interface PodcastEpisodeStory {
  title: string;
  slug: string | null;
}

export interface PodcastEpisode {
  date: string;
  title: string;
  description: string;
  script: string;
  bytes: number;
  durationSeconds: number;
  publishedAt: Date;
  stories: PodcastEpisodeStory[];
}

/** Sesli bülten dosyasının adresi (ör. /sesli-bulten/ses/2026-12-19.mp3). */
export const podcastAudioPath = (date: string) => `/sesli-bulten/ses/${date}.mp3`;

/** "4 dk 32 sn" */
export function formatDuration(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  return minutes > 0 ? `${minutes} dk${rest ? ` ${rest} sn` : ""}` : `${rest} sn`;
}

/** Son bölümler (ses dosyası olmadan), yeniden eskiye. */
export async function listPodcastEpisodes(db: Database, limit = 30): Promise<PodcastEpisode[]> {
  const rows = await db
    .select({
      date: podcastEpisodes.episodeDate,
      title: podcastEpisodes.title,
      description: podcastEpisodes.description,
      script: podcastEpisodes.script,
      storyIds: podcastEpisodes.storyIds,
      bytes: podcastEpisodes.bytes,
      durationSeconds: podcastEpisodes.durationSeconds,
      publishedAt: podcastEpisodes.publishedAt,
    })
    .from(podcastEpisodes)
    .orderBy(desc(podcastEpisodes.episodeDate))
    .limit(limit);

  const ids = [...new Set(rows.flatMap((row) => row.storyIds))];
  const linked = ids.length
    ? await db
        .select({ id: stories.id, slug: stories.slug, title: storySummaries.title })
        .from(stories)
        .innerJoin(
          storySummaries,
          and(eq(storySummaries.storyId, stories.id), eq(storySummaries.lang, "tr")),
        )
        .where(inArray(stories.id, ids))
    : [];
  const byId = new Map(linked.map((story) => [story.id, story]));

  return rows.map(({ storyIds, ...row }) => {
    // Haber sonradan kaldırıldıysa başlık bölümün açıklamasından okunur.
    const fallbackTitles = row.description.split("\n").map((line) => line.replace(/^\d+\.\s*/, ""));
    return {
      ...row,
      stories: storyIds.map((id, i) => {
        const story = byId.get(id);
        return { title: story?.title ?? fallbackTitles[i] ?? "", slug: story?.slug ?? null };
      }),
    };
  });
}

/** En yeni bölüm (ana sayfadaki bağlantı için). */
export async function latestPodcastEpisode(
  db: Database,
): Promise<{ date: string; durationSeconds: number } | null> {
  const [row] = await db
    .select({ date: podcastEpisodes.episodeDate, durationSeconds: podcastEpisodes.durationSeconds })
    .from(podcastEpisodes)
    .orderBy(desc(podcastEpisodes.episodeDate))
    .limit(1);
  return row ?? null;
}

/** Bir günün ses dosyası. */
export async function getPodcastAudio(
  db: Database,
  date: string,
): Promise<{ audio: Buffer; mimeType: string } | null> {
  const [row] = await db
    .select({ audio: podcastEpisodes.audio, mimeType: podcastEpisodes.mimeType })
    .from(podcastEpisodes)
    .where(eq(podcastEpisodes.episodeDate, date))
    .limit(1);
  return row ?? null;
}
