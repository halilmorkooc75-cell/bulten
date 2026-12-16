import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { CategoryNav, Feed, Pagination, pageFromParam } from "@/components/site/feed";
import { getDb } from "@/lib/db";
import { getCategory, listFeed, listPublicCategories } from "@/lib/site/stories";

type Params = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  await connection();
  const category = await getCategory(getDb(), (await params).slug);
  return category
    ? { title: category.name, description: `${category.name} alanındaki son yapay zekâ haberleri.` }
    : {};
}

export default async function CategoryPage({
  params,
  searchParams,
}: Params & { searchParams: Promise<{ sayfa?: string }> }) {
  await connection();
  const { slug } = await params;
  const page = pageFromParam((await searchParams).sayfa);
  const db = getDb();
  const category = await getCategory(db, slug);
  if (!category) notFound();
  const [feed, categories] = await Promise.all([
    listFeed(db, { category: slug, page }),
    listPublicCategories(db),
  ]);

  return (
    <div className="space-y-8">
      <h1 className="text-2xl font-bold text-black">{category.name}</h1>
      <CategoryNav categories={categories} active={slug} />
      {feed.stories.length === 0 ? (
        <p className="text-gray-600">Bu kategoride henüz haber yok.</p>
      ) : (
        <Feed stories={feed.stories} />
      )}
      <Pagination basePath={`/kategori/${slug}`} page={feed.page} hasMore={feed.hasMore} />
    </div>
  );
}
