import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { findCompaniesInText } from "@bulten/config/companies";
import { brand } from "@bulten/email-templates";
import { CompanyInfobox } from "@/components/site/company-card";
import { formatDateTime, hostname } from "@/components/site/format";
import { SpeakSection } from "@/components/site/listen-button";
import { ReadingRecorder } from "@/components/site/reading-recorder";
import { StreakRecorder } from "@/components/site/reading-streak";
import { ReportStory } from "@/components/site/report-story";
import { SaveButton } from "@/components/site/save-button";
import { ShareButtons } from "@/components/site/share-buttons";
import { SimplifyButton } from "@/components/site/simplify-button";
import { SourceCompare } from "@/components/site/source-compare";
import { StoryAsk } from "@/components/site/story-ask";
import {
  Parallel,
  AiInsight,
  CategoryPills,
  MarketMovingBadge,
  SourceLine,
  titleColor,
} from "@/components/site/story-card";
import { StoryTimeline, threadSpan } from "@/components/site/story-timeline";
import { SubscribeSection } from "@/components/site/subscribe-form";
import { getCurrentMember } from "@/lib/auth/member-session";
import { getDb } from "@/lib/db";
import { siteUrl } from "@/lib/site/request";
import { getSourceComparison } from "@/lib/site/source-compare";
import { speechParts } from "@/lib/site/speech";
import { getPublicStory } from "@/lib/site/stories";
import { getThreadOfStory } from "@/lib/site/threads";

type Params = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  await connection();
  const story = await getPublicStory(getDb(), (await params).slug);
  const summary = story?.summaries[0];
  if (!story || !summary) return {};
  return {
    title: summary.title,
    description: summary.whatHappened,
    alternates: { canonical: `/haber/${story.slug}` },
    openGraph: {
      type: "article",
      title: summary.title,
      description: summary.whatHappened,
      url: siteUrl(`/haber/${story.slug}`),
      siteName: brand.name,
      locale: "tr_TR",
      publishedTime: story.publishedAt?.toISOString(),
    },
    // Görsel aynı klasördeki opengraph-image.tsx'ten gelir; X büyük kart göstersin.
    twitter: {
      card: "summary_large_image",
      title: summary.title,
      description: summary.whatHappened,
    },
  };
}

