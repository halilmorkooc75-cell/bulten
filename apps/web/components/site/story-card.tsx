import Link from "next/link";
import type { FeedStory } from "@/lib/site/stories";
import { aiSpeech, speechParts } from "@/lib/site/speech";
import { formatDateTime, hostname } from "./format";
import { GlossaryText } from "./glossary-text";
import { SpeakSection } from "./listen-button";
import { SaveButton } from "./save-button";
import { ShareButtons } from "./share-buttons";
import { SimplifyButton } from "./simplify-button";

export function CategoryPills({ story }: { story: Pick<FeedStory, "storyTags"> }) {
  const categories = story.storyTags.filter(({ tag }) => tag.isCategory);
  if (categories.length === 0) return null;
  return (
    <ul className="flex flex-wrap gap-1.5">
      {categories.map(({ tag }) => (
        <li key={tag.id}>
          <Link
            href={`/kategori/${tag.slug}`}
            className="rounded-full bg-gray-100 px-2 py-0.5 text-xs text-gray-700 hover:bg-gray-200"
          >
            {tag.name}
          </Link>
        </li>
      ))}
    </ul>
  );
}

type SourceStory = Pick<FeedStory, "primaryUrl"> & {
  rawItems: { url: string; source: { name: string; type: string } }[];
};

/** Kartın ana linkinin kaynağının adı; elle eklenen haberde alan adı. */
export function primarySourceName(story: SourceStory): string {
  const host = hostname(story.primaryUrl);
  const item = story.rawItems.find((i) => i.url === story.primaryUrl) ?? story.rawItems[0];
  if (!item || item.source.type === "manual") return host;
  return item.source.name;
}

/** Belirgin "Kaynak: ..." satırı; haberin alındığı yere gider. */
export function SourceLine({ story, size = "sm" }: { story: SourceStory; size?: "sm" | "base" }) {
  const host = hostname(story.primaryUrl);
  const name = primarySourceName(story);
  return (
    <p
      className={`inline-flex flex-wrap items-baseline gap-x-1.5 rounded-md bg-blue-50 px-2.5 py-1 text-blue-900 ${size === "base" ? "text-base" : "text-sm"}`}
    >
      <span className="font-semibold">Kaynak:</span>
      <a
        translate="no"
        href={story.primaryUrl}
        target="_blank"
        rel="noopener"
        className="font-medium text-blue-700 underline underline-offset-2 hover:no-underline"
      >
        {name}
        {name !== host && <span className="font-normal"> ({host})</span>} ↗
      </a>
    </p>
  );
}

/**
 * Yapay zekânın "piyasaları çok etkileyebilir" dediği haberlerde başlığın
 * üstündeki kırmızı etiket. Renk tek başına anlam taşımasın diye yazılı.
 */
export function MarketMovingBadge() {
  return (
    <p className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2 py-0.5 text-xs font-semibold uppercase tracking-wide text-red-700">
      <span aria-hidden="true">●</span> Çok önemli · piyasaları etkileyebilir
    </p>
  );
}

/** Önemli haberin başlığı kırmızı, diğerleri normal. */
export function titleColor(summary: { marketMoving: boolean }): string {
  return summary.marketMoving ? "text-red-700" : "text-black";
}

/**
 * Türkçe ve İngilizce metni yan yana koyar; dil düğmesi hangisinin görüneceğini
 * CSS ile seçer. `glossary` açıksa sözlük terimlerinde açıklama notu çıkar.
 */
export function Parallel({
  tr,
  en,
  glossary = false,
}: {
  tr: string;
  en?: string | null;
  glossary?: boolean;
}) {
  const trText = glossary ? <GlossaryText text={tr} /> : tr;
  if (!en) return <>{trText}</>;
  return (
    <span translate="no">
      <span className="copy-tr">{trText}</span>
      <span className="copy-en">{glossary ? <GlossaryText text={en} lang="en" /> : en}</span>
    </span>
  );
}
type AiSummary = { aiBrief: string | null; aiOpinion: string | null };

const AI_NOTICE =
  "Bu bölüm yapay zekâ tarafından otomatik yazılmıştır. Haber değil yorumdur; hata içerebilir ve yatırım tavsiyesi değildir.";

function AiInsightBody({ summary, en }: { summary: AiSummary; en?: AiSummary }) {
  return (
    <div className="space-y-2">
      {summary.aiBrief && (
        <p className="text-gray-800">
          <span className="font-medium">Yapay zekâ ile kısaca: </span>
          <Parallel tr={summary.aiBrief} en={en?.aiBrief} />
        </p>
      )}
      {summary.aiOpinion && (
        <p className="text-gray-800">
          <span className="font-medium">Yapay zekâ yorumu: </span>
          <Parallel tr={summary.aiOpinion} en={en?.aiOpinion} />
        </p>
      )}
      <p className="text-xs text-gray-500">{AI_NOTICE}</p>
    </div>
  );
}

/**
 * "Yapay zekâ görüşü" bölümü: haberin yapay zekâ anlatımı ve yorumu. Haber
 * metninden ayrı, turkuaz çerçeveyle ve açık uyarıyla gösterilir. Kartta kapalı
 * gelir (akış uzamasın), haber sayfasında açık.
 */
