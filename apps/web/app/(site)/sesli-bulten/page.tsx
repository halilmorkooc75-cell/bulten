import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { CopyLink } from "@/components/site/copy-link";
import { getDb } from "@/lib/db";
import {
  formatDuration,
  listPodcastEpisodes,
  podcastAudioPath,
  type PodcastEpisode,
} from "@/lib/site/podcast";
import { siteUrl } from "@/lib/site/request";

export const metadata: Metadata = {
  title: "Sesli bülten",
  description:
    "Yapay zekâ dünyasında son 24 saatin en önemli haberleri, her sabah birkaç dakikalık Türkçe sesli özet olarak.",
  alternates: {
    canonical: "/sesli-bulten",
    types: { "application/rss+xml": [{ url: "/sesli-bulten/rss.xml", title: "Sesli bülten" }] },
  },
};

function Episode({ episode, latest }: { episode: PodcastEpisode; latest?: boolean }) {
  return (
    <article
      id={episode.date}
      className={`scroll-mt-6 space-y-3 ${latest ? "rounded-xl bg-gray-50 p-6 ring-1 ring-gray-200" : "py-6"}`}
    >
      <header>
        {latest && <p className="text-sm font-semibold text-blue-700">En yeni bölüm</p>}
        <h2 className={`${latest ? "text-xl" : "text-lg"} font-bold text-black`}>
          {episode.title}
        </h2>
        <p className="text-sm text-gray-500">
          {formatDuration(episode.durationSeconds)} · {episode.stories.length} haber
        </p>
      </header>
      <audio
        controls
        preload={latest ? "metadata" : "none"}
        src={podcastAudioPath(episode.date)}
        className="w-full"
      >
        <a href={podcastAudioPath(episode.date)}>MP3 dosyasını indirin</a>
      </audio>
      <ol className="list-decimal space-y-1 pl-5 text-gray-700">
        {episode.stories.map((story, i) => (
          <li key={i}>
            {story.slug ? (
              <Link href={`/haber/${story.slug}`} className="hover:text-blue-700 hover:underline">
                {story.title}
              </Link>
            ) : (
              story.title
            )}
          </li>
        ))}
      </ol>
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
        <a
          href={podcastAudioPath(episode.date)}
          download={`bulten-${episode.date}.mp3`}
          className="text-gray-600 underline"
        >
          MP3 indir
        </a>
        <details className="w-full text-gray-600">
          <summary className="cursor-pointer underline">Metnini oku</summary>
          <div className="mt-2 space-y-2 text-gray-700">
            {episode.script.split(/\n{2,}/).map((paragraph, i) => (
              <p key={i}>{paragraph}</p>
            ))}
          </div>
        </details>
      </div>
    </article>
  );
}

export default async function PodcastPage() {
  await connection();
  const episodes = await listPodcastEpisodes(getDb());
  const [latest, ...older] = episodes;
  return (
    <div className="max-w-3xl space-y-8">
      <header className="space-y-2">
        <h1 className="text-2xl font-bold text-black">🎧 Sesli bülten</h1>
        <p className="text-gray-600">
          Her sabah 08:00&apos;den sonra, son 24 saatin en önemli yapay zekâ haberleri birkaç
          dakikalık Türkçe sesli özet olarak burada. Yolda, sporda ya da kahve hazırlarken dinleyin.
        </p>
      </header>

      {latest ? (
        <Episode episode={latest} latest />
      ) : (
        <p className="text-gray-600">İlk bölüm yarın sabah 08:00&apos;den sonra burada olacak.</p>
      )}

      <section className="space-y-2">
        <h2 className="text-lg font-semibold text-black">Podcast uygulamanızda dinleyin</h2>
        <p className="text-gray-600">
          Apple Podcasts, Pocket Casts, Overcast, Podcast Addict gibi uygulamalarda &quot;adresle
          podcast ekle&quot; (RSS) seçeneğine bu adresi yapıştırın; yeni bölüm her sabah
          kendiliğinden gelir.
        </p>
        <CopyLink url={siteUrl("/sesli-bulten/rss.xml")} />
      </section>

      {older.length > 0 && (
        <section>
          <h2 className="text-lg font-semibold text-black">Önceki bölümler</h2>
          <div className="divide-y divide-gray-200">
            {older.map((episode) => (
              <Episode key={episode.date} episode={episode} />
            ))}
          </div>
        </section>
      )}

      <p className="text-xs text-gray-500">
        Bölümler yapay zekâ tarafından hazırlanır ve yapay zekâ sesiyle (Microsoft Edge Türkçe sesi)
        okunur; telaffuz hataları olabilir. Hiçbiri yatırım tavsiyesi değildir. Bölümler 30 gün
        saklanır.
      </p>
    </div>
  );
}
