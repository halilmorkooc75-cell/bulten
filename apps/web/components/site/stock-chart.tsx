"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import {
  STOCK_RANGES,
  priceEarnings,
  type StockChart as StockChartData,
  type StockRange,
} from "@/lib/site/stocks";
import { TradingViewChart } from "./tradingview-chart";

const W = 640;
const H = 220;
const PAD = { top: 12, right: 8, bottom: 8, left: 8 };
/** Gün içi aralıkta veri bu sıklıkla yenilenir (sekme görünürken). */
const LIVE_REFRESH_MS = 60_000;

const priceFormat = (currency: string) =>
  new Intl.NumberFormat("tr-TR", {
    style: "currency",
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
const ratioFormat = new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 1 });
const percentFormat = new Intl.NumberFormat("tr-TR", {
  signDisplay: "always",
  maximumFractionDigits: 2,
  minimumFractionDigits: 2,
});

function formatPointTime(t: number, range: StockRange) {
  const intraday = range === "1g" || range === "5g";
  return new Intl.DateTimeFormat("tr-TR", {
    day: "numeric",
    month: "short",
    ...(range === "5y" || range === "1y" ? { year: "numeric" } : {}),
    ...(intraday ? { hour: "2-digit", minute: "2-digit" } : {}),
    timeZone: "Europe/Istanbul",
  }).format(new Date(t));
}

type Props = {
  slug: string;
  initial: StockChartData;
  eps: number | null;
  epsCurrency: string | null;
  epsLabel: string | null;
  /** Verilirse grafik TradingView aracıyla çizilir; fiyat kartları yine güncellenir. */
  tradingViewSymbol?: string | null;
};

