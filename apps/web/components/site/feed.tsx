import Link from "next/link";
import type { FeedStory } from "@/lib/site/stories";
import { dayKey, formatDay } from "./format";
import { StoryCard } from "./story-card";

/** Haberleri Türkiye saatine göre günlere ayırarak listeler. */
export function Feed({ stories }: { stories: FeedStory[] }) {
  const days = new Map<string, FeedStory[]>();
  for (const story of stories) {
    const key = dayKey(story.publishedAt!);
    days.set(key, [...(days.get(key) ?? []), story]);
  }
  return (
    <div className="space-y-10">
      {[...days.values()].map((group) => (
        <section key={dayKey(group[0]!.publishedAt!)}>
          <h2 className="border-b border-gray-200 pb-2 text-sm font-semibold uppercase tracking-wide text-gray-500">
            {formatDay(group[0]!.publishedAt!)}
          </h2>
          <div className="divide-y divide-gray-100">
            {group.map((story) => (
              <StoryCard key={story.id} story={story} />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

export function Pagination({
  basePath,
  page,
  hasMore,
}: {
  basePath: string;
  page: number;
  hasMore: boolean;
}) {
  if (page === 1 && !hasMore) return null;
  const href = (p: number) => (p === 1 ? basePath : `${basePath}?sayfa=${p}`);
  return (
    <nav className="mt-10 flex justify-between text-sm" aria-label="Sayfalar">
      {page > 1 ? (
        <Link href={href(page - 1)} className="hover:underline">
          ← Daha yeni
        </Link>
      ) : (
        <span />
      )}
      {hasMore && (
        <Link href={href(page + 1)} className="hover:underline">
          Daha eski →
        </Link>
      )}
    </nav>
  );
}

export function CategoryNav({
  categories,
  active,
}: {
  categories: { slug: string; name: string }[];
  active?: string;
}) {
  const pill = (isActive: boolean) =>
    `rounded-full border px-3 py-1 text-sm ${
      isActive ? "border-gray-900 bg-gray-900 text-white" : "border-gray-200 hover:bg-gray-50"
    }`;
  return (
    <nav aria-label="Kategoriler">
      <ul className="flex flex-wrap gap-2">
        <li>
          <Link href="/" className={pill(!active)}>
            Tümü
          </Link>
        </li>
        {categories.map((tag) => (
          <li key={tag.slug}>
            <Link href={`/kategori/${tag.slug}`} className={pill(active === tag.slug)}>
              {tag.name}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

export function pageFromParam(value: string | undefined): number {
  const page = Number(value);
  return Number.isInteger(page) && page > 1 && page < 1000 ? page : 1;
}
