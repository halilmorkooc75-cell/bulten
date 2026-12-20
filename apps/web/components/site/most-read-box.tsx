import Link from "next/link";
import type { MostReadStory } from "@/lib/site/most-read";
import { formatReads } from "@/lib/site/most-read";

/** Ana sayfadaki küçük "Haftanın en çok okunanları" kutusu. */
export function MostReadBox({ items }: { items: MostReadStory[] }) {
  if (items.length === 0) return null;
  return (
    <section className="rounded-xl bg-gray-50 p-5 ring-1 ring-gray-200">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-gray-500">
          Haftanın en çok okunanları
        </h2>
        <Link
          href="/en-cok-okunanlar"
          className="text-sm font-semibold text-blue-700 hover:underline"
        >
          Tümünü gör
        </Link>
      </div>
      <ol className="mt-3 space-y-2">
        {items.map(({ story, views }, index) => {
          const summary = story.summaries.find((s) => s.lang === "tr") ?? story.summaries[0];
          if (!summary) return null;
          return (
            <li key={story.id} className="flex items-baseline gap-3">
              <span className="w-5 shrink-0 text-right text-lg font-bold text-blue-600">
                {index + 1}
              </span>
              <Link href={`/haber/${story.slug}`} className="min-w-0 flex-1 hover:underline">
                {summary.title}
              </Link>
              <span className="shrink-0 text-xs text-gray-500">{formatReads(views)}</span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
