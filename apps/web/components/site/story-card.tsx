import Link from "next/link";
import type { FeedStory } from "@/lib/site/stories";
import { formatDateTime, formatTime, hostname } from "./format";

export function CategoryPills({ story }: { story: Pick<FeedStory, "storyTags"> }) {
  const categories = story.storyTags.filter(({ tag }) => tag.isCategory);
  if (categories.length === 0) return null;
  return (
    <ul className="flex flex-wrap gap-1.5">
      {categories.map(({ tag }) => (
        <li key={tag.id}>
          <Link
            href={`/kategori/${tag.slug}`}
            className="rounded-full bg-gray-100 px-2 py-0.5 text-xs text-gray-700 hover:bg-gray-200"
          >
            {tag.name}
          </Link>
        </li>
      ))}
    </ul>
  );
}

type SourceStory = Pick<FeedStory, "primaryUrl"> & {
  rawItems: { url: string; source: { name: string; type: string } }[];
};

/** Kartın ana linkinin kaynağının adı; elle eklenen haberde alan adı. */
export function primarySourceName(story: SourceStory): string {
  const host = hostname(story.primaryUrl);
  const item = story.rawItems.find((i) => i.url === story.primaryUrl) ?? story.rawItems[0];
  if (!item || item.source.type === "manual") return host;
  return item.source.name;
}

/** Belirgin "Kaynak: ..." satırı; haberin alındığı yere gider. */
export function SourceLine({ story, size = "sm" }: { story: SourceStory; size?: "sm" | "base" }) {
  const host = hostname(story.primaryUrl);
  const name = primarySourceName(story);
  return (
    <p
      className={`inline-flex flex-wrap items-baseline gap-x-1.5 rounded-md bg-blue-50 px-2.5 py-1 text-blue-900 ${size === "base" ? "text-base" : "text-sm"}`}
    >
      <span className="font-semibold">Kaynak:</span>
      <a
        href={story.primaryUrl}
        target="_blank"
        rel="noopener"
        className="font-medium text-blue-700 underline underline-offset-2 hover:no-underline"
      >
        {name}
        {name !== host && <span className="font-normal"> ({host})</span>} ↗
      </a>
    </p>
  );
}

/**
 * `showDate`: günlere ayrılmış akışta yalnız saat yeter; arama ve bülten
 * sayfalarında tarih de gösterilir.
 */
export function StoryCard({ story, showDate = false }: { story: FeedStory; showDate?: boolean }) {
  const summary = story.summaries[0];
  if (!summary) return null;
  return (
    <article className="space-y-2 py-5">
      <h3 className="text-lg font-bold leading-snug text-black">
        <Link href={`/haber/${story.slug}`} className="hover:text-blue-700">
          {summary.title}
        </Link>
      </h3>
      <p className="text-gray-800">
        <span className="font-medium">Ne oldu? </span>
        {summary.whatHappened}
      </p>
      <p className="text-gray-700">
        <span className="font-medium">Neden önemli? </span>
        {summary.whyItMatters}
      </p>
      <div className="flex flex-wrap items-center gap-3 text-xs text-gray-500">
        {story.publishedAt && (
          <time dateTime={story.publishedAt.toISOString()} className="tabular-nums">
            {showDate ? formatDateTime(story.publishedAt) : formatTime(story.publishedAt)}
          </time>
        )}
        <CategoryPills story={story} />
        {story.sourceCount > 1 && (
          <Link href={`/haber/${story.slug}`} className="hover:underline">
            {story.sourceCount} kaynak
          </Link>
        )}
      </div>
      <SourceLine story={story} />
    </article>
  );
}