export function StockChart({
  slug,
  initial,
  eps,
  epsCurrency,
  epsLabel,
  tradingViewSymbol,
}: Props) {
  const [chart, setChart] = useState(initial);
  const [range, setRange] = useState<StockRange>(initial.range);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const [hover, setHover] = useState<number | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const gradientId = useId();

  async function load(next: StockRange, quiet = false) {
    if (!quiet) setLoading(true);
    try {
      const response = await fetch(`/api/hisse/${slug}?aralik=${next}`);
      if (!response.ok) throw new Error(String(response.status));
      setChart((await response.json()) as StockChartData);
      setFailed(false);
    } catch {
      if (!quiet) setFailed(true);
    } finally {
      if (!quiet) setLoading(false);
    }
  }

  // Seçilen aralığın verisini getir (ilk aralık sunucudan hazır geldi).
  useEffect(() => {
    if (range !== chart.range) void load(range);
  }, [range]);

  // Gün içi grafikte fiyat dakikada bir kendiliğinden yenilenir.
  useEffect(() => {
    if (range !== "1g") return;
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") void load("1g", true);
    }, LIVE_REFRESH_MS);
    return () => clearInterval(timer);
  }, [range]);

  const points = chart.points;
  const geometry = useMemo(() => {
    if (points.length < 2) return null;
    const values = points.map((p) => p.c);
    const min = Math.min(...values);
    const max = Math.max(...values);
    const span = max - min || 1;
    const x = (i: number) => PAD.left + (i / (points.length - 1)) * (W - PAD.left - PAD.right);
    const y = (v: number) => PAD.top + (1 - (v - min) / span) * (H - PAD.top - PAD.bottom);
    const line = points.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(p.c).toFixed(1)}`);
    const area = `${line.join("")}L${x(points.length - 1).toFixed(1)},${H}L${x(0).toFixed(1)},${H}Z`;
    return { x, y, min, max, path: line.join(""), area };
  }, [points]);

  const money = priceFormat(chart.currency);
  const base = chart.range === "1g" ? chart.previousClose : (points[0]?.c ?? null);
  const change = base ? chart.price - base : null;
  const changePct = base && change !== null ? (change / base) * 100 : null;
  const up = (change ?? 0) >= 0;
  const pe = priceEarnings(chart.price, chart.currency, eps, epsCurrency);

  function onMove(event: React.PointerEvent<SVGSVGElement>) {
    const svg = svgRef.current;
    if (!svg || points.length < 2) return;
    const rect = svg.getBoundingClientRect();
    const ratio = (event.clientX - rect.left) / rect.width;
    const index = Math.round(ratio * (points.length - 1));
    setHover(Math.max(0, Math.min(points.length - 1, index)));
  }

  const hovered = hover !== null ? points[hover] : null;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm text-gray-500">
            {chart.ticker} · {chart.exchange}
          </p>
          <p className="text-3xl font-bold tabular-nums text-black">{money.format(chart.price)}</p>
          {change !== null && changePct !== null && (
            <p
              className={`text-sm font-semibold tabular-nums ${up ? "text-green-800" : "text-red-700"}`}
            >
              <span aria-hidden="true">{up ? "▲" : "▼"}</span> {money.format(Math.abs(change))} (
              {percentFormat.format(changePct)}%){" "}
              <span className="font-normal text-gray-500">
                {chart.range === "1g" ? "bugün" : `son ${STOCK_RANGES[chart.range].label}`}
              </span>
            </p>
          )}
        </div>
        {!tradingViewSymbol && (
          <div role="group" aria-label="Grafik aralığı" className="flex gap-1">
            {(Object.keys(STOCK_RANGES) as StockRange[]).map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => setRange(key)}
                aria-pressed={range === key}
                className={`rounded-md px-2.5 py-1 text-xs font-semibold ${
                  range === key
                    ? "bg-blue-600 text-white"
                    : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                }`}
              >
                {STOCK_RANGES[key].label}
              </button>
            ))}
          </div>
        )}
      </div>

      {tradingViewSymbol ? (
        <TradingViewChart symbol={tradingViewSymbol} />
      ) : (
        <div className={`relative transition-opacity ${loading ? "opacity-50" : ""}`}>
          {geometry ? (
            <svg
              ref={svgRef}
              viewBox={`0 0 ${W} ${H}`}
              className="h-56 w-full touch-none select-none"
              preserveAspectRatio="none"
              role="img"
              aria-label={`${chart.ticker} hisse fiyatı grafiği, son ${STOCK_RANGES[chart.range].label}`}
              onPointerMove={onMove}
              onPointerDown={onMove}
              onPointerLeave={() => setHover(null)}
            >
              <defs>
                <linearGradient id={gradientId} x1="0" x2="0" y1="0" y2="1">
                  <stop offset="0%" stopColor="var(--color-blue-600)" stopOpacity="0.18" />
                  <stop offset="100%" stopColor="var(--color-blue-600)" stopOpacity="0" />
                </linearGradient>
              </defs>
              {chart.range === "1g" && chart.previousClose && (
                <line
                  x1={0}
                  x2={W}
                  y1={geometry.y(chart.previousClose)}
                  y2={geometry.y(chart.previousClose)}
                  stroke="var(--color-gray-400)"
                  strokeDasharray="4 4"
                  strokeWidth={1}
                  vectorEffect="non-scaling-stroke"
                />
              )}
              <path d={geometry.area} fill={`url(#${gradientId})`} />
              <path
                d={geometry.path}
                fill="none"
                stroke="var(--color-blue-600)"
                strokeWidth={2}
                strokeLinejoin="round"
                vectorEffect="non-scaling-stroke"
              />
              {hover !== null && hovered && (
                <>
                  <line
                    x1={geometry.x(hover)}
                    x2={geometry.x(hover)}
                    y1={0}
                    y2={H}
                    stroke="var(--color-gray-400)"
                    strokeWidth={1}
                    vectorEffect="non-scaling-stroke"
                  />
                  <circle
                    cx={geometry.x(hover)}
                    cy={geometry.y(hovered.c)}
                    r={4}
                    fill="var(--color-blue-600)"
                    stroke="var(--color-white)"
                    strokeWidth={2}
                    vectorEffect="non-scaling-stroke"
                  />
                </>
              )}
            </svg>
          ) : (
            <p className="py-16 text-center text-sm text-gray-500">Bu aralık için veri yok.</p>
          )}
          {hovered && hover !== null && (
            <div
              className="pointer-events-none absolute top-0 -translate-x-1/2 rounded-md bg-gray-900 px-2 py-1 text-xs whitespace-nowrap text-white shadow"
              style={{ left: `${(hover / Math.max(1, points.length - 1)) * 100}%` }}
            >
              <span className="font-semibold tabular-nums">{money.format(hovered.c)}</span>
              <span className="ml-1 opacity-80">{formatPointTime(hovered.t, chart.range)}</span>
            </div>
          )}
          {geometry && (
            <div className="flex justify-between text-xs text-gray-500 tabular-nums">
              <span>En düşük {money.format(geometry.min)}</span>
              <span>En yüksek {money.format(geometry.max)}</span>
            </div>
          )}
        </div>
      )}

      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <div className="rounded-lg bg-gray-50 p-3 ring-1 ring-gray-200">
          <dt className="text-xs text-gray-500">F/K oranı</dt>
          <dd className="text-xl font-bold tabular-nums text-black">
            {pe.value !== null ? ratioFormat.format(pe.value) : "—"}
          </dd>
          <dd className="text-xs text-gray-500">
            {pe.value !== null
              ? `${epsLabel ?? "son mali yıl"} kârına göre`
              : pe.reason === "loss"
                ? "Şirket son yıl zarar etti"
                : pe.reason === "currency"
                  ? "Rapor farklı para biriminde"
                  : "Kâr verisi bekleniyor"}
          </dd>
        </div>
        <div className="rounded-lg bg-gray-50 p-3 ring-1 ring-gray-200">
          <dt className="text-xs text-gray-500">Hisse başı kâr</dt>
          <dd className="text-xl font-bold tabular-nums text-black">
            {eps !== null && epsCurrency ? priceFormat(epsCurrency).format(eps) : "—"}
          </dd>
          <dd className="text-xs text-gray-500">{epsLabel ? `${epsLabel}, seyreltilmiş` : ""}</dd>
        </div>
        <div className="col-span-2 rounded-lg bg-gray-50 p-3 ring-1 ring-gray-200 sm:col-span-1">
          <dt className="text-xs text-gray-500">Son işlem</dt>
          <dd className="text-sm font-semibold text-black">
            {formatPointTime(chart.marketTime, "1g")}
          </dd>
          <dd className="text-xs text-gray-500">
            {range === "1g" ? "Dakikada bir yenilenir" : "Türkiye saatiyle"}
          </dd>
        </div>
      </dl>
      {failed && <p className="text-sm text-red-700">Fiyat verisi şu an alınamadı.</p>}
    </div>
  );
}
