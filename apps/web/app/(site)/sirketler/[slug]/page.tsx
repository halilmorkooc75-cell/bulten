import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { COMPANY_PROFILES_CHECKED, getCompany, tradingViewSymbol } from "@bulten/config/companies";
import { brand } from "@bulten/email-templates";
import { CompanyBadge, CompanyInfobox } from "@/components/site/company-card";
import { CompanyFollow } from "@/components/site/company-follow";
import { getCurrentMember } from "@/lib/auth/member-session";
import { formatLongDate } from "@/components/site/format";
import { StockChart } from "@/components/site/stock-chart";
import { StoryCard } from "@/components/site/story-card";
import { getDb } from "@/lib/db";
import {
  fiscalYearLabel,
  formatMoney,
  getCompanyFinancials,
  getCompanyQuarters,
  quarterLabel,
  type CompanyFinancialRow,
  type CompanyQuarterRow,
} from "@/lib/site/companies";
import { siteUrl } from "@/lib/site/request";
import { getStockChart } from "@/lib/site/stocks";
import { listStoriesMentioning } from "@/lib/site/stories";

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

const QUARTER_COLUMNS: { key: keyof CompanyQuarterRow; label: string }[] = [
  { key: "revenue", label: "Gelir" },
  { key: "operatingIncome", label: "Faaliyet kârı" },
  { key: "netIncome", label: "Net kâr" },
  { key: "epsDiluted", label: "Hisse başı kâr" },
];

function Quarters({ slug, rows }: { slug: string; rows: CompanyQuarterRow[] }) {
  const pdfUrl = `/sirketler/${slug}/bilanco.pdf`;
  return (
    <div className="space-y-3">
      <a
        href={pdfUrl}
        target="_blank"
        rel="noopener"
        className="inline-flex items-center gap-2 rounded-md border border-gray-300 px-3 py-1.5 text-sm font-medium text-gray-900 hover:bg-gray-50"
      >
        <span aria-hidden>⬇</span> Tüm çeyrekler (PDF)
      </a>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[36rem] text-sm">
          <thead>
            <tr className="border-b border-gray-200 text-left">
              <th className="py-2 pr-3 font-semibold text-gray-700">Çeyrek</th>
              {QUARTER_COLUMNS.map((column) => (
                <th key={column.key} className="px-2 py-2 text-right font-semibold text-gray-700">
                  {column.label}
                </th>
              ))}
              <th className="py-2 pl-2 text-right font-semibold text-gray-700">Belge</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.periodEnd} className="border-b border-gray-100">
                <th scope="row" className="py-2 pr-3 text-left font-normal text-gray-700">
                  {quarterLabel(row)}
                </th>
                {QUARTER_COLUMNS.map((column) => {
                  const value = row[column.key] as number | null;
                  return (
                    <td
                      key={column.key}
                      className={`whitespace-nowrap px-2 py-2 text-right tabular-nums ${
                        value !== null && value < 0 ? "text-red-700" : "text-gray-900"
                      }`}
                    >
                      {formatCell(column.key as keyof CompanyFinancialRow, value, row.currency)}
                    </td>
                  );
                })}
                <td className="whitespace-nowrap py-2 pl-2 text-right">
                  <a
                    href={`${pdfUrl}?donem=${row.periodEnd}`}
                    target="_blank"
                    rel="noopener"
                    className="font-medium text-blue-700 hover:underline"
                  >
                    PDF
                  </a>
                  {row.sourceUrl && (
                    <>
                      {" · "}
                      <a
                        href={row.sourceUrl}
                        target="_blank"
                        rel="noopener"
                        className="text-gray-600 hover:underline"
                        title="SEC'teki resmi rapor"
                      >
                        SEC
                      </a>
                    </>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-gray-500">
        Kaynak: SEC EDGAR, şirketin 10-Q ve 10-K raporları. 4. çeyrek ayrıca raporlanmadığı için
        yıllık rakamdan ilk üç çeyrek çıkarılarak hesaplanır; o çeyrekte hisse başı kâr boş kalır.
        PDF&apos;ler bu verilerden otomatik hazırlanır; &quot;SEC&quot; bağlantısı şirketin resmi
        raporunu açar. Yatırım tavsiyesi değildir.
      </p>
    </div>
  );
}

export default async function CompanyPage({
  params,
  searchParams,
}: Params & { searchParams: Promise<{ takip?: string }> }) {
  await connection();
  const company = getCompany((await params).slug);
  if (!company) notFound();
  const [member, { takip }] = await Promise.all([getCurrentMember(), searchParams]);

  const db = getDb();
  const hasStock = company.status === "public" && !!company.ticker;
  const [financials, quarters, news, stock] = await Promise.all([
    company.secCik ? getCompanyFinancials(db, company.slug) : Promise.resolve([]),
    company.secCik ? getCompanyQuarters(db, company.slug, 8) : Promise.resolve([]),
    listStoriesMentioning(db, company.aliases, 6),
    hasStock ? getStockChart(company.ticker!) : Promise.resolve(null),
  ]);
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

        <section className="space-y-3">
          <SectionTitle>Hakkında</SectionTitle>
          {company.bio.map((paragraph, i) => (
            <p key={i} className="text-gray-800">
              {paragraph}
            </p>
          ))}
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
            <SectionTitle>Çeyreklik bilanço</SectionTitle>
            {quarters.length > 0 ? (
              <Quarters slug={company.slug} rows={quarters} />
            ) : (
              <p className="text-gray-600">
                {company.name} çeyrek sonuçlarını ABD SEC&apos;e makinece okunabilir biçimde
                vermiyor
                {financials.length === 0 ? " ya da henüz ilk çeyrek raporu yayımlanmadı" : ""}; bu
                yüzden çeyreklik tablo gösterilemiyor.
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
                <StoryCard key={story.id} story={story} showDate />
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