export function AiInsight({
  summary,
  en,
  open = false,
}: {
  summary: AiSummary;
  en?: AiSummary;
  open?: boolean;
}) {
  const speech = aiSpeech(summary);
  if (!speech) return null;
  const heading = (
    <>
      <span aria-hidden="true">🤖 </span>Yapay zekâ görüşü{" "}
      <SpeakSection
        text={speech}
        englishText={
          en
            ? [
                "AI perspective. This section was written by AI and is not investment advice.",
                en.aiBrief,
                en.aiOpinion,
              ]
                .filter(Boolean)
                .join(" ")
            : undefined
        }
        label="Yapay zekâ görüşü"
      />
    </>
  );
  if (open) {
    return (
      <section
        aria-label="Yapay zekâ görüşü"
        className="space-y-2 rounded-lg border border-teal-300 bg-teal-50 p-4"
      >
        <h2 className="text-sm font-semibold uppercase tracking-wide text-teal-900">{heading}</h2>
        <AiInsightBody summary={summary} en={en} />
      </section>
    );
  }
  return (
    <details className="group rounded-lg border border-teal-300 bg-teal-50 px-3 py-2 text-sm">
      <summary className="cursor-pointer font-semibold text-teal-900 select-none">
        {heading}
        <span className="font-normal text-teal-700 group-open:hidden"> · göster</span>
      </summary>
      <div className="mt-2">
        <AiInsightBody summary={summary} en={en} />
      </div>
    </details>
  );
}

export function StoryCard({ story }: { story: FeedStory }) {
  const summary = story.summaries[0];
  if (!summary) return null;
  const en = story.summaries.find((row) => row.lang === "en" && row.updatedAt >= summary.updatedAt);
  const speech = speechParts(summary);
  return (
    <article className="space-y-2 py-5">
      {summary.marketMoving && <MarketMovingBadge />}
      <h3 className={`text-lg font-bold leading-snug ${titleColor(summary)}`}>
        <Link
          href={`/haber/${story.slug}`}
          className={summary.marketMoving ? "hover:underline" : "hover:text-blue-700"}
        >
          <Parallel tr={summary.title} en={en?.title} />
        </Link>{" "}
        <SpeakSection text={speech.title} englishText={en?.title} label="Başlık" />
      </h3>
      <p className="text-gray-800">
        <span className="font-medium">Ne oldu? </span>
        <SpeakSection
          text={speech.whatHappened}
          englishText={en?.whatHappened}
          label="Ne oldu?"
        />{" "}
        <Parallel tr={summary.whatHappened} en={en?.whatHappened} glossary />
      </p>
      <p className="text-gray-700">
        <span className="font-medium">Neden önemli? </span>
        <SpeakSection
          text={speech.whyItMatters}
          englishText={en?.whyItMatters}
          label="Neden önemli?"
        />{" "}
        <Parallel tr={summary.whyItMatters} en={en?.whyItMatters} glossary />
      </p>
      <SimplifyButton slug={story.slug} compact />
      <AiInsight summary={summary} en={en} />
      <div className="flex flex-wrap items-center gap-3 text-xs text-gray-500">
        {story.publishedAt && (
          <time dateTime={story.publishedAt.toISOString()} className="tabular-nums">
            {formatDateTime(story.publishedAt)}
          </time>
        )}
        <CategoryPills story={story} />
        {story.thread && story.thread.storyCount > 1 && (
          <Link
            href={`/hikaye/${story.thread.slug}`}
            className="rounded bg-blue-50 px-1.5 py-0.5 font-medium text-blue-700 hover:underline"
          >
            Hikâye · {story.thread.storyCount} gelişme
          </Link>
        )}
        {story.sourceCount > 1 && (
          <Link href={`/haber/${story.slug}`} className="hover:underline">
            {story.sourceCount} kaynak
          </Link>
        )}
      </div>
      <SourceLine story={story} />
      <div className="flex flex-wrap items-center gap-3">
        <SaveButton storyId={story.id} compact />
        <ShareButtons path={`/haber/${story.slug}`} title={summary.title} compact />
      </div>
    </article>
  );
}

/**
 * Ana sayfadaki kısa kart: başlık, en çok üç satır "Ne oldu?", kaynak ve
 * Kaydet. Geri kalan her şey (neden önemli, yapay zekâ görüşü, kolay dil, sesli
 * okuma, paylaşım, konular, hikâye) haberin kendi sayfasında.
 */
export function CompactStoryCard({ story }: { story: FeedStory }) {
  const summary = story.summaries[0];
  if (!summary) return null;
  const en = story.summaries.find((row) => row.lang === "en" && row.updatedAt >= summary.updatedAt);
  return (
    <article className="space-y-2 py-5">
      {summary.marketMoving && <MarketMovingBadge />}
      <h3 className={`text-lg font-bold leading-snug ${titleColor(summary)}`}>
        <Link
          href={`/haber/${story.slug}`}
          className={summary.marketMoving ? "hover:underline" : "hover:text-blue-700"}
        >
          <Parallel tr={summary.title} en={en?.title} />
        </Link>
      </h3>
      <p className="line-clamp-3 text-gray-800">
        <span className="font-medium">Ne oldu? </span>
        <Parallel tr={summary.whatHappened} en={en?.whatHappened} />
      </p>
      <div className="flex flex-wrap items-center gap-3 text-xs text-gray-500">
        <SourceLine story={story} />
        {story.publishedAt && (
          <time dateTime={story.publishedAt.toISOString()} className="tabular-nums">
            {formatDateTime(story.publishedAt)}
          </time>
        )}
        <SaveButton storyId={story.id} compact />
      </div>
    </article>
  );
}
