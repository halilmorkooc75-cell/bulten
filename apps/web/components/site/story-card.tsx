import Link from "next/link";
import type { FeedStory } from "@/lib/site/stories";
import { aiSpeech, speechParts, speechSections } from "@/lib/site/speech";
import { formatDateTime, hostname } from "./format";
import { ListenButton, SpeakSection } from "./listen-button";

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

type AiSummary = { aiBrief: string | null; aiOpinion: string | null };

const AI_NOTICE =
  "Bu bölüm yapay zekâ tarafından otomatik yazılmıştır. Haber değil yorumdur; hata içerebilir ve yatırım tavsiyesi değildir.";

function AiInsightBody({ summary }: { summary: AiSummary }) {
  return (
    <div className="space-y-2">
      {summary.aiBrief && (
        <p className="text-gray-800">
          <span className="font-medium">Yapay zekâ ile kısaca: </span>
          {summary.aiBrief}
        </p>
      )}
      {summary.aiOpinion && (
        <p className="text-gray-800">
          <span className="font-medium">Yapay zekâ yorumu: </span>
          {summary.aiOpinion}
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
export function AiInsight({ summary, open = false }: { summary: AiSummary; open?: boolean }) {
  const speech = aiSpeech(summary);
  if (!speech) return null;
  const heading = (
    <>
      <span aria-hidden="true">🤖 </span>Yapay zekâ görüşü{" "}
      <SpeakSection text={speech} label="Yapay zekâ görüşü" />
    </>
  );
  if (open) {
    return (
      <section
        aria-label="Yapay zekâ görüşü"
        className="space-y-2 rounded-lg border border-teal-300 bg-teal-50 p-4"
      >
        <h2 className="text-sm font-semibold uppercase tracking-wide text-teal-900">{heading}</h2>
        <AiInsightBody summary={summary} />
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
        <AiInsightBody summary={summary} />
      </div>
    </details>
  );
}

export function StoryCard({ story }: { story: FeedStory }) {
  const summary = story.summaries[0];
  if (!summary) return null;
  const speech = speechParts(summary);
  return (
    <article className="space-y-2 py-5">
      {summary.marketMoving && <MarketMovingBadge />}
      <h3 className={`text-lg font-bold leading-snug ${titleColor(summary)}`}>
        <Link
          href={`/haber/${story.slug}`}
          className={summary.marketMoving ? "hover:underline" : "hover:text-blue-700"}
        >
          {summary.title}
        </Link>{" "}
        <SpeakSection text={speech.title} label="Başlık" />
      </h3>
      <p className="text-gray-800">
        <span className="font-medium">Ne oldu? </span>
        <SpeakSection text={speech.whatHappened} label="Ne oldu?" /> {summary.whatHappened}
      </p>
      <p className="text-gray-700">
        <span className="font-medium">Neden önemli? </span>
        <SpeakSection text={speech.whyItMatters} label="Neden önemli?" /> {summary.whyItMatters}
      </p>
      <AiInsight summary={summary} />
      <ListenButton sections={speechSections(summary)} />
      <div className="flex flex-wrap items-center gap-3 text-xs text-gray-500">
        {story.publishedAt && (
          <time dateTime={story.publishedAt.toISOString()} className="tabular-nums">
            {formatDateTime(story.publishedAt)}
          </time>
        )}
        <CategoryPills story={story} />
        {story.sourceCount > 1 && (
          <Link href={`/haber/${story.slug}`} className="hover:underline">
            {story.sourceCount} kaynak
          </Link>
        )}
      </div>
      <SourceLine story={story} />
    </article>
  );
}
