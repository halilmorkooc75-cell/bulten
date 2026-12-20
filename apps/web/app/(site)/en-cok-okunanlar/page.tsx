import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { StoryCard } from "@/components/site/story-card";
import { getDb } from "@/lib/db";
import {
  MOST_READ_PERIODS,
  formatReads,
  mostReadStories,
  periodFromParam,
} from "@/lib/site/most-read";

export const metadata: Metadata = {
  title: "Haftanın en çok okunanları",
  description: "BÜLTEN'de son 7 günde en çok okunan yapay zekâ haberleri.",
};

const LIMIT = 10;

/** Görüntülenme sayaçlarına göre en çok okunan haberler (varsayılan: son 7 gün). */
export default async function MostReadPage({
  searchParams,
}: {
  searchParams: Promise<{ donem?: string }>;
}) {
  await connection();
  const period = periodFromParam((await searchParams).donem);
  const { days } = MOST_READ_PERIODS[period];
  const list = await mostReadStories(getDb(), { days, limit: LIMIT });

  return (
    <div className="space-y-6">
      <header className="space-y-3">
        <h1 className="text-2xl font-semibold">
          {period === "hafta" ? "Haftanın en çok okunanları" : "En çok okunanlar"}
        </h1>
        <p className="text-gray-700">
          Okurlarımızın en çok açtığı {LIMIT} haber. Sıra, sitedeki günlük okunma sayılarından
          hesaplanır; kimin neyi okuduğu tutulmaz.
        </p>
        <nav aria-label="Dönem" className="flex flex-wrap gap-2 text-sm">
          {Object.entries(MOST_READ_PERIODS).map(([key, { label }]) => (
            <Link
              key={key}
              href={key === "hafta" ? "/en-cok-okunanlar" : `/en-cok-okunanlar?donem=${key}`}
              aria-current={key === period ? "page" : undefined}
              className={
                key === period
                  ? "rounded-full bg-blue-600 px-3 py-1 font-semibold text-white"
                  : "rounded-full px-3 py-1 text-gray-700 ring-1 ring-gray-300 hover:bg-gray-50"
              }
            >
              {label}
            </Link>
          ))}
        </nav>
      </header>

      {list.length === 0 ? (
        <p className="text-gray-600">
          Bu dönem için henüz yeterli okunma yok. Biraz sonra tekrar bakın.
        </p>
      ) : (
        <ol className="divide-y divide-gray-100">
          {list.map(({ story, views }, index) => (
            <li key={story.id} className="flex gap-4 pt-4">
              <div className="w-10 shrink-0 pt-4 text-center">
                <span className="block text-3xl font-bold leading-none text-blue-600">
                  {index + 1}
                </span>
                <span className="mt-1 block text-[11px] leading-tight text-gray-500">
                  {formatReads(views)}
                </span>
              </div>
              <div className="min-w-0 flex-1">
                <StoryCard story={story} />
              </div>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
