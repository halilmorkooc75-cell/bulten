import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { COMPANY_PROFILES_CHECKED, getCompany, tradingViewSymbol } from "@bulten/config/companies";
import { brand } from "@bulten/email-templates";
import { CompanyBadge, CompanyInfobox } from "@/components/site/company-card";
import { CompanyFollow } from "@/components/site/company-follow";
import { CompanySearch } from "@/components/site/company-search";
import { getCurrentMember } from "@/lib/auth/member-session";
import { dayKey, formatLongDate } from "@/components/site/format";
import { NewsStockChart } from "@/components/site/news-stock-chart";
import { SentimentGauge } from "@/components/site/sentiment-gauge";
import { StockChart } from "@/components/site/stock-chart";
import { StoryCard } from "@/components/site/story-card";
import { getDb } from "@/lib/db";
import {
  alignsWithCalendar,
  calendarQuarterOf,
  fiscalPeriodNote,
  fiscalYearEndMonth,
  fiscalYearLabel,
  formatMoney,
  getCompanyFinancials,
  listCompanyReports,
  periodMonthsLabel,
  reportLabel,
  type CompanyFinancialRow,
  type CompanyReportRow,
} from "@/lib/site/companies";
import { siteUrl } from "@/lib/site/request";
import { markNewsDays } from "@/lib/site/news-days";
import { getCompanySentiment } from "@/lib/site/sentiment";
import { getStockChart } from "@/lib/site/stocks";
import { listCompanyNewsMarks, listStoriesMentioning, searchStories } from "@/lib/site/stories";

type Params = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const company = getCompany((await params).slug);
  if (!company) return {};
  return {
    title: `${company.name}: yönetim, yatırımcılar ve bilanço`,
    description: company.summary,
    alternates: { canonical: `/sirketler/${company.slug}` },
    openGraph: {
      title: company.name,
      description: company.summary,
      url: siteUrl(`/sirketler/${company.slug}`),
      siteName: brand.name,
      locale: "tr_TR",
    },
  };
}

function SectionTitle({ children }: { children: React.ReactNode }) {
  return <h2 className="border-b border-gray-200 pb-1 text-xl font-bold text-black">{children}</h2>;
}

const METRICS: { key: keyof CompanyFinancialRow; label: string }[] = [
  { key: "revenue", label: "Gelir" },
  { key: "operatingIncome", label: "Faaliyet kârı" },
  { key: "netIncome", label: "Net kâr" },
  { key: "totalAssets", label: "Toplam varlıklar" },
  { key: "totalLiabilities", label: "Toplam yükümlülükler" },
  { key: "equity", label: "Özkaynaklar" },
  { key: "cash", label: "Nakit ve benzerleri" },
  { key: "epsDiluted", label: "Hisse başı kâr (seyreltilmiş)" },
];

function formatCell(key: keyof CompanyFinancialRow, value: number | null, currency: string) {
  if (key !== "epsDiluted") return formatMoney(value, currency);
  if (value === null) return "—";
  return new Intl.NumberFormat("tr-TR", { style: "currency", currency }).format(value);
}

