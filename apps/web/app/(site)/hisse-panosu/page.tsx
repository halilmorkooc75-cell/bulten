import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { COMPANIES } from "@bulten/config/companies";
import { CompanyBadge } from "@/components/site/company-card";
import {
  BOARD_PERIODS,
  DEFAULT_BOARD_PERIOD,
  getStockBoard,
  heatColor,
  isBoardPeriod,
  type BoardPeriod,
} from "@/lib/site/stocks";

export const metadata: Metadata = {
  title: "AI hisse panosu",
  description:
    "Yapay zekâ şirketlerinin hisselerindeki günlük, haftalık ve aylık değişim tek sayfada, renkli ısı haritasıyla.",
  alternates: { canonical: "/hisse-panosu" },
};

const PUBLIC_COMPANIES = COMPANIES.filter((c) => c.status === "public" && c.ticker);

function formatChange(change: number | null): string {
  if (change === null) return "Veri yok";
  const sign = change > 0 ? "+" : change < 0 ? "−" : "";
  return `${sign}%${Math.abs(change).toLocaleString("tr-TR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatPrice(price: number, currency: string): string {
  return new Intl.NumberFormat("tr-TR", { style: "currency", currency }).format(price);
}

export default async function StockBoardPage({
  searchParams,
}: {
  searchParams: Promise<{ donem?: string }>;
}) {
  await connection();
  const requested = (await searchParams).donem;
  const period: BoardPeriod = isBoardPeriod(requested) ? requested : DEFAULT_BOARD_PERIOD;
  const { scale } = BOARD_PERIODS[period];
  const board = await getStockBoard(PUBLIC_COMPANIES.map((c) => c.ticker!));

  const rows = PUBLIC_COMPANIES.map((company) => {
    const entry = board.get(company.ticker!)!;
    return { company, entry, change: entry.changes[period] };
  }).sort((a, b) => (b.change ?? -Infinity) - (a.change ?? -Infinity));

  const known = rows.filter((r) => r.change !== null);
  const up = known.filter((r) => r.change! > 0).length;
  const down = known.filter((r) => r.change! < 0).length;
  const average = known.length ? known.reduce((sum, r) => sum + r.change!, 0) / known.length : null;
  const lastTime = Math.max(0, ...rows.map((r) => r.entry.marketTime ?? 0));
  const lastLabel = lastTime
    ? new Intl.DateTimeFormat("tr-TR", {
        timeZone: "Europe/Istanbul",
        day: "numeric",
        month: "long",
        hour: "2-digit",
        minute: "2-digit",
      }).format(lastTime)
    : null;

  return (
    <div className="page-wide space-y-6">
      <header className="space-y-2">
        <h1 className="text-3xl font-bold tracking-tight text-black">AI hisse panosu</h1>
        <p className="max-w-2xl text-gray-600">
          Sitedeki halka açık yapay zekâ şirketlerinin hisseleri tek bakışta. Yeşil yükselişi,
          kırmızı düşüşü gösterir; renk koyulaştıkça değişim büyür. Bir kutuya tıklayarak şirketin
          grafiğine ve bilançolarına geçebilirsiniz.
        </p>
        <p className="text-sm">
          <Link href="/ai-endeksi" className="font-semibold text-blue-700 hover:underline">
            Bu hisselerin tek bir sayıda özeti: BÜLTEN AI endeksi →
          </Link>
        </p>
      </header>

      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        <nav aria-label="Dönem" className="flex gap-1 rounded-lg bg-gray-100 p-1 text-sm">
          {(Object.keys(BOARD_PERIODS) as BoardPeriod[]).map((key) => (
            <Link
              key={key}
              href={key === DEFAULT_BOARD_PERIOD ? "/hisse-panosu" : `/hisse-panosu?donem=${key}`}
              aria-current={key === period ? "page" : undefined}
              className={`rounded-md px-3 py-1.5 font-semibold ${
                key === period
                  ? "bg-white text-black shadow-sm ring-1 ring-gray-200"
                  : "text-gray-600 hover:text-gray-950"
              }`}
            >
              {BOARD_PERIODS[key].label}
            </Link>
          ))}
        </nav>
        <p className="text-sm text-gray-600">
          <span className="font-semibold text-green-800">{up} yükselen</span>
          {" · "}
          <span className="font-semibold text-red-700">{down} düşen</span>
          {average !== null && (
            <>
              {" · "}ortalama{" "}
              <span className="font-semibold tabular-nums">{formatChange(average)}</span>
            </>
          )}
        </p>
      </div>

      <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
        {rows.map(({ company, entry, change }) => (
          <li key={company.slug}>
            <Link
              href={`/sirketler/${company.slug}`}
              title={`${company.name}: ${formatChange(change)} (${BOARD_PERIODS[period].description})`}
              style={{ backgroundColor: heatColor(change, scale), color: "#fff" }}
              className="flex h-full min-h-28 flex-col justify-between gap-3 rounded-lg p-3 transition hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
            >
              <div className="flex items-center gap-2">
                <CompanyBadge company={company} />
                <div className="min-w-0">
                  <span className="block text-lg leading-tight font-bold">{company.ticker}</span>
                  <span className="block truncate text-xs opacity-90">{company.name}</span>
                </div>
              </div>
              <div className="flex flex-wrap items-end justify-between gap-x-2">
                <span className="text-xl font-bold tabular-nums sm:text-2xl">
                  {formatChange(change)}
                </span>
                {entry.price !== null && (
                  <span className="text-xs tabular-nums opacity-90">
                    {formatPrice(entry.price, entry.currency)}
                  </span>
                )}
              </div>
            </Link>
          </li>
        ))}
      </ul>

      <div className="flex flex-wrap items-center gap-3 text-xs text-gray-600">
        <span className="tabular-nums">{formatChange(-scale)}</span>
        <span
          aria-hidden="true"
          className="h-3 w-48 rounded-full"
          style={{
            background: `linear-gradient(to right, ${heatColor(-scale, scale)}, ${heatColor(0, scale)}, ${heatColor(scale, scale)})`,
          }}
        />
        <span className="tabular-nums">{formatChange(scale)} ve üstü</span>
        <span>· Değişim {BOARD_PERIODS[period].description}.</span>
      </div>

      <aside className="space-y-1 rounded-lg bg-gray-50 p-4 text-xs text-gray-600 ring-1 ring-gray-200">
        <p>
          Fiyatlar Yahoo Finance&apos;ten alınır ve borsaya göre yaklaşık 15 dakika gecikmelidir;
          sayfa en çok 2 dakikada bir yenilenir.
          {lastLabel && <> Son işlem zamanı: {lastLabel} (TSİ).</>} Fiyatlar hissenin işlem gördüğü
          ABD borsasındaki para birimiyle gösterilir.
        </p>
        <p className="font-semibold">
          Buradaki bilgiler yatırım tavsiyesi değildir; alım satım kararlarınızı bu sayfaya
          dayanarak vermeyin.
        </p>
      </aside>
    </div>
  );
}
