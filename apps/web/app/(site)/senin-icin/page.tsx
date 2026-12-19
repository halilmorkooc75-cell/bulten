import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { getCompany, type Company } from "@bulten/config/companies";
import { CompanyBadge } from "@/components/site/company-card";
import { InterestControls } from "@/components/site/interest-controls";
import { StoryCard } from "@/components/site/story-card";
import { getCurrentMember } from "@/lib/auth/member-session";
import { getDb } from "@/lib/db";
import { hasSignals, rankForYou, type Profile } from "@/lib/site/for-you";
import { INTEREST_COOKIE, INTEREST_OFF, parseInterests } from "@/lib/site/interests";
import { listPublicCategories, listRecentStories } from "@/lib/site/stories";

export const metadata: Metadata = { title: "Senin için", robots: { index: false } };

const MAX_PICKS = 30;
const MAX_OTHERS = 8;

/** Giriş yapan üyeye takip ettiği şirketlere, konularına ve okuduklarına göre haber sırası. */
export default async function ForYouPage() {
  await connection();
  const member = await getCurrentMember();
  if (!member) {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-semibold">Senin için</h1>
        <p className="text-gray-700">
          Takip ettiğiniz şirketlere, seçtiğiniz konulara ve en çok okuduğunuz başlıklara göre size
          özel bir haber sırası hazırlıyoruz. Görmek için giriş yapın.
        </p>
        <div className="flex flex-wrap gap-3">
          <Link
            href="/giris?sonra=/senin-icin"
            className="rounded-md bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-500"
          >
            Giriş yap
          </Link>
          <Link
            href="/kayit"
            className="rounded-md px-4 py-2 text-sm font-semibold text-gray-700 ring-1 ring-gray-300 hover:bg-gray-50"
          >
            Hesap aç
          </Link>
        </div>
      </div>
    );
  }

  const rawInterests = (await cookies()).get(INTEREST_COOKIE)?.value;
  const historyEnabled = rawInterests !== INTEREST_OFF;
  const profile: Profile = {
    companies: member.companies,
    categories: member.categories,
    keywords: member.keywords,
    interests: parseInterests(rawInterests),
  };
  const db = getDb();
  const [allCategories, recent] = await Promise.all([
    listPublicCategories(db),
    listRecentStories(db, { days: 7, limit: 200 }),
  ]);
  const categoryName = new Map(allCategories.map((c) => [c.slug, c.name]));
  const followed = member.companies
    .map((slug) => getCompany(slug))
    .filter((company): company is Company => !!company);
  const topReads = Object.entries(profile.interests)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .flatMap(([slug]) => categoryName.get(slug) ?? []);

  const candidates = recent.flatMap((story) => {
    const summary = story.summaries.find((s) => s.lang === "tr") ?? story.summaries[0];
    if (!summary || !story.publishedAt) return [];
    return [
      {
        card: story,
        title: summary.title,
        body: summary.whatHappened,
        categories: story.storyTags
          .filter(({ tag }) => tag.isCategory)
          .map(({ tag }) => ({ slug: tag.slug, name: tag.name })),
        importanceScore: story.importanceScore,
        publishedAt: story.publishedAt,
      },
    ];
  });
  const { picks, others } = rankForYou(candidates, profile);
  const signals = hasSignals(profile);

  return (
    <div className="space-y-8">
      <header className="space-y-3">
        <h1 className="text-2xl font-semibold">Senin için</h1>
        <p className="text-gray-700">
          Son 7 günün haberleri; takip ettiğiniz şirketlere, abonelikte seçtiğiniz konulara ve en
          çok okuduğunuz başlıklara göre sıralandı. Yeni ve önemli haberler öne çıkar.
        </p>
        <div className="space-y-3 rounded-xl bg-gray-50 p-4 text-sm ring-1 ring-gray-200">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold text-gray-700">Takip ettiğiniz şirketler:</span>
            {followed.length === 0 ? (
              <Link href="/sirketler" className="text-blue-700 underline">
                Şirket seçin
              </Link>
            ) : (
              followed.map((company) => (
                <Link
                  key={company.slug}
                  href={`/sirketler/${company.slug}`}
                  className="flex items-center gap-1 rounded-full py-0.5 pl-0.5 pr-2 ring-1 ring-gray-200 hover:bg-white"
                >
                  <CompanyBadge company={company} />
                  {company.name}
                </Link>
              ))
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold text-gray-700">Konularınız:</span>
            {member.categories.length + member.keywords.length === 0 ? (
              <Link href="/hesabim" className="text-blue-700 underline">
                Konu seçin
              </Link>
            ) : (
              <>
                {member.categories.map((slug) => (
                  <span key={slug} className="rounded-full bg-gray-100 px-2 py-0.5 text-gray-700">
                    {categoryName.get(slug) ?? slug}
                  </span>
                ))}
                {member.keywords.map((keyword) => (
                  <span
                    key={keyword}
                    className="rounded-full bg-gray-100 px-2 py-0.5 text-gray-700"
                  >
                    “{keyword}”
                  </span>
                ))}
                <Link href="/hesabim" className="text-blue-700 hover:underline">
                  Değiştir
                </Link>
              </>
            )}
          </div>
          {historyEnabled && (
            <p className="text-gray-700">
              <span className="font-semibold">En çok okuduğunuz:</span>{" "}
              {topReads.length > 0
                ? topReads.join(", ")
                : "Henüz yok. Haber okudukça sıra size göre şekillenir."}
            </p>
          )}
          <InterestControls enabled={historyEnabled} hasHistory={topReads.length > 0} />
          <p className="text-xs text-gray-500">
            Okuduğunuz konular yalnız bu tarayıcıda, haberin kategorisi ve sayısı olarak tutulur;
            hangi haberi okuduğunuz kaydedilmez.{" "}
            <Link href="/kvkk#cerezler" className="underline">
              Ayrıntılar
            </Link>
          </p>
        </div>
      </header>

      {!signals && (
        <p className="rounded-md bg-blue-50 p-4 text-sm text-blue-900">
          Sıranızı kişiselleştirmek için{" "}
          <Link href="/sirketler" className="underline">
            bir şirketi takip edin
          </Link>
          ,{" "}
          <Link href="/hesabim" className="underline">
            konu seçin
          </Link>{" "}
          ya da birkaç haber okuyun. Şimdilik haftanın en önemli haberlerini gösteriyoruz.
        </p>
      )}

      {picks.length > 0 && (
        <section>
          <h2 className="border-b border-gray-200 pb-2 text-sm font-semibold uppercase tracking-wide text-gray-500">
            Size özel
          </h2>
          <div className="divide-y divide-gray-100">
            {picks.slice(0, MAX_PICKS).map(({ story, reasons }) => (
              <div key={story.card.id} className="pt-4">
                <p className="flex flex-wrap gap-1.5 text-xs">
                  {reasons.map((reason) => (
                    <span
                      key={reason}
                      className="rounded-full bg-blue-50 px-2 py-0.5 font-medium text-blue-800"
                    >
                      {reason}
                    </span>
                  ))}
                </p>
                <StoryCard story={story.card} />
              </div>
            ))}
          </div>
        </section>
      )}
      {signals && picks.length === 0 && (
        <p className="text-sm text-gray-600">
          Son 7 günde ilgi alanlarınıza uyan haber çıkmadı. Aşağıda haftanın önemli haberleri var.
        </p>
      )}

      {others.length > 0 && (
        <section>
          <h2 className="border-b border-gray-200 pb-2 text-sm font-semibold uppercase tracking-wide text-gray-500">
            {signals ? "Kaçırmamanız gerekenler" : "Haftanın önemli haberleri"}
          </h2>
          <div className="divide-y divide-gray-100">
            {others.slice(0, signals ? MAX_OTHERS : MAX_PICKS).map((story) => (
              <StoryCard key={story.card.id} story={story.card} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