/** Gelirin yıllara göre tek renkli çubuk grafiği; rakamların tamamı alttaki tabloda. */
function RevenueChart({ rows }: { rows: CompanyFinancialRow[] }) {
  const values = rows.map((r) => r.revenue ?? 0);
  const peak = Math.max(...values, 1);
  const latest = rows[rows.length - 1]!;
  return (
    <figure className="space-y-2">
      <figcaption className="text-sm font-semibold text-gray-700">
        Yıllık gelir ({latest.currency})
      </figcaption>
      <div className="flex h-40 items-end gap-3 border-b border-gray-300 sm:gap-6">
        {rows.map((row, i) => {
          const value = row.revenue ?? 0;
          const isLatest = i === rows.length - 1;
          return (
            <div
              key={row.periodEnd}
              className="group relative flex h-full flex-1 flex-col items-center justify-end"
              title={`${fiscalYearLabel(row)}: ${formatMoney(row.revenue, row.currency)}`}
            >
              {isLatest && (
                <span className="mb-1 whitespace-nowrap text-xs font-semibold text-gray-900">
                  {formatMoney(row.revenue, row.currency)}
                </span>
              )}
              <div
                className="w-full max-w-14 rounded-t bg-blue-600 transition-opacity group-hover:opacity-80"
                style={{ height: `${Math.max(2, (value / peak) * 100)}%` }}
              />
            </div>
          );
        })}
      </div>
      <div className="flex gap-3 sm:gap-6">
        {rows.map((row) => (
          <span key={row.periodEnd} className="flex-1 text-center text-xs text-gray-500">
            {fiscalYearLabel(row)}
          </span>
        ))}
      </div>
    </figure>
  );
}

