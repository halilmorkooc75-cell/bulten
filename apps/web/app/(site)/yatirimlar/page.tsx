import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { brand } from "@bulten/email-templates";
import { getCompany } from "@bulten/config/companies";
import { CompanyBadge } from "@/components/site/company-card";
import { StoryCard } from "@/components/site/story-card";
import { getDb } from "@/lib/db";
import {
  FUNDING_CHECKED_AT,
  FUNDING_NEWS_PHRASES,
  FUNDING_ROUNDS,
  formatMoney,
  type FundingRound,
} from "@/lib/site/funding";
import { listStoriesMentioning } from "@/lib/site/stories";

export const metadata: Metadata = {
  title: "AI yatırım turları",
  description: `OpenAI, Anthropic, xAI, Mistral ve yapay zekâ girişimlerinin aldığı büyük yatırımlar: tutar, değerleme, yatırımcılar ve kaynak. ${brand.name}.`,
  alternates: { canonical: "/yatirimlar" },
};

function formatDate(iso: string, locale: string, withDay = true) {
  return new Date(`${iso}T12:00:00Z`).toLocaleDateString(locale, {
    ...(withDay ? { day: "numeric" } : {}),
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

/** Turları "Aralık 2026" gibi aylara ayırır; sıra korunur. */
function groupByMonth(rounds: FundingRound[]) {
  const groups: { month: string; rounds: FundingRound[] }[] = [];
  for (const round of rounds) {
    const month = round.date.slice(0, 7);
    const last = groups.at(-1);
    if (last?.month === month) last.rounds.push(round);
    else groups.push({ month, rounds: [round] });
  }
  return groups;
}

async function loadFundingNews() {
  try {
    return await listStoriesMentioning(getDb(), FUNDING_NEWS_PHRASES, 10);
  } catch (error) {
    console.error("yatirim haberleri okunamadi", error);
    return [];
  }
}

export default async function FundingPage() {
  await connection();
  const news = await loadFundingNews();
  const biggest = FUNDING_ROUNDS.reduce((a, b) =>
    b.currency === "USD" && b.amount > a.amount ? b : a,
  );

  return (
    <section translate="no" className="space-y-8">
      <header className="space-y-2">
        <h1 className="text-3xl font-bold tracking-tight">
          <span className="copy-tr">AI yatırım turları</span>
          <span className="copy-en">AI funding rounds</span>
        </h1>
        <p className="text-gray-700">
          <span className="copy-tr">
            Yapay zekâ şirketlerinin ve girişimlerinin aldığı büyük yatırımlar. Her satırda tutar,
            yatırım sonrası şirket değeri, turu yöneten yatırımcılar ve bilginin kaynağı var. Kaynak
            olarak önce şirketin kendi duyurusu, yoksa Reuters gibi güvenilir bir yayın kullanılır;
            henüz kesinleşmemiş &quot;görüşme&quot; haberleri listeye girmez.
          </span>
          <span className="copy-en">
            Major investments raised by AI companies and startups. Each entry shows the amount, the
            post-money valuation, the lead investors and the source. We use the company&apos;s own
            announcement first, otherwise a reliable outlet such as Reuters; reported talks that
            have not closed are left out.
          </span>
        </p>
        <div className="flex flex-wrap gap-2 text-sm">
          <span className="rounded-lg bg-gray-100 px-3 py-1 font-medium text-gray-800">
            <span className="copy-tr">Son kontrol: {formatDate(FUNDING_CHECKED_AT, "tr-TR")}</span>
            <span className="copy-en">Last checked: {formatDate(FUNDING_CHECKED_AT, "en-US")}</span>
          </span>
          <span className="rounded-lg bg-gray-100 px-3 py-1 font-medium text-gray-800">
            <span className="copy-tr">
              2026&apos;nın en büyüğü: {biggest.company},{" "}
              {formatMoney(biggest.amount, biggest.currency, "tr")}
            </span>
            <span className="copy-en">
              Largest of 2026: {biggest.company},{" "}
              {formatMoney(biggest.amount, biggest.currency, "en")}
            </span>
          </span>
        </div>
      </header>

      {groupByMonth(FUNDING_ROUNDS).map((group) => (
        <div key={group.month} className="space-y-3">
          <h2 className="text-lg font-semibold text-gray-900">
            <span className="copy-tr">{formatDate(`${group.month}-01`, "tr-TR", false)}</span>
            <span className="copy-en">{formatDate(`${group.month}-01`, "en-US", false)}</span>
          </h2>
          <ul className="space-y-3">
            {group.rounds.map((round) => (
              <FundingCard key={`${round.date}-${round.company}`} round={round} />
            ))}
          </ul>
        </div>
      ))}

      <div className="space-y-2">
        <h2 className="text-lg font-semibold text-gray-900">
          <span className="copy-tr">Haberlerde son yatırımlar</span>
          <span className="copy-en">Latest funding news</span>
        </h2>
        <p className="text-sm text-gray-600">
          <span className="copy-tr">
            BÜLTEN&apos;in takip ettiği kaynaklarda yatırım turu geçen en yeni haberler,
            kendiliğinden güncellenir.
          </span>
          <span className="copy-en">
            The newest stories about funding rounds from the sources BÜLTEN follows, updated
            automatically.
          </span>
        </p>
        {news.length === 0 ? (
          <p className="text-sm text-gray-500">
            <span className="copy-tr">Şu an yatırım haberi yok.</span>
            <span className="copy-en">No funding news right now.</span>
          </p>
        ) : (
          <div className="divide-y divide-gray-100">
            {news.map((story) => (
              <StoryCard key={story.id} story={story} />
            ))}
          </div>
        )}
      </div>

      <p className="text-sm text-gray-600">
        <span className="copy-tr">
          Bilgiler şirketlerin ve haber kaynaklarının açıkladığı rakamlardır; yatırım tavsiyesi
          değildir. Değerleme, yatırım sonrası (post-money) şirket değeridir. Avro cinsinden turlar
          avro olarak gösterilir.
        </span>
        <span className="copy-en">
          Figures are as announced by the companies and outlets; this is not investment advice.
          Valuation means post-money valuation. Rounds in euros are shown in euros.
        </span>
      </p>
    </section>
  );
}

function FundingCard({ round }: { round: FundingRound }) {
  const company = round.companySlug ? getCompany(round.companySlug) : undefined;
  return (
    <li className="rounded-xl border border-gray-200 p-4">
      <div className="flex flex-wrap items-start gap-3">
        {company && (
          <Link href={`/sirketler/${company.slug}`} aria-hidden tabIndex={-1}>
            <CompanyBadge company={company} />
          </Link>
        )}
        <div className="min-w-0 flex-1 basis-48">
          <p className="font-semibold text-gray-950">
            {company ? (
              <Link href={`/sirketler/${company.slug}`} className="hover:underline">
                {round.company}
              </Link>
            ) : (
              round.company
            )}
            {round.round && (
              <span className="ml-2 inline-block rounded bg-blue-50 px-1.5 whitespace-nowrap py-0.5 text-xs font-medium text-blue-800">
                <span className="copy-tr">{round.round.tr}</span>
                <span className="copy-en">{round.round.en}</span>
              </span>
            )}
          </p>
          <p className="text-sm text-gray-600">
            <span className="copy-tr">{round.about.tr}</span>
            <span className="copy-en">{round.about.en}</span>
            {" · "}
            <span className="copy-tr">{formatDate(round.date, "tr-TR")}</span>
            <span className="copy-en">{formatDate(round.date, "en-US")}</span>
          </p>
        </div>
        <div className="w-full sm:w-auto sm:text-right">
          <p className="text-xl font-bold text-green-800">
            <span className="copy-tr">
              {formatMoney(round.amount, round.currency, "tr", round.amountAtLeast)}
            </span>
            <span className="copy-en">
              {formatMoney(round.amount, round.currency, "en", round.amountAtLeast)}
            </span>
          </p>
          <p className="text-sm text-gray-600">
            <span className="copy-tr">
              Değerleme:{" "}
              {round.valuation
                ? formatMoney(round.valuation, round.currency, "tr", round.valuationAtLeast)
                : "açıklanmadı"}
            </span>
            <span className="copy-en">
              Valuation:{" "}
              {round.valuation
                ? formatMoney(round.valuation, round.currency, "en", round.valuationAtLeast)
                : "not disclosed"}
            </span>
          </p>
        </div>
      </div>
      <dl className="mt-3 space-y-1 text-sm">
        <div className="flex flex-wrap gap-x-1">
          <dt className="font-medium text-gray-800">
            <span className="copy-tr">Turu yönetenler:</span>
            <span className="copy-en">Led by:</span>
          </dt>
          <dd className="text-gray-700">{round.leads.join(", ")}</dd>
        </div>
        {round.note && (
          <div className="text-gray-700">
            <dd>
              <span className="copy-tr">{round.note.tr}</span>
              <span className="copy-en">{round.note.en}</span>
            </dd>
          </div>
        )}
        <div className="flex flex-wrap gap-x-1">
          <dt className="font-medium text-gray-800">
            <span className="copy-tr">Kaynak:</span>
            <span className="copy-en">Source:</span>
          </dt>
          <dd>
            <a
              href={round.source.url}
              target="_blank"
              rel="noopener noreferrer"
              className="text-blue-700 hover:underline"
            >
              {round.source.label}
            </a>
          </dd>
        </div>
      </dl>
    </li>
  );
}
