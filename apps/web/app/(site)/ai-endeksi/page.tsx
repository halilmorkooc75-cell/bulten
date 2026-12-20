import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { COMPANIES } from "@bulten/config/companies";
import { CompanyBadge } from "@/components/site/company-card";
import {
  AI_INDEX_BASE_VALUE,
  AI_INDEX_RANGES,
  DEFAULT_AI_INDEX_RANGE,
  getAiIndex,
  isAiIndexRange,
  sliceIndexRange,
  type AiIndexRange,
  type IndexPoint,
} from "@/lib/site/ai-index";

export const metadata: Metadata = {
  title: "BÜLTEN AI endeksi",
  description:
    "Halka açık yapay zekâ şirketlerinin hisselerinden oluşan eşit ağırlıklı BÜLTEN AI endeksi: günlük değişim, grafik ve endeksteki hisseler.",
  alternates: { canonical: "/ai-endeksi" },
};

const PUBLIC_COMPANIES = COMPANIES.filter((c) => c.status === "public" && c.ticker);

function formatNumber(value: number, digits = 2): string {
  return value.toLocaleString("tr-TR", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

function formatPercent(change: number | null): string {
  if (change === null) return "—";
  const sign = change > 0 ? "+" : change < 0 ? "−" : "";
  return `${sign}%${formatNumber(Math.abs(change))}`;
}

function formatPoints(change: number | null): string {
  if (change === null) return "—";
  const sign = change > 0 ? "+" : change < 0 ? "−" : "";
  return `${sign}${formatNumber(Math.abs(change))}`;
}

function changeClass(change: number | null): string {
  if (change === null || change === 0) return "text-gray-600";
  return change > 0 ? "text-green-800" : "text-red-700";
}

function formatDate(date: string, withYear = true): string {
  return new Intl.DateTimeFormat("tr-TR", {
    timeZone: "UTC",
    day: "numeric",
    month: "long",
    ...(withYear ? { year: "numeric" } : {}),
  }).format(new Date(`${date}T00:00:00Z`));
}

function formatPrice(price: number): string {
  return new Intl.NumberFormat("tr-TR", { style: "currency", currency: "USD" }).format(price);
}

/** Endeks grafiği: sunucuda çizilen sade bir SVG çizgisi. */
function IndexChart({
  points,
  width,
  height,
  className,
}: {
  points: IndexPoint[];
  width: number;
  height: number;
  className: string;
}) {
  if (points.length < 2) {
    return <p className="text-sm text-gray-600">Bu dönem için yeterli veri yok.</p>;
  }
  const pad = { top: 12, right: 16, bottom: 28, left: width < 500 ? 44 : 56 };
  const values = points.map((p) => p.value);
  let min = Math.min(...values);
  let max = Math.max(...values);
  const margin = Math.max((max - min) * 0.08, max * 0.005);
  min -= margin;
  max += margin;
  const x = (i: number) => pad.left + (i / (points.length - 1)) * (width - pad.left - pad.right);
  const y = (v: number) => pad.top + ((max - v) / (max - min)) * (height - pad.top - pad.bottom);
  const line = points.map((p, i) => `${x(i).toFixed(1)},${y(p.value).toFixed(1)}`).join(" ");
  const area = `${x(0)},${height - pad.bottom} ${line} ${x(points.length - 1)},${height - pad.bottom}`;
  const ticks = [0, 1, 2, 3].map((k) => min + ((max - min) * (k + 0.5)) / 4);
  const dateTicks = [0, Math.floor((points.length - 1) / 2), points.length - 1];
  const up = points.at(-1)!.value >= points[0]!.value;
  const stroke = up ? "stroke-green-700" : "stroke-red-700";
  const fill = up ? "fill-green-700/10" : "fill-red-700/10";
  const showBase = AI_INDEX_BASE_VALUE > min && AI_INDEX_BASE_VALUE < max;

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label={`Endeks ${formatDate(points[0]!.date)} tarihinde ${formatNumber(points[0]!.value)}, ${formatDate(points.at(-1)!.date)} tarihinde ${formatNumber(points.at(-1)!.value)} puan.`}
      className={`h-auto w-full ${className}`}
    >
      {ticks.map((t) => (
        <g key={t}>
          <line
            x1={pad.left}
            x2={width - pad.right}
            y1={y(t)}
            y2={y(t)}
            className="stroke-gray-200"
            strokeWidth={1}
          />
          <text
            x={pad.left - 8}
            y={y(t) + 4}
            textAnchor="end"
            className="fill-gray-500 text-[11px] tabular-nums"
          >
            {formatNumber(t, 0)}
          </text>
        </g>
      ))}
      {showBase && (
        <line
          x1={pad.left}
          x2={width - pad.right}
          y1={y(AI_INDEX_BASE_VALUE)}
          y2={y(AI_INDEX_BASE_VALUE)}
          className="stroke-gray-400"
          strokeDasharray="4 4"
          strokeWidth={1}
        />
      )}
      <polygon points={area} className={fill} />
      <polyline
        points={line}
        fill="none"
        className={stroke}
        strokeWidth={2}
        strokeLinejoin="round"
      />
      {dateTicks.map((i, k) => (
        <text
          key={`${i}-${k}`}
          x={x(i)}
          y={height - 8}
          textAnchor={k === 0 ? "start" : k === 2 ? "end" : "middle"}
          className="fill-gray-500 text-[11px]"
        >
          {formatDate(points[i]!.date, k !== 1)}
        </text>
      ))}
    </svg>
  );
}

export default async function AiIndexPage({
  searchParams,
}: {
  searchParams: Promise<{ donem?: string }>;
}) {
  await connection();
  const requested = (await searchParams).donem;
  const range: AiIndexRange = isAiIndexRange(requested) ? requested : DEFAULT_AI_INDEX_RANGE;
  const index = await getAiIndex(PUBLIC_COMPANIES.map((c) => c.ticker!));

  const visible = index ? sliceIndexRange(index.points, range) : [];
  const rangeChange =
    visible.length > 1 ? (visible.at(-1)!.value / visible[0]!.value - 1) * 100 : null;
  const sinceBase = index ? (index.value / AI_INDEX_BASE_VALUE - 1) * 100 : null;
  const rows = index
    ? PUBLIC_COMPANIES.map((company) => ({
        company,
        component: index.components.find((c) => c.ticker === company.ticker) ?? null,
      })).sort((a, b) => (b.component?.change ?? -Infinity) - (a.component?.change ?? -Infinity))
    : [];
  const counted = rows.filter((r) => r.component?.change != null).length;

  return (
    <div className="page-wide space-y-8">
      <header className="space-y-2">
        <h1 className="text-3xl font-bold tracking-tight text-black">BÜLTEN AI endeksi</h1>
        <p className="max-w-2xl text-gray-600">
          Sitedeki halka açık yapay zekâ şirketlerinin hisselerinden oluşan, eşit ağırlıklı bir
          gösterge. 31 Aralık 2025 kapanışı {formatNumber(AI_INDEX_BASE_VALUE, 0)} puan kabul
          edilir; endeks her işlem günü, hisselerin günlük değişimlerinin ortalaması kadar hareket
          eder.
        </p>
      </header>

      {!index ? (
        <p className="rounded-lg bg-gray-50 p-4 text-sm text-gray-600 ring-1 ring-gray-200">
          Hisse verilerine şu an ulaşılamadı; endeks birkaç dakika sonra yeniden hesaplanacak.
        </p>
      ) : (
        <>
          <section className="flex flex-wrap items-end gap-x-8 gap-y-3">
            <div>
              <p className="text-sm text-gray-600">{formatDate(index.lastDate)} itibarıyla</p>
              <p className="text-5xl font-bold tracking-tight text-black tabular-nums">
                {formatNumber(index.value)}
              </p>
            </div>
            <div className="pb-1">
              <p className={`text-2xl font-bold tabular-nums ${changeClass(index.changePercent)}`}>
                {formatPercent(index.changePercent)}
                <span className="ml-2 text-base font-semibold">
                  ({formatPoints(index.change)} puan)
                </span>
              </p>
              <p className="text-sm text-gray-600">önceki işlem gününe göre</p>
            </div>
            <div className="pb-1">
              <p className={`text-lg font-semibold tabular-nums ${changeClass(sinceBase)}`}>
                {formatPercent(sinceBase)}
              </p>
              <p className="text-sm text-gray-600">31 Aralık 2025&apos;ten beri</p>
            </div>
          </section>

          <section className="space-y-3 rounded-lg bg-white p-4 ring-1 ring-gray-200">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <nav
                aria-label="Dönem"
                className="flex flex-wrap gap-1 rounded-lg bg-gray-100 p-1 text-sm"
              >
                {(Object.keys(AI_INDEX_RANGES) as AiIndexRange[]).map((key) => (
                  <Link
                    key={key}
                    href={
                      key === DEFAULT_AI_INDEX_RANGE ? "/ai-endeksi" : `/ai-endeksi?donem=${key}`
                    }
                    aria-current={key === range ? "page" : undefined}
                    className={`rounded-md px-3 py-1.5 font-semibold ${
                      key === range
                        ? "bg-white text-black shadow-sm ring-1 ring-gray-200"
                        : "text-gray-600 hover:text-gray-950"
                    }`}
                  >
                    {AI_INDEX_RANGES[key].label}
                  </Link>
                ))}
              </nav>
              <p className="text-sm text-gray-600">
                Bu dönemde{" "}
                <span className={`font-semibold tabular-nums ${changeClass(rangeChange)}`}>
                  {formatPercent(rangeChange)}
                </span>
              </p>
            </div>
            <IndexChart points={visible} width={800} height={280} className="hidden sm:block" />
            <IndexChart points={visible} width={360} height={220} className="sm:hidden" />
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-bold text-black">Endeksteki hisseler</h2>
            <p className="text-sm text-gray-600">
              Her hissenin ağırlığı eşittir. &quot;Katkı&quot;, hissenin son işlem günündeki
              değişimin endekse kaç puan yansıdığını gösterir.
              {counted > 0 && <> Son gün {counted} hisse hesaba katıldı.</>}
            </p>
            <div className="overflow-x-auto rounded-lg ring-1 ring-gray-200">
              <table className="w-full text-sm">
                <thead className="bg-gray-50 text-left text-gray-600">
                  <tr>
                    <th className="px-3 py-2 font-semibold">Şirket</th>
                    <th className="px-3 py-2 text-right font-semibold">Fiyat</th>
                    <th className="px-3 py-2 text-right font-semibold">Günlük</th>
                    <th className="hidden px-3 py-2 text-right font-semibold sm:table-cell">
                      Katkı (puan)
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200 bg-white">
                  {rows.map(({ company, component }) => (
                    <tr key={company.slug}>
                      <td className="px-3 py-2">
                        <Link
                          href={`/sirketler/${company.slug}`}
                          className="flex items-center gap-2 hover:underline"
                        >
                          <CompanyBadge company={company} />
                          <span>
                            <span className="block font-semibold text-black">{company.ticker}</span>
                            <span className="block text-xs text-gray-600">{company.name}</span>
                          </span>
                        </Link>
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums">
                        {component?.price != null ? formatPrice(component.price) : "—"}
                      </td>
                      <td
                        className={`px-3 py-2 text-right font-semibold tabular-nums ${changeClass(component?.change ?? null)}`}
                      >
                        {formatPercent(component?.change ?? null)}
                      </td>
                      <td
                        className={`hidden px-3 py-2 text-right tabular-nums sm:table-cell ${changeClass(component?.contribution ?? null)}`}
                      >
                        {formatPoints(component?.contribution ?? null)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="text-sm">
              <Link href="/hisse-panosu" className="font-semibold text-blue-700 hover:underline">
                Haftalık ve aylık değişimler için: AI hisse panosu →
              </Link>
            </p>
          </section>
        </>
      )}

      <aside className="space-y-1 rounded-lg bg-gray-50 p-4 text-xs text-gray-600 ring-1 ring-gray-200">
        <p>
          BÜLTEN AI endeksi yalnızca bilgi amaçlı, BÜLTEN tarafından hesaplanan bir göstergedir;
          resmî bir borsa endeksi değildir ve bir yatırım ürünü olarak sunulmaz. Fiyatlar Yahoo
          Finance&apos;ten alınır, borsaya göre yaklaşık 15 dakika gecikmelidir ve sayfa en çok 2
          dakikada bir yenilenir. Temettüler hesaba katılmaz. Sonradan halka arz olan şirketler (ör.
          Anthropic) ikinci işlem gününden itibaren endekse girer.
        </p>
        <p className="font-semibold">
          Buradaki bilgiler yatırım tavsiyesi değildir; alım satım kararlarınızı bu sayfaya
          dayanarak vermeyin.
        </p>
      </aside>
    </div>
  );
}