function Financials({ rows }: { rows: CompanyFinancialRow[] }) {
  const ordered = [...rows].reverse();
  const latest = rows[0]!;
  return (
    <div className="space-y-6">
      <RevenueChart rows={ordered} />
      <div className="overflow-x-auto">
        <table className="w-full min-w-[36rem] text-sm">
          <thead>
            <tr className="border-b border-gray-200 text-left">
              <th className="py-2 pr-3 font-semibold text-gray-700">Mali yıl</th>
              {ordered.map((row) => (
                <th
                  key={row.periodEnd}
                  className="px-2 py-2 text-right font-semibold text-gray-700"
                >
                  {fiscalYearLabel(row)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {METRICS.map((metric) => (
              <tr key={metric.key} className="border-b border-gray-100">
                <th scope="row" className="py-2 pr-3 text-left font-normal text-gray-600">
                  {metric.label}
                </th>
                {ordered.map((row) => {
                  const value = row[metric.key] as number | null;
                  return (
                    <td
                      key={row.periodEnd}
                      className={`whitespace-nowrap px-2 py-2 text-right tabular-nums ${
                        value !== null && value < 0 ? "text-red-700" : "text-gray-900"
                      }`}
                    >
                      {formatCell(metric.key, value, row.currency)}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-gray-500">
        Kaynak: ABD Menkul Kıymetler ve Borsa Komisyonu (SEC) EDGAR, şirketin yıllık{" "}
        {latest.form ?? "10-K"} raporları
        {latest.sourceUrl && (
          <>
            {" "}
            (
            <a href={latest.sourceUrl} target="_blank" rel="noopener" className="underline">
              son rapor
            </a>
            )
          </>
        )}
        . Tutarlar {latest.currency} cinsindendir. Veriler son olarak{" "}
        {formatLongDate(latest.fetchedAt)} tarihinde güncellendi; yatırım tavsiyesi değildir.
      </p>
    </div>
  );
}

function ReportCell({
  slug,
  report,
  lastQuarter = false,
}: {
  slug: string;
  report: CompanyReportRow;
  /** Yıllık rapordan hesaplanan son çeyrek. */
  lastQuarter?: boolean;
}) {
  const annual = report.form.startsWith("10-K") && !lastQuarter;
  const label = reportLabel(report, { quarter4: lastQuarter });
  const note = fiscalPeriodNote(report, { quarter4: lastQuarter });
  const href = `/sirketler/${slug}/rapor/${report.accession}${lastQuarter ? "?ceyrek=son" : ""}`;
  return (
    <div className="space-y-0.5">
      <a
        href={href}
        target="_blank"
        rel="noopener"
        className="inline-flex items-center gap-1 font-semibold text-blue-700 hover:underline"
        title={`${label}${note ? ` · ${note}` : ""}: mali tablolar (PDF)`}
      >
        <span aria-hidden>⬇</span> PDF
      </a>
      <div className="text-xs text-gray-500">
        <span title={`Dönem sonu: ${formatLongDate(new Date(`${report.periodEnd}T00:00:00Z`))}`}>
          {periodMonthsLabel(report.periodEnd, annual ? 12 : 3)}
        </span>{" "}
        ·{" "}
        {lastQuarter ? (
          <span title="Şirketler son çeyrek için ayrı rapor vermez; rakamlar yıllık rapordan hesaplanır">
            10-K&apos;dan
          </span>
        ) : (
          <a
            href={report.documentUrl}
            target="_blank"
            rel="noopener"
            className="hover:underline"
            title="SEC'teki resmi raporun tamamı"
          >
            {report.form}
          </a>
        )}
      </div>
    </div>
  );
}

const CALENDAR_QUARTERS = [
  ["1. çeyrek", "Oca–Mar"],
  ["2. çeyrek", "Nis–Haz"],
  ["3. çeyrek", "Tem–Eyl"],
  ["4. çeyrek", "Eki–Ara"],
] as const;

/**
 * Son 5 yılın raporları takvim yılına ve takvim çeyreğine göre dizilir
 * (Oca–Mar = 1. çeyrek … Eki–Ara = 4. çeyrek); her rapor dönemiyle en çok
 * örtüşen takvim çeyreğine düşer. Mali yılın son çeyreği için şirketler ayrı
 * rapor vermez: o hücre yıllık rapordan hesaplanan PDF'i açar. Yıllık
 * raporun kendisi ayrı "Yıllık" sütunundadır.
 */
function Reports({ slug, reports }: { slug: string; reports: CompanyReportRow[] }) {
  const originals = reports.filter((r) => !r.form.endsWith("/A"));
  const amendments = reports.filter((r) => r.form.endsWith("/A"));
  const placed = originals.map((report) => ({ report, ...calendarQuarterOf(report.periodEnd) }));
  const years = [...new Set(placed.map((p) => p.year))].sort((a, b) => b - a);
  const lastAnnual = originals.find((r) => r.form.startsWith("10-K"));
  const fiscalEnd = lastAnnual ? fiscalYearEndMonth(lastAnnual.periodEnd) : null;
  const aligned = originals.every((r) => alignsWithCalendar(r.periodEnd));
  return (
    <div className="space-y-3">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[42rem] text-sm">
          <thead>
            <tr className="border-b border-gray-200 text-left">
              <th className="py-2 pr-3 font-semibold text-gray-700">Yıl</th>
              {CALENDAR_QUARTERS.map(([label, months]) => (
                <th key={label} className="px-2 py-2 font-semibold text-gray-700">
                  {label}
                  {aligned && (
                    <span className="block text-xs font-normal text-gray-500">{months}</span>
                  )}
                </th>
              ))}
              <th className="border-l border-gray-200 px-2 py-2 font-semibold text-gray-700">
                Yıllık
                <span className="block text-xs font-normal text-gray-500">yıl sonu bilançosu</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {years.map((year) => {
              const inYear = placed.filter((p) => p.year === year);
              const annual = inYear.find((p) => p.report.form.startsWith("10-K"));
              return (
                <tr key={year} className="border-b border-gray-100 align-top">
                  <th scope="row" className="py-2 pr-3 text-left font-semibold text-gray-900">
                    {year}
                  </th>
                  {[1, 2, 3, 4].map((quarter) => {
                    const hit = inYear.find((p) => p.quarter === quarter);
                    return (
                      <td key={quarter} className="px-2 py-2">
                        {hit ? (
                          <ReportCell
                            slug={slug}
                            report={hit.report}
                            lastQuarter={hit.report.form.startsWith("10-K")}
                          />
                        ) : (
                          <span className="text-gray-400">—</span>
                        )}
                      </td>
                    );
                  })}
                  <td className="border-l border-gray-200 px-2 py-2">
                    {annual ? (
                      <ReportCell slug={slug} report={annual.report} />
                    ) : (
                      <span className="text-gray-400">—</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {(fiscalEnd || !aligned) && (
        <p className="text-sm text-gray-600">
          {fiscalEnd && `Bu şirketin mali yılı ${fiscalEnd} ayında biter. `}
          {aligned
            ? "Tablo takvim yılına göre dizildi."
            : "Çeyrekleri takvim çeyrekleriyle birebir örtüşmüyor; her rapor en çok örtüştüğü takvim çeyreğine yerleştirildi ve hücrede gerçekte kapsadığı aylar yazıyor."}{" "}
          PDF&apos;in ipucunda şirketin kendi mali yıl ve çeyrek adı da görünür.
        </p>
      )}
      {amendments.length > 0 && (
        <div className="text-sm">
          <h3 className="font-semibold text-gray-700">Ek ve düzeltme raporları</h3>
          <ul className="mt-1 space-y-1">
            {amendments.map((report) => (
              <li key={report.accession}>
                <a
                  href={`/sirketler/${slug}/rapor/${report.accession}`}
                  target="_blank"
                  rel="noopener"
                  className="text-blue-700 hover:underline"
                >
                  {reportLabel(report)}
                </a>{" "}
                <span className="text-gray-500">({report.form})</span>
              </li>
            ))}
          </ul>
        </div>
      )}
      <p className="text-xs text-gray-500">
        Her PDF, şirketin o dönem için ABD SEC&apos;e verdiği rapordaki mali tabloların tamamıdır
        (bilanço, gelir tablosu, kapsamlı gelir, özkaynak değişimi, nakit akışı); özetlenmemiştir.
        Şirketler mali yılın son çeyreği için ayrı rapor vermez; &quot;10-K&apos;dan&quot; yazan
        hücrenin rakamları yıllık rapordan (12 aylık − 9 aylık) hesaplanır. &quot;Yıllık&quot;
        sütunu yıl sonu bilançosu ve yılın tamamının gelir tablosuyla yıllık raporun kendisidir.
        &quot;10-Q / 10-K&quot; bağlantısı resmi raporun tamamını açar. Yatırım tavsiyesi değildir.
      </p>
    </div>
  );
}

export default async function CompanyPage({
  params,
  searchParams,
}: Params & { searchParams: Promise<{ takip?: string; ara?: string }> }) {
  await connection();
  const company = getCompany((await params).slug);
  if (!company) notFound();
  const [member, { takip, ara }] = await Promise.all([getCurrentMember(), searchParams]);
  const query = (ara ?? "").trim().slice(0, 200);

  const db = getDb();
  const hasStock = company.status === "public" && !!company.ticker;
  const yearAgo = new Date(Date.now() - 370 * 24 * 60 * 60 * 1000);
  const [financials, reports, news, stock, found, yearChart, newsMarks, sentiment] =
    await Promise.all([
      company.secCik ? getCompanyFinancials(db, company.slug) : Promise.resolve([]),
      company.secCik ? listCompanyReports(db, company.slug) : Promise.resolve([]),
      listStoriesMentioning(db, company.aliases, 6),
      hasStock ? getStockChart(company.ticker!) : Promise.resolve(null),
      query ? searchStories(db, query, 20, { aliases: company.aliases }) : Promise.resolve(null),
      hasStock ? getStockChart(company.ticker!, "1y") : Promise.resolve(null),
      hasStock ? listCompanyNewsMarks(db, company.aliases, yearAgo) : Promise.resolve([]),
      getCompanySentiment(db, company.aliases),
    ]);
  const newsDays = yearChart ? markNewsDays(yearChart.points, newsMarks) : [];
  const latestWithEps = financials.find((row) => row.epsDiluted !== null);

  return (
    <div className="page-wide grid gap-10 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <article className="min-w-0 space-y-10">
        <header className="flex items-center gap-4">
          <CompanyBadge company={company} size="lg" />
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-black">{company.name}</h1>
            <p className="text-gray-500">{company.sector}</p>
          </div>
        </header>
        <CompanyFollow company={company} member={member} notice={takip} />

        <div className="lg:hidden">
          <CompanyInfobox company={company} />
        </div>

        {hasStock && (
          <section className="space-y-3">
            <SectionTitle>Hisse fiyatı</SectionTitle>
            {stock ? (
              <StockChart
                slug={company.slug}
                initial={stock}
                eps={latestWithEps?.epsDiluted ?? null}
                epsCurrency={latestWithEps?.currency ?? null}
                epsLabel={latestWithEps ? fiscalYearLabel(latestWithEps) : null}
                tradingViewSymbol={tradingViewSymbol(company)}
              />
            ) : (
              <p className="text-gray-600">
                Fiyat verisi şu an alınamadı; birazdan yeniden deneyin.
              </p>
            )}
            <p className="text-xs text-gray-500">
              Grafik TradingView&apos;dan yüklenir; ücretsiz sürümde ABD borsaları 15 dakika
              gecikmelidir. Fiyat kartları ve F/K Yahoo Finance verisiyle dakikada bir güncellenir.
              F/K oranı, güncel fiyatın son mali yılın hisse başı kârına bölünmesiyle hesaplanır.
              Yatırım tavsiyesi değildir.
            </p>
          </section>
        )}

        {hasStock && yearChart && (
          <section className="space-y-3">
            <SectionTitle>Haberler ve hisse fiyatı</SectionTitle>
            <p className="text-sm text-gray-600">
              {company.name} ile ilgili haber çıkan günler grafikte işaretli. Bir noktaya basınca o
              günün haberleri ve hissenin o günkü değişimi görünür.
            </p>
            <NewsStockChart
              ticker={yearChart.ticker}
              currency={yearChart.currency}
              points={yearChart.points}
              days={newsDays}
            />
            <p className="text-xs text-gray-500">
              Günlük kapanış fiyatları Yahoo Finance verisidir. Borsa kapandıktan sonra ya da hafta
              sonu çıkan haber, bir sonraki işlem gününe işaretlenir. Haberle fiyat hareketi
              arasında bir bağ olduğu anlamına gelmez; yatırım tavsiyesi değildir.
            </p>
          </section>
        )}

        <section className="space-y-3" id="haber-havasi">
          <SectionTitle>Haber havası</SectionTitle>
          <SentimentGauge companyName={company.name} days={sentiment} today={dayKey(new Date())} />
        </section>

        <section className="space-y-3">
          <SectionTitle>Hakkında</SectionTitle>
          {company.bio.map((paragraph, i) => (
            <p key={i} className="text-gray-800">
              {paragraph}
            </p>
          ))}
          <CompanySearch slug={company.slug} companyName={company.name} initialQuery={query}>
            {found && (
              <div className="space-y-2">
                <h3 className="text-sm font-semibold text-gray-700">
                  Sitedeki haberler: &quot;{query}&quot;{" "}
                  {found.length > 0 ? `(${found.length} sonuç)` : ""}
                </h3>
                {found.length === 0 ? (
                  <p className="text-sm text-gray-600">
                    Sitemizde {company.name} ile ilgili bu konuda haber bulunamadı. Tüm haberlerde
                    aramak için{" "}
                    <Link href={`/ara?q=${encodeURIComponent(query)}`} className="underline">
                      genel aramayı
                    </Link>{" "}
                    deneyin ya da yukarıdaki &quot;Yapay zekâya sor&quot; düğmesine basın.
                  </p>
                ) : (
                  <div className="divide-y divide-gray-200">
                    {found.map((story) => (
                      <StoryCard key={story.id} story={story} />
                    ))}
                  </div>
                )}
              </div>
            )}
          </CompanySearch>
        </section>

        <section className="space-y-3">
          <SectionTitle>Yönetim kadrosu</SectionTitle>
          <ul className="grid gap-3 sm:grid-cols-2">
            {company.leadership.map((person) => (
              <li key={person.name} className="rounded-lg bg-gray-50 p-3 ring-1 ring-gray-200">
                <span className="block font-semibold text-black">{person.name}</span>
                <span className="block text-sm text-gray-600">{person.role}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="space-y-3">
          <SectionTitle>Yatırımcılar ve ortaklık yapısı</SectionTitle>
          {company.funding && <p className="text-gray-800">{company.funding}</p>}
          <ul className="list-disc space-y-1 pl-5 text-gray-800">
            {company.investors.map((investor) => (
              <li key={investor.name}>
                <span className="font-medium">{investor.name}</span>
                {investor.note && <span className="text-gray-600"> · {investor.note}</span>}
              </li>
            ))}
          </ul>
        </section>

        <section className="space-y-3">
          <SectionTitle>Hedefler</SectionTitle>
          <ul className="list-disc space-y-1 pl-5 text-gray-800">
            {company.goals.map((goal) => (
              <li key={goal}>{goal}</li>
            ))}
          </ul>
        </section>

        <section className="space-y-3">
          <SectionTitle>Öne çıkan yapay zekâ ürünleri</SectionTitle>
          <ul className="flex flex-wrap gap-2">
            {company.aiProducts.map((product) => (
              <li
                key={product}
                className="rounded-full bg-gray-100 px-3 py-1 text-sm text-gray-800"
              >
                {product}
              </li>
            ))}
          </ul>
        </section>

        <section className="space-y-4">
          <SectionTitle>Bilanço: son 5 yıl</SectionTitle>
          {financials.length > 0 ? (
            <Financials rows={financials} />
          ) : company.status === "public" ? (
            <p className="text-gray-600">
              Henüz yıllık bilanço yok. Şirketin ABD SEC&apos;e vereceği ilk yıllık rapor (10-K)
              yayımlandığında rakamlar burada kendiliğinden görünecek.
            </p>
          ) : (
            <p className="text-gray-600">
              {company.name} halka açık bir şirket değil; mali tablolarını kamuya açıklamak zorunda
              değil. Bilinen finansman bilgileri yukarıdaki yatırımcılar bölümünde.
            </p>
          )}
        </section>

        {company.status === "public" && (
          <section className="space-y-4">
            <SectionTitle>Çeyreklik bilançolar: son 5 yıl</SectionTitle>
            {reports.length > 0 ? (
              <Reports slug={company.slug} reports={reports} />
            ) : (
              <p className="text-gray-600">
                {company.secCik && !["tsmc", "asml", "baidu"].includes(company.slug)
                  ? `${company.name} raporları hazırlanıyor ya da şirket henüz SEC'e çeyreklik rapor vermedi; birazdan burada görünecek.`
                  : `${company.name} ABD dışı bir şirket; çeyrek sonuçlarını SEC'e 10-Q formatında vermediği için burada listelenemiyor.`}
              </p>
            )}
          </section>
        )}

        <section className="space-y-2">
          <SectionTitle>{company.name} ile ilgili son haberler</SectionTitle>
          {news.length === 0 ? (
            <p className="text-gray-600">Henüz bu şirketle ilgili haber yok.</p>
          ) : (
            <div className="divide-y divide-gray-100">
              {news.map((story) => (
                <StoryCard key={story.id} story={story} />
              ))}
            </div>
          )}
        </section>

        <p className="text-xs text-gray-500">
          Yönetim, yatırımcı ve hedef bilgileri {brand.name} editörlerince kamuya açık kaynaklardan
          derlenmiştir (son kontrol: {formatLongDate(new Date(COMPANY_PROFILES_CHECKED))}
          ). Hata görürseniz bize bildirin.
        </p>
        <Link href="/sirketler" className="inline-block text-sm text-gray-600 hover:underline">
          ← Tüm şirketler
        </Link>
      </article>
      <aside className="hidden lg:block">
        <div className="sticky top-6">
          <CompanyInfobox company={company} />
        </div>
      </aside>
    </div>
  );
}
