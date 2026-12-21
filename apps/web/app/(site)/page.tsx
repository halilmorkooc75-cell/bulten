import { connection } from "next/server";
import Link from "next/link";
import { getCompany } from "@bulten/config/companies";
import { brand } from "@bulten/email-templates";
import {
  CategoryNav,
  CompanyPicker,
  Feed,
  Pagination,
  pageFromParam,
} from "@/components/site/feed";
import { MostReadBox } from "@/components/site/most-read-box";
import { SubscribeForm } from "@/components/site/subscribe-form";
import { getCurrentMember } from "@/lib/auth/member-session";
import { getDb } from "@/lib/db";
import { mostReadStories } from "@/lib/site/most-read";
import { formatDuration, latestPodcastEpisode } from "@/lib/site/podcast";
import { listFeed, listPublicCategories } from "@/lib/site/stories";

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ sayfa?: string; sirket?: string }>;
}) {
  await connection();
  const params = await searchParams;
  const page = pageFromParam(params.sayfa);
  const company = params.sirket ? getCompany(params.sirket) : undefined;
  const db = getDb();
  const [feed, categories, member, podcast, mostRead] = await Promise.all([
    listFeed(db, { page, companyAliases: company?.aliases }),
    listPublicCategories(db),
    getCurrentMember(),
    page === 1 ? latestPodcastEpisode(db).catch(() => null) : null,
    page === 1 && !company ? mostReadStories(db, { days: 7, limit: 5 }).catch(() => []) : [],
  ]);

  return (
    <div className="space-y-10">
      {page === 1 && (
        <section className="rounded-xl bg-gray-50 p-6 ring-1 ring-gray-200">
          <h1 className="text-2xl font-bold tracking-tight text-black">{brand.tagline}</h1>
          <p className="mt-2 text-gray-600">
            Yapay zekâ dünyasındaki önemli gelişmeler, editör seçkisiyle her gün burada; haftanın
            özeti her hafta e-postanızda. Her haber için iki soru: Ne oldu? Neden önemli?
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Link
              href="/bugun"
              className="inline-flex items-center gap-2 rounded-md bg-blue-600 px-3 py-1.5 text-sm font-semibold text-white hover:bg-blue-500"
            >
              ⚡ 5 dakikada bugün
            </Link>
            {podcast && (
              <Link
                href={`/sesli-bulten#${podcast.date}`}
                className="inline-flex items-center gap-2 rounded-md bg-white px-3 py-1.5 text-sm font-semibold text-blue-700 ring-1 ring-gray-200 hover:ring-blue-600"
              >
                🎧 Günün sesli bülteni · {formatDuration(podcast.durationSeconds)}
              </Link>
            )}
          </div>
          {member?.status !== "active" && (
            <div id="abone" className="mt-5">
              <SubscribeForm source="ana-sayfa" />
            </div>
          )}
        </section>
      )}
      <div>
        <CategoryNav categories={categories} companyActive={Boolean(company)} />
        {/* Konular ile şirketleri ince bir çizgi ayırır. */}
        <div className="mt-4 border-t border-gray-200 pt-4">
          <CompanyPicker active={company?.slug} />
        </div>
      </div>
      {company && (
        <p className="text-sm text-gray-600">
          <strong className="text-black">{company.name}</strong> ile ilgili haberler gösteriliyor.{" "}
          <Link href={`/sirketler/${company.slug}`} className="underline">
            Şirket sayfası
          </Link>
        </p>
      )}
      {mostRead.length > 0 && <MostReadBox items={mostRead} />}
      {feed.stories.length === 0 ? (
        <p className="text-gray-600">
          {company
            ? "Bu şirketle ilgili henüz yayınlanmış haber yok."
            : "Henüz yayınlanmış haber yok. Yakında burada olacak."}
        </p>
      ) : (
        <Feed stories={feed.stories} compact />
      )}
      <Pagination
        basePath="/"
        page={feed.page}
        hasMore={feed.hasMore}
        query={company ? { sirket: company.slug } : {}}
      />
    </div>
  );
}