export default async function StoryPage({ params }: Params) {
  await connection();
  const [story, member] = await Promise.all([
    getPublicStory(getDb(), (await params).slug),
    getCurrentMember(),
  ]);
  const summary = story?.summaries[0];
  if (!story || !summary) notFound();
  const thread = await getThreadOfStory(getDb(), story.threadId).catch(() => null);
  // Aynı olayı anlatan diğer kaynaklar; bulunamazsa ya da sorgu hata verirse bölüm gizlenir.
  const comparison = await getSourceComparison(getDb(), story).catch((error: unknown) => {
    console.warn("[karsilastir] kaynaklar bulunamadı", error);
    return [];
  });
  // "Senin için" sırası: yalnız üyelerde, okunan haberin kategorileri kendi tarayıcısında sayılır.
  const readCategories = story.storyTags
    .filter(({ tag }) => tag.isCategory)
    .map(({ tag }) => tag.slug);
  const en = story.summaries.find((row) => row.lang === "en" && row.updatedAt >= summary.updatedAt);
  const speech = speechParts(summary);

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "NewsArticle",
    headline: summary.title,
    description: summary.whatHappened,
    datePublished: story.publishedAt?.toISOString(),
    dateModified: summary.updatedAt.toISOString(),
    inLanguage: "tr",
    isBasedOn: story.primaryUrl,
    publisher: { "@type": "Organization", name: brand.name },
  };

  // Haberde anılan şirketler: sağda Wikipedia tarzı şirket kartı.
  const companies = findCompaniesInText(
    { title: summary.title, body: `${summary.whatHappened} ${summary.whyItMatters}` },
    2,
  );

  const article = (
    <article className="min-w-0 space-y-8">
      <script
        type="application/ld+json"
        // JSON içinde "<" kaçırılır; metin script etiketini kapatamaz.
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }}
      />
      {member && <ReadingRecorder categories={readCategories} />}
      <StreakRecorder />
      <header className="space-y-3">
        {story.publishedAt && (
          <time dateTime={story.publishedAt.toISOString()} className="block text-sm text-gray-500">
            {formatDateTime(story.publishedAt)}
          </time>
        )}
        {summary.marketMoving && <MarketMovingBadge />}
        <h1 className={`text-3xl font-bold leading-tight tracking-tight ${titleColor(summary)}`}>
          <Parallel tr={summary.title} en={en?.title} />{" "}
          <SpeakSection text={speech.title} englishText={en?.title} label="Başlık" />
        </h1>
        <CategoryPills story={story} />
        <SourceLine story={story} size="base" />
        <div className="flex flex-wrap items-center gap-3">
          <SaveButton storyId={story.id} />
          <ShareButtons path={`/haber/${story.slug}`} title={summary.title} />
        </div>
      </header>
      <section className="space-y-2">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-gray-500">
          Ne oldu?{" "}
          <SpeakSection
            text={speech.whatHappened}
            englishText={en?.whatHappened}
            label="Ne oldu?"
          />
        </h2>
        <p className="text-lg text-gray-900">
          <Parallel tr={summary.whatHappened} en={en?.whatHappened} glossary />
        </p>
      </section>
      <section className="space-y-2">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-gray-500">
          Neden önemli?{" "}
          <SpeakSection
            text={speech.whyItMatters}
            englishText={en?.whyItMatters}
            label="Neden önemli?"
          />
        </h2>
        <p className="text-lg text-gray-900">
          <Parallel tr={summary.whyItMatters} en={en?.whyItMatters} glossary />
        </p>
      </section>
      <SimplifyButton slug={story.slug} />
      <AiInsight summary={summary} en={en} open />
      <StoryAsk slug={story.slug} />
      <SourceCompare slug={story.slug} columns={comparison} />
      {thread && (
        <section aria-label="Hikâyenin gelişmeleri" className="space-y-3">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-gray-500">
            Bu hikâyenin gelişmeleri
            <span className="ml-2 font-normal normal-case tracking-normal">
              {threadSpan(thread.items)}
            </span>
          </h2>
          <StoryTimeline items={thread.items} currentId={story.id} />
          <Link
            href={`/hikaye/${thread.slug}`}
            className="inline-block text-sm font-medium text-blue-700 hover:underline"
          >
            Hikâyenin tamamı →
          </Link>
        </section>
      )}
      <section className="space-y-3">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-gray-500">
          {story.rawItems.length > 1 ? "Kaynaklar" : "Kaynak"}
        </h2>
        <ul className="space-y-2">
          {story.rawItems.map((item) => (
            <li key={item.id} className="text-sm">
              <a
                href={item.url}
                target="_blank"
                rel="noopener"
                className="font-medium hover:underline"
              >
                {item.title}
              </a>
              <span className="text-gray-500">
                {" "}
                · {item.source.type === "manual" ? hostname(item.url) : item.source.name}
              </span>
            </li>
          ))}
        </ul>
        <p className="text-xs text-gray-500">
          Bu özet yukarıdaki kaynaklardan derlenmiştir; haberin tamamı için özgün kaynağı okuyun.
        </p>
        <ReportStory storyId={story.id} />
      </section>
      <SubscribeSection title="Haftanın özeti e-postanıza gelsin" source="haber" />
      <Link href="/" className="inline-block text-sm text-gray-600 hover:underline">
        ← Tüm haberler
      </Link>
    </article>
  );

  if (companies.length === 0) return article;
  return (
    <div className="page-wide grid gap-10 lg:grid-cols-[minmax(0,1fr)_20rem]">
      {article}
      <aside aria-label="Haberde geçen şirketler" className="space-y-4">
        <div className="space-y-4 lg:sticky lg:top-6">
          {companies.map((company) => (
            <CompanyInfobox key={company.slug} company={company} linkToProfile />
          ))}
        </div>
      </aside>
    </div>
  );
}
