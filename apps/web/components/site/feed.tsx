import Link from "next/link";
import { COMPANIES } from "@bulten/config/companies";
import { COMPANY_LOGOS } from "./company-card";
import type { FeedStory } from "@/lib/site/stories";
import { Dropdown } from "./dropdown";
import { dayKey, formatDay } from "./format";
import { CompactStoryCard, StoryCard } from "./story-card";

/**
 * Haberleri Türkiye saatine göre günlere ayırarak listeler. `compact` ana
 * sayfadaki kısa kartları gösterir.
 */
export function Feed({ stories, compact = false }: { stories: FeedStory[]; compact?: boolean }) {
  const Card = compact ? CompactStoryCard : StoryCard;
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
              <Card key={story.id} story={story} />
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

function CompanyLabel({ company }: { company: (typeof COMPANIES)[number] }) {
  return (
    <>
      {/* Koyu temada da okunsun diye logo beyaz bir kutuda; ad yanında yazdığı için alt boş. */}
      {COMPANY_LOGOS.has(company.slug) && (
        <span className="inline-flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded bg-[#fff] p-0.5">
          <img
            src={`/sirket-logolari/${company.slug}.svg`}
            alt=""
            className="max-h-full max-w-full object-contain"
          />
        </span>
      )}
      <span className="truncate">{shortCompanyName(company.name)}</span>
    </>
  );
}

/** Ana sayfadaki "Şirket seç" kutusu: haberleri tek şirkete süzer. */
export function CompanyPicker({ active }: { active?: string }) {
  const selected = COMPANIES.find((company) => company.slug === active);
  return (
    <nav aria-label="Şirketler" className="relative flex flex-wrap items-center gap-3 text-sm">
      <Dropdown
        // Seçim değişince kutu yeni adla kapalı olarak baştan kurulsun.
        key={active ?? "hepsi"}
        label={
          selected ? (
            <span translate="no" className="inline-flex items-center gap-1.5 font-semibold">
              <CompanyLabel company={selected} />
            </span>
          ) : (
            <span>Şirket seç</span>
          )
        }
        summaryClassName="min-w-44 justify-between gap-2 rounded-md border border-gray-300 bg-white px-3 py-1.5 hover:bg-gray-50"
        panelClassName="left-0 max-h-80 w-full overflow-y-auto p-1 sm:max-h-none sm:w-[30rem]"
      >
        <ul className="grid grid-cols-2 sm:grid-cols-3">
          {COMPANIES.map((company) => (
            <li key={company.slug} className="min-w-0">
              <Link
                translate="no"
                href={`/?sirket=${company.slug}`}
                className={`flex items-center gap-1.5 rounded px-2 py-2 hover:bg-gray-50 ${
                  company.slug === active ? "bg-gray-100 font-semibold" : ""
                }`}
                aria-current={company.slug === active ? "page" : undefined}
              >
                <CompanyLabel company={company} />
              </Link>
            </li>
          ))}
        </ul>
      </Dropdown>
      {selected && (
        <Link href="/" className="text-gray-600 underline underline-offset-2 hover:no-underline">
          Seçimi kaldır
        </Link>
      )}
    </nav>
  );
}

export function pageFromParam(value: string | undefined): number {
  const page = Number(value);
  return Number.isInteger(page) && page > 1 && page < 1000 ? page : 1;
}
