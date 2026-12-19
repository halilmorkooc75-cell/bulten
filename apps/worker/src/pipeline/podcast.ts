import { execFile } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { eq, lt } from "drizzle-orm";
import { schema, type Database } from "@bulten/database";
import { DAILY_STORY_COUNT, DIGEST_HOUR, istanbulTime, shiftDate, topStories } from "./send-digest";

const { podcastEpisodes } = schema;
const run = promisify(execFile);

/** Microsoft Edge'in ücretsiz Türkçe kadın sesi. */
export const PODCAST_VOICE = process.env.PODCAST_VOICE || "tr-TR-EmelNeural";
/** Edge sesi 48 kbit/sn mono MP3 verir: saniyede 6.000 bayt. */
const BYTES_PER_SECOND = 6_000;
/** Bu kadar günden eski bölümler silinir (ücretsiz veritabanı alanını korumak için). */
export const PODCAST_KEEP_DAYS = Number(process.env.PODCAST_KEEP_DAYS || 30);
const DAY_MS = 86_400_000;

const ORDINALS = ["Birinci", "İkinci", "Üçüncü", "Dördüncü", "Beşinci", "Altıncı", "Yedinci"];

export interface PodcastStory {
  title: string;
  whatHappened: string;
  whyItMatters: string;
  sourceName?: string;
}

/** Sesli okumada sorun çıkaran işaretleri temizler. */
export function speakable(text: string): string {
  return text
    .replace(/https?:\/\/\S+/g, "")
    .replace(/[*_#`>|]/g, "")
    .replace(/\s*\n+\s*/g, " ")
    .replace(/\s{2,}/g, " ")
    .trim();
}

function sentence(text: string): string {
  const clean = speakable(text);
  return /[.!?…]$/.test(clean) ? clean : `${clean}.`;
}

/** "19 Aralık 2026 Cumartesi" */
export function spokenDate(date: string): string {
  return new Date(`${date}T12:00:00Z`).toLocaleDateString("tr-TR", {
    timeZone: "UTC",
    day: "numeric",
    month: "long",
    year: "numeric",
    weekday: "long",
  });
}

/** Seslendirilecek metin: giriş, her haber için başlık + ne oldu + neden önemli, kapanış. */
export function buildPodcastScript(date: string, list: PodcastStory[]): string {
  const parts = [
    `Günaydın. Bülten'in ${spokenDate(date)} tarihli sesli bültenine hoş geldiniz.`,
    `Son yirmi dört saatte yapay zekâ dünyasında öne çıkan ${list.length} haberi sizin için özetledik.`,
  ];
  list.forEach((story, i) => {
    const intro = list.length === 1 ? "Haberimiz." : `${ORDINALS[i] ?? `${i + 1}.`} haber.`;
    parts.push(
      [
        intro,
        sentence(story.title),
        sentence(story.whatHappened),
        story.whyItMatters ? `Neden önemli? ${sentence(story.whyItMatters)}` : "",
        story.sourceName ? `Kaynak: ${speakable(story.sourceName)}.` : "",
      ]
        .filter(Boolean)
        .join(" "),
    );
  });
  parts.push(
    "Bugünlük bu kadar. Haberlerin ayrıntıları ve kaynakları Bülten'in internet sitesinde.",
    "Bu bülten yapay zekâ tarafından hazırlanıp seslendirilmiştir ve yatırım tavsiyesi değildir. İyi günler.",
  );
  return parts.join("\n\n");
}

export type Synthesizer = (text: string, voice: string) => Promise<Buffer>;

/**
 * Metni Microsoft Edge'in ücretsiz sesli okuma servisiyle MP3'e çevirir
 * (anahtar gerekmez). Python'daki `edge-tts` komutunu kullanır; GitHub
 * Actions'ta worker adımından önce kurulur.
 */
export const edgeTts: Synthesizer = async (text, voice) => {
  const dir = await mkdtemp(join(tmpdir(), "bulten-podcast-"));
  try {
    const input = join(dir, "metin.txt");
    const output = join(dir, "bulten.mp3");
    await writeFile(input, text, "utf8");
    await run(
      process.env.EDGE_TTS_BIN || "edge-tts",
      ["--voice", voice, "--file", input, "--write-media", output],
      { timeout: 10 * 60_000 },
    );
    const audio = await readFile(output);
    if (audio.length < 10_000) throw new Error(`ses dosyası çok küçük (${audio.length} bayt)`);
    return audio;
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
};

export interface PodcastReport {
  status: "not_due" | "exists" | "no_stories" | "created";
  date: string;
  stories?: number;
  seconds?: number;
  pruned?: number;
}

/**
 * Sabah 08:00'den (TR) sonraki ilk çalışmada günün sesli bültenini üretir:
 * günlük özet e-postasıyla aynı haberler (son 24 saatin en önemli 5 haberi).
 * Aynı gün için bir kez üretilir; seslendirme başarısız olursa sonraki
 * çalışmada yeniden denenir.
 */
export async function ensureDailyPodcast(
  db: Database,
  synthesize: Synthesizer,
  options: { siteUrl: string; now?: Date },
): Promise<PodcastReport> {
  const now = options.now ?? new Date();
  const { date, hour } = istanbulTime(now);
  if (hour < DIGEST_HOUR) return { status: "not_due", date };

  const existing = await db
    .select({ id: podcastEpisodes.id })
    .from(podcastEpisodes)
    .where(eq(podcastEpisodes.episodeDate, date))
    .limit(1);
  if (existing.length > 0) return { status: "exists", date };

  const list = await topStories(
    db,
    options.siteUrl,
    { from: new Date(now.getTime() - DAY_MS), to: now },
    DAILY_STORY_COUNT,
  );
  if (list.length === 0) return { status: "no_stories", date };

  const script = buildPodcastScript(
    date,
    list.map(({ card }) => ({
      title: card.title,
      whatHappened: card.whatHappened,
      whyItMatters: card.whyItMatters,
      sourceName: card.sourceName,
    })),
  );
  const audio = await synthesize(script, PODCAST_VOICE);
  const seconds = Math.max(1, Math.round(audio.length / BYTES_PER_SECOND));
  await db
    .insert(podcastEpisodes)
    .values({
      episodeDate: date,
      title: `Sesli bülten · ${spokenDate(date)}`,
      description: list.map((story, i) => `${i + 1}. ${story.title}`).join("\n"),
      script,
      storyIds: list.map((story) => story.id),
      voice: PODCAST_VOICE,
      audio,
      bytes: audio.length,
      durationSeconds: seconds,
    })
    .onConflictDoNothing();

  const pruned = await db
    .delete(podcastEpisodes)
    .where(lt(podcastEpisodes.episodeDate, shiftDate(date, -PODCAST_KEEP_DAYS)))
    .returning({ id: podcastEpisodes.id });
  return { status: "created", date, stories: list.length, seconds, pruned: pruned.length };
}
