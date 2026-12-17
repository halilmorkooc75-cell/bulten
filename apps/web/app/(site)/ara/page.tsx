import type { Metadata } from "next";
import { connection } from "next/server";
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
          placeholder="ör. açık kaynak model"
          className="flex-1 rounded-md border border-gray-300 px-3 py-2"
        />
        <button className="rounded-md bg-gray-900 px-4 py-2 text-sm font-medium text-white">
          Ara
        </button>
      </form>
      {q && (
        <p className="text-sm text-gray-600">
          &quot;{q}&quot; için{" "}
          {results.length === 0 ? "sonuç bulunamadı" : `${results.length} sonuç`}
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
