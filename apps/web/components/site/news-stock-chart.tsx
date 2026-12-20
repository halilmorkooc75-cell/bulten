"use client";

import Link from "next/link";
import { useId, useMemo, useState } from "react";
import type { NewsDay } from "@/lib/site/news-days";
import type { StockPoint } from "@/lib/site/stocks";

const W = 640;
const H = 240;
const PAD = { top: 16, right: 10, bottom: 10, left: 10 };

const WINDOWS = {
  "1a": { label: "1A", months: 1 },
  "3a": { label: "3A", months: 3 },
  "6a": { label: "6A", months: 6 },
  "1y": { label: "1Y", months: 12 },
} as const;
type WindowKey = keyof typeof WINDOWS;

const dayFormat = new Intl.DateTimeFormat("tr-TR", {
  day: "numeric",
  month: "long",
  year: "numeric",
  weekday: "long",
  timeZone: "America/New_York",
});
const shortDay = new Intl.DateTimeFormat("tr-TR", {
  day: "numeric",
  month: "short",
  timeZone: "America/New_York",
});
const percentFormat = new Intl.NumberFormat("tr-TR", {
  signDisplay: "always",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

type Props = {
  ticker: string;
  currency: string;
  points: StockPoint[];
  days: NewsDay[];
};

/**
 * Son bir yılın günlük kapanış çizgisi; şirketle ilgili haber çıkan seanslar
 * çizgi üzerinde nokta olarak işaretlenir (kırmızı: "Çok önemli" haber).
 * Noktaya basınca o günün haberleri ve fiyat değişimi altta listelenir.
 */
export function NewsStockChart({ ticker, currency, points, days }: Props) {
  const [windowKey, setWindowKey] = useState<WindowKey>("6a");
  const [selectedT, setSelectedT] = useState<number | null>(days.at(-1)?.t ?? null);
  const [hover, setHover] = useState<number | null>(null);
  const gradientId = useId();
  const money = useMemo(
    () =>
      new Intl.NumberFormat("tr-TR", {
        style: "currency",
        currency,
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      }),
    [currency],
  );

  const view = useMemo(() => {
    const last = points.at(-1);
    if (!last) return null;
    const start = new Date(last.t);
    start.setUTCMonth(start.getUTCMonth() - WINDOWS[windowKey].months);
    const from = points.findIndex((p) => p.t >= start.getTime());
    const offset = Math.max(0, from);
    const shown = points.slice(offset);
    if (shown.length < 2) return null;
    const values = shown.map((p) => p.c);
    const min = Math.min(...values);
    const max = Math.max(...values);
    const span = max - min || 1;
    const x = (i: number) => PAD.left + (i / (shown.length - 1)) * (W - PAD.left - PAD.right);
    const y = (v: number) => PAD.top + (1 - (v - min) / span) * (H - PAD.top - PAD.bottom);
    const line = shown.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(p.c).toFixed(1)}`);
    const path = line.join("");
    const area = `${path}L${x(shown.length - 1).toFixed(1)},${H}L${x(0).toFixed(1)},${H}Z`;
    const marks = days
      .filter((d) => d.index >= offset)
      .map((d) => ({ ...d, local: d.index - offset }));
    return { shown, x, y, min, max, path, area, marks };
  }, [points, days, windowKey]);

  if (!view) {
    return <p className="py-10 text-center text-sm text-gray-500">Fiyat verisi şu an yok.</p>;
  }

  const selected = view.marks.find((d) => d.t === selectedT) ?? view.marks.at(-1) ?? null;
  const selectedIndex = selected ? view.marks.indexOf(selected) : -1;
  const hovered = hover !== null ? view.shown[hover] : null;
  const pct = (i: number) => (view.x(i) / W) * 100;

  function onMove(event: React.PointerEvent<HTMLDivElement>) {
    if (!view) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const px = ((event.clientX - rect.left) / rect.width) * W;
    const ratio = (px - PAD.left) / (W - PAD.left - PAD.right);
    const i = Math.round(ratio * (view.shown.length - 1));
    setHover(Math.max(0, Math.min(view.shown.length - 1, i)));
  }

  const important = view.marks.filter((d) => d.marketMoving).length;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-gray-600">
          {view.marks.length > 0
            ? `Son ${WINDOWS[windowKey].label === "1Y" ? "1 yılda" : `${WINDOWS[windowKey].months} ayda`} ${view.marks.length} haber günü${important ? `, ${important} tanesinde çok önemli haber` : ""}.`
            : "Bu dönemde şirketle ilgili haber yok."}
        </p>
        <div role="group" aria-label="Dönem" className="flex gap-1">
          {(Object.keys(WINDOWS) as WindowKey[]).map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => setWindowKey(key)}
              aria-pressed={windowKey === key}
              className={`rounded-md px-2.5 py-1 text-xs font-semibold ${
                windowKey === key
                  ? "bg-blue-600 text-white"
                  : "bg-gray-100 text-gray-700 hover:bg-gray-200"
              }`}
            >
              {WINDOWS[key].label}
            </button>
          ))}
        </div>
      </div>

      <div
        className="relative h-60 w-full touch-none select-none"
        onPointerMove={onMove}
        onPointerLeave={() => setHover(null)}
      >
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="absolute inset-0 h-full w-full"
          preserveAspectRatio="none"
          role="img"
          aria-label={`${ticker} günlük kapanış fiyatı ve haber günleri, son ${WINDOWS[windowKey].label}`}
        >
          <defs>
            <linearGradient id={gradientId} x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" stopColor="var(--color-blue-600)" stopOpacity="0.15" />
              <stop offset="100%" stopColor="var(--color-blue-600)" stopOpacity="0" />
            </linearGradient>
          </defs>
          <path d={view.area} fill={`url(#${gradientId})`} />
          {view.marks.map((d) => (
            <line
              key={d.t}
              x1={view.x(d.local)}
              x2={view.x(d.local)}
              y1={view.y(d.close)}
              y2={H}
              stroke={d.marketMoving ? "var(--color-red-600)" : "var(--color-blue-600)"}
              strokeOpacity={selected?.t === d.t ? 0.6 : 0.18}
              strokeWidth={1}
              vectorEffect="non-scaling-stroke"
            />
          ))}
          <path
            d={view.path}
            fill="none"
            stroke="var(--color-blue-600)"
            strokeWidth={2}
            strokeLinejoin="round"
            vectorEffect="non-scaling-stroke"
          />
          {hover !== null && (
            <line
              x1={view.x(hover)}
              x2={view.x(hover)}
              y1={0}
              y2={H}
              stroke="var(--color-gray-400)"
              strokeWidth={1}
              vectorEffect="non-scaling-stroke"
            />
          )}
        </svg>
        {view.marks.map((d) => {
          const active = selected?.t === d.t;
          const size = Math.min(16, 9 + (d.stories.length - 1) * 2);
          return (
            <button
              key={d.t}
              type="button"
              onClick={() => setSelectedT(d.t)}
              aria-pressed={active}
              aria-label={`${dayFormat.format(new Date(d.t))}: ${d.stories.length} haber${d.marketMoving ? ", çok önemli" : ""}`}
              title={`${shortDay.format(new Date(d.t))} · ${d.stories.length} haber`}
              className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-white transition-transform hover:scale-125 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 ${
                d.marketMoving ? "bg-red-600" : "bg-blue-600"
              } ${active ? "scale-125 ring-4" : ""}`}
              style={{
                left: `${pct(d.local)}%`,
                top: `${(view.y(d.close) / H) * 100}%`,
                width: size,
                height: size,
              }}
            />
          );
        })}
        {hovered && hover !== null && (
          <div
            className="pointer-events-none absolute -top-2 -translate-x-1/2 -translate-y-full rounded-md bg-gray-900 px-2 py-1 text-xs whitespace-nowrap text-white shadow"
            style={{ left: `${Math.min(92, Math.max(8, pct(hover)))}%` }}
          >
            <span className="font-semibold tabular-nums">{money.format(hovered.c)}</span>
            <span className="ml-1 opacity-80">{shortDay.format(new Date(hovered.t))}</span>
          </div>
        )}
      </div>

      <div className="flex flex-wrap justify-between gap-2 text-xs text-gray-500">
        <span className="flex items-center gap-3">
          <span className="flex items-center gap-1">
            <span aria-hidden className="inline-block h-2.5 w-2.5 rounded-full bg-blue-600" /> Haber
            günü
          </span>
          <span className="flex items-center gap-1">
            <span aria-hidden className="inline-block h-2.5 w-2.5 rounded-full bg-red-600" /> Çok
            önemli haber
          </span>
        </span>
        <span className="tabular-nums">
          En düşük {money.format(view.min)} · En yüksek {money.format(view.max)}
        </span>
      </div>

      {selected && (
        <div className="rounded-lg bg-gray-50 p-4 ring-1 ring-gray-200" aria-live="polite">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="font-semibold text-black">{dayFormat.format(new Date(selected.t))}</h3>
            <p className="text-sm tabular-nums text-gray-700">
              Kapanış {money.format(selected.close)}
              {selected.change !== null && (
                <span
                  className={`ml-2 font-semibold ${selected.change >= 0 ? "text-green-800" : "text-red-700"}`}
                >
                  <span aria-hidden>{selected.change >= 0 ? "▲" : "▼"}</span>{" "}
                  {percentFormat.format(selected.change)}%
                </span>
              )}
            </p>
          </div>
          <ul className="mt-2 space-y-1.5">
            {selected.stories.slice(0, 6).map((story) => (
              <li key={story.slug} className="text-sm">
                {story.marketMoving && (
                  <span className="mr-1 rounded bg-red-600 px-1.5 py-0.5 text-[10px] font-bold text-white uppercase">
                    Çok önemli
                  </span>
                )}
                <Link
                  href={`/haber/${story.slug}`}
                  className={`hover:underline ${story.marketMoving ? "font-semibold text-red-700" : "text-blue-700"}`}
                >
                  {story.title}
                </Link>
              </li>
            ))}
          </ul>
          {selected.stories.length > 6 && (
            <p className="mt-1 text-xs text-gray-500">
              ve {selected.stories.length - 6} haber daha
            </p>
          )}
          <div className="mt-3 flex justify-between text-xs">
            <button
              type="button"
              disabled={selectedIndex <= 0}
              onClick={() => setSelectedT(view.marks[selectedIndex - 1]!.t)}
              className="rounded-md bg-gray-100 px-2.5 py-1 font-semibold text-gray-700 hover:bg-gray-200 disabled:opacity-40"
            >
              ← Önceki haber günü
            </button>
            <button
              type="button"
              disabled={selectedIndex < 0 || selectedIndex >= view.marks.length - 1}
              onClick={() => setSelectedT(view.marks[selectedIndex + 1]!.t)}
              className="rounded-md bg-gray-100 px-2.5 py-1 font-semibold text-gray-700 hover:bg-gray-200 disabled:opacity-40"
            >
              Sonraki haber günü →
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
