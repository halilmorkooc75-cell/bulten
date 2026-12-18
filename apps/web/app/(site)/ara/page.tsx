import type { Metadata } from "next";
import { connection } from "next/server";
import Link from "next/link";
import { getCompany, suggestCompanies } from "@bulten/config/companies";
import { CompanyBadge } from "@/components/site/company-card";
import { StoryCard } from "@/components/site/story-card";
import { getDb } from "@/lib/db";
import { searchStories } from "@/lib/site/stories";

export const metadata: Metadata = { title: "Arama", robots: { index: false } };

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  await connection();
  const q = ((await searchParams).q ?? "").trim();
  const results = q ? await searchStories(getDb(), q) : [];
  const companies = suggestCompanies(q).flatMap((s) => getCompany(s.slug) ?? []);

  return (
    <div className="space-y-6">
      <form action="/ara" role="search" className="flex gap-2">
        <label htmlFor="q" className="sr-only">
          Aranacak kelimeler
        </label>
        <input
          id="q"
          type="search"
          name="q"
          defaultValue={q}
          placeholder="ör. açık kaynak model, nvidia"
          className="flex-1 rounded-md border border-gray-300 px-3 py-2"
        />
        <button className="rounded-md bg-gray-900 px-4 py-2 text-sm font-medium text-white">
          Ara
        </button>
      </form>
      {companies.length > 0 && (
        <section aria-labelledby="sirket-sonuclari" className="space-y-2">
          <h2 id="sirket-sonuclari" className="text-sm font-semibold text-gray-700">
            Şirketler
          </h2>
          <div className="flex flex-wrap gap-2">
            {companies.map((company) => (
              <Link
                key={company.slug}
                href={`/sirketler/${company.slug}`}
                className="flex items-center gap-2 rounded-md border border-gray-200 py-1.5 pr-3 pl-1.5 text-sm font-medium hover:border-gray-400"
              >
                <CompanyBadge company={company} />
                {company.name}
              </Link>
            ))}
          </div>
        </section>
      )}
      {q && (
        <p className="text-sm text-gray-600">
          &quot;{q}&quot; için{" "}
          {results.length === 0 ? "haber bulunamadı" : `${results.length} haber`}
        </p>
      )}
      <div className="divide-y divide-gray-100">
        {results.map((story) => (
          <StoryCard key={story.id} story={story} showDate />
        ))}
      </div>
    </div>
  );
}
