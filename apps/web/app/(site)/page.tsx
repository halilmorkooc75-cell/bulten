import { connection } from "next/server";
import { brand } from "@bulten/email-templates";
import { CategoryNav, Feed, Pagination, pageFromParam } from "@/components/site/feed";
import { SubscribeForm } from "@/components/site/subscribe-form";
import { getCurrentMember } from "@/lib/auth/member-session";
import { getDb } from "@/lib/db";
import { listFeed, listPublicCategories } from "@/lib/site/stories";

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ sayfa?: string }>;
}) {
  await connection();
  const page = pageFromParam((await searchParams).sayfa);
  const db = getDb();
  const [feed, categories, member] = await Promise.all([
    listFeed(db, { page }),
    listPublicCategories(db),
    getCurrentMember(),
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
          {member?.status !== "active" && (
            <div id="abone" className="mt-5">
              <SubscribeForm source="ana-sayfa" />
            </div>
          )}
        </section>
      )}
      <CategoryNav categories={categories} />
      {feed.stories.length === 0 ? (
        <p className="text-gray-600">Henüz yayınlanmış haber yok. Yakında burada olacak.</p>
      ) : (
        <Feed stories={feed.stories} />
      )}
      <Pagination basePath="/" page={feed.page} hasMore={feed.hasMore} />
    </div>
  );
}
