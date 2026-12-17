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
        <a href={story.primaryUrl} target="_blank" rel="noopener" className="hover:underline">
          {hostname(story.primaryUrl)} ↗
        </a>
        {story.sourceCount > 1 && <span>{story.sourceCount} kaynak</span>}
      </div>
    </article>
  );
}
