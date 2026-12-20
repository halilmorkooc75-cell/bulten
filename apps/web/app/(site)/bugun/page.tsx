import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { formatDateTime } from "@/components/site/format";
import {
  AiInsight,
  CategoryPills,
  MarketMovingBadge,
  Parallel,
  SourceLine,
  titleColor,
} from "@/components/site/story-card";
import { SaveButton } from "@/components/site/save-button";
import { ShareButtons } from "@/components/site/share-buttons";
import { TodayDeck } from "@/components/site/today-deck";
import { getDb } from "@/lib/db";
import { formatDuration, latestPodcastEpisode } from "@/lib/site/podcast";
import type { FeedStory } from "@/lib/site/stories";
import { listTodayTop, readingMinutes } from "@/lib/site/today";

export const metadata: Metadata = {
  title: "5 dakikada bugün",
  description:
    "Yapay zekâ dünyasında günün en önemli 5 haberi tek ekranda, kaydırmalı kartlarla: ne oldu, neden önemli.",
  alternates: { canonical: "/bugun" },
};

const TIME_ZONE = "Europe/Istanbul";

function TodayCard({ story, rank }: { story: FeedStory; rank: number }) {
  const summary = story.summaries.find((row) => row.lang === "tr")!;
  const en = story.summaries.find((row) => row.lang === "en" && row.updatedAt >= summary.updatedAt);
  return (
    <article className="flex h-full flex-col gap-3 rounded-xl bg-gray-50 p-5 ring-1 ring-gray-200 sm:p-7">
      <div className="flex flex-wrap items-center gap-2">
        <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-blue-600 text-sm font-bold text-white">
          {rank}
        </span>
        {summary.marketMoving && <MarketMovingBadge />}
        <CategoryPills story={story} />
      </div>
      <h2 className={`text-xl font-bold leading-snug sm:text-2xl ${titleColor(summary)}`}>
        <Link href={`/haber/${story.slug}`} className="hover:underline">
          <Parallel tr={summary.title} en={en?.title} />
        </Link>
      </h2>
      <p className="text-gray-800">
        <span className="font-semibold">Ne oldu? </span>
        <Parallel tr={summary.whatHappened} en={en?.whatHappened} glossary />
      </p>
      <p className="text-gray-700">
        <span className="font-semibold">Neden önemli? </span>
        <Parallel tr={summary.whyItMatters} en={en?.whyItMatters} glossary />
      </p>
      <AiInsight summary={summary} en={en} />
      <div className="mt-auto space-y-3 pt-2">
        <div className="flex flex-wrap items-center gap-3 text-xs text-gray-500">
          {story.publishedAt && (
            <time dateTime={story.publishedAt.toISOString()} className="tabular-nums">
              {formatDateTime(story.publishedAt)}
            </time>
          )}
          <Link href={`/haber/${story.slug}`} className="font-semibold text-blue-700 underline">
            Haberin tamamı
          </Link>
        </div>
        <SourceLine story={story} />
        <div className="flex flex-wrap items-center gap-3">
          <SaveButton storyId={story.id} compact />
          <ShareButtons path={`/haber/${story.slug}`} title={summary.title} compact />
        </div>
      </div>
    </article>
  );
}

function DoneCard({ podcast }: { podcast: { date: string; durationSeconds: number } | null }) {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-4 rounded-xl bg-blue-50 p-8 text-center ring-1 ring-blue-100">
      <p className="text-4xl" aria-hidden="true">
        ✓
      </p>
      <h2 className="text-2xl font-bold text-blue-900">Günün özetini bitirdiniz</h2>
      <p className="max-w-md text-blue-900">
        Yapay zekâ dünyasında bugün bilmeniz gereken en önemli gelişmeler bunlardı. Daha fazlası
        için tüm haberlere göz atabilirsiniz.
      </p>
      <div className="flex flex-wrap justify-center gap-3">
        <Link
          href="/"
          className="rounded-md bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-500"
        >
          Tüm haberler
        </Link>
        {podcast && (
          <Link
            href={`/sesli-bulten#${podcast.date}`}
            className="rounded-md bg-white px-4 py-2 text-sm font-semibold text-blue-700 ring-1 ring-gray-200 hover:ring-blue-600"
          >
            🎧 Sesli bülten · {formatDuration(podcast.durationSeconds)}
          </Link>
        )}
      </div>
    </div>
  );
}

export default async function TodayPage() {
  await connection();
  const db = getDb();
  const [list, podcast] = await Promise.all([
    listTodayTop(db),
    latestPodcastEpisode(db).catch(() => null),
  ]);
  const minutes = readingMinutes(
    list.flatMap((story) => {
      const s = story.summaries.find((row) => row.lang === "tr");
      return s ? [s.title, s.whatHappened, s.whyItMatters] : [];
    }),
  );
  const today = new Date().toLocaleDateString("tr-TR", {
    timeZone: TIME_ZONE,
    day: "numeric",
    month: "long",
    weekday: "long",
  });

  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <p className="text-sm font-semibold text-blue-700">{today}</p>
        <h1 className="text-3xl font-bold tracking-tight text-black">5 dakikada bugün</h1>
        <p className="text-gray-600">
          Yapay zekâ dünyasında son 24 saatin en önemli {list.length || 5} haberi.
          {list.length > 0 && <> Okuması yaklaşık {minutes} dakika.</>} Kartları parmağınızla
          kaydırın ya da düğmeleri ve ok tuşlarını kullanın.
        </p>
      </header>
      {list.length === 0 ? (
        <p className="text-gray-600">
          Bugün için henüz yeterli haber yok.{" "}
          <Link href="/" className="underline">
            Son haberlere göz atın
          </Link>
          .
        </p>
      ) : (
        <TodayDeck
          storyCount={list.length}
          labels={[
            ...list.map((story) => story.summaries.find((row) => row.lang === "tr")?.title ?? ""),
            "Bitti",
          ]}
        >
          {list.map((story, i) => (
            <TodayCard key={story.id} story={story} rank={i + 1} />
          ))}
          <DoneCard podcast={podcast} />
        </TodayDeck>
      )}
    </div>
  );
}
