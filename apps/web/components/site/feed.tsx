import Link from "next/link";
import { COMPANIES } from "@bulten/config/companies";
import { COMPANY_LOGOS } from "./company-card";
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
  query = {},
}: {
  basePath: string;
  page: number;
  hasMore: boolean;
  /** Sayfa değişirken korunacak süzgeçler (ör. şirket). */
  query?: Record<string, string>;
}) {
  if (page === 1 && !hasMore) return null;
  const href = (p: number) => {
    const params = new URLSearchParams(query);
    if (p > 1) params.set("sayfa", String(p));
    const qs = params.toString();
    return qs ? `${basePath}?${qs}` : basePath;
  };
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

const pill = (isActive: boolean) =>
  `rounded-full border px-3 py-1 text-sm ${
    isActive ? "border-gray-900 bg-gray-900 text-white" : "border-gray-200 hover:bg-gray-50"
  }`;

export function CategoryNav({
  categories,
  active,
  companyActive = false,
}: {
  categories: { slug: string; name: string }[];
  active?: string;
  /** Ana sayfada şirket seçiliyse "Tümü" vurgulanmaz. */
  companyActive?: boolean;
}) {
  return (
    <nav aria-label="Kategoriler">
      <ul className="flex flex-wrap gap-2">
        <li>
          <Link href="/" className={pill(!active && !companyActive)}>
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

/** "Alphabet (Google)" gibi adlarda düğmede tanınan kısa adı gösterir. */
function shortCompanyName(name: string): string {
  return /\(([^)]+)\)/.exec(name)?.[1] ?? name;
}

/** Ana sayfada kategorilerin altında, aynı boyda şirket düğmeleri. */
export function CompanyNav({ active }: { active?: string }) {
  return (
    <nav aria-label="Şirketler">
      <ul className="flex flex-wrap gap-2">
        {COMPANIES.map((company) => {
          const isActive = active === company.slug;
          return (
            <li key={company.slug}>
              <Link
                translate="no"
                href={isActive ? "/" : `/?sirket=${company.slug}`}
                className={`${pill(isActive)} inline-flex items-center gap-1.5`}
                aria-current={isActive ? "page" : undefined}
              >
                {COMPANY_LOGOS.has(company.slug) && (
                  // Koyu temada da okunsun diye logo küçük beyaz bir kutuda; ad yanında yazdığı için alt boş.
                  <span className="inline-flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded bg-[#fff] p-0.5">
                    <img
                      src={`/sirket-logolari/${company.slug}.svg`}
                      alt=""
                      className="max-h-full max-w-full object-contain"
                    />
                  </span>
                )}
                {shortCompanyName(company.name)}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

export function pageFromParam(value: string | undefined): number {
  const page = Number(value);
  return Number.isInteger(page) && page > 1 && page < 1000 ? page : 1;
}
