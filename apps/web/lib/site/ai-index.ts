/**
 * BÜLTEN AI endeksi: sitedeki halka açık yapay zekâ şirketlerinin hisselerinden
 * oluşan, eşit ağırlıklı bir gösterge. 31 Aralık 2025 kapanışı = 1.000 puan.
 *
 * Hesap: her işlem gününde endeks, o gün kapanışı olan hisselerin günlük
 * getirilerinin basit ortalaması kadar değişir (her gün eşit ağırlığa dönülür).
 * Sonradan halka arz olan bir şirket (ör. Anthropic, Kasım 2026) ikinci işlem
 * gününden itibaren hesaba girer; endeksin geçmişi değişmez.
 *
 * Veri Yahoo Finance'in herkese açık grafik uç noktasından gelir (anahtar
 * gerektirmez, ~15 dk gecikmeli). Bilgi amaçlıdır, yatırım tavsiyesi değildir.
 */

export const AI_INDEX_BASE_VALUE = 1000;
/** Taban gün: bu tarihteki (ya da öncesindeki son) kapanış 1.000 puandır. */
export const AI_INDEX_BASE_DATE = "2025-12-31";

export const AI_INDEX_RANGES = {
  "1a": { label: "1 ay", days: 31 },
  "3a": { label: "3 ay", days: 92 },
  yb: { label: "Yılbaşından beri", days: null },
  tum: { label: "Başlangıçtan beri", days: Infinity },
} as const;

export type AiIndexRange = keyof typeof AI_INDEX_RANGES;
export const DEFAULT_AI_INDEX_RANGE: AiIndexRange = "3a";

export function isAiIndexRange(value: unknown): value is AiIndexRange {
  return typeof value === "string" && value in AI_INDEX_RANGES;
}

/** Bir hissenin günlük kapanışları; `date` borsa günü (YYYY-AA-GG). */
export type DailyCloses = { ticker: string; closes: { date: string; close: number }[] };

export type IndexPoint = { date: string; value: number };

export type IndexComponent = {
  ticker: string;
  /** Son işlem gününün kapanışı (ya da anlık fiyatı). */
  price: number | null;
  /** Son işlem günündeki değişim (%), o gün işlem görmediyse null. */
  change: number | null;
  /** Endeksin günlük değişimine katkısı (puan). */
  contribution: number | null;
};

export type AiIndex = {
  points: IndexPoint[];
  value: number;
  /** Önceki işlem gününe göre değişim. */
  change: number | null;
  changePercent: number | null;
  lastDate: string;
  components: IndexComponent[];
};

/** Unix saniyesini borsanın yerel gününe çevirir (gmtoffset saniye cinsinden). */
export function exchangeDate(unixSeconds: number, gmtOffsetSeconds: number): string {
  return new Date((unixSeconds + gmtOffsetSeconds) * 1000).toISOString().slice(0, 10);
}

/**
 * Hisselerin günlük kapanışlarından endeksi hesaplar. Taban günden önceki
 * veriler yalnızca taban kapanışını bulmak için kullanılır.
 */
export function computeAiIndex(
  series: DailyCloses[],
  baseDate = AI_INDEX_BASE_DATE,
): AiIndex | null {
  const byTicker = series.map(({ ticker, closes }) => ({
    ticker,
    map: new Map(
      closes.filter((c) => Number.isFinite(c.close) && c.close > 0).map((c) => [c.date, c.close]),
    ),
  }));
  const allDates = [...new Set(byTicker.flatMap((s) => [...s.map.keys()]))].sort();
  const baseIndex = allDates.findLastIndex((d) => d <= baseDate);
  if (baseIndex < 0) return null;
  const dates = allDates.slice(baseIndex);

  const lastClose = new Map<string, number>();
  // Taban gününe kadarki son kapanışlar başlangıç noktasıdır.
  for (const { ticker, map } of byTicker) {
    for (const date of allDates.slice(0, baseIndex + 1)) {
      const close = map.get(date);
      if (close !== undefined) lastClose.set(ticker, close);
    }
  }

  const points: IndexPoint[] = [{ date: dates[0]!, value: AI_INDEX_BASE_VALUE }];
  let value = AI_INDEX_BASE_VALUE;
  let dayReturns = new Map<string, number>();
  for (const date of dates.slice(1)) {
    dayReturns = new Map();
    for (const { ticker, map } of byTicker) {
      const close = map.get(date);
      if (close === undefined) continue;
      const previous = lastClose.get(ticker);
      if (previous !== undefined) dayReturns.set(ticker, close / previous - 1);
      lastClose.set(ticker, close);
    }
    if (dayReturns.size) {
      const mean = [...dayReturns.values()].reduce((a, b) => a + b, 0) / dayReturns.size;
      value *= 1 + mean;
    }
    points.push({ date, value });
  }

  const previousValue = points.length > 1 ? points.at(-2)!.value : null;
  const lastDate = points.at(-1)!.date;
  const components: IndexComponent[] = byTicker.map(({ ticker, map }) => {
    const r = dayReturns.get(ticker);
    const traded = r !== undefined && map.has(lastDate);
    return {
      ticker,
      price: lastClose.get(ticker) ?? null,
      change: traded ? r * 100 : null,
      contribution: traded && previousValue !== null ? (previousValue * r) / dayReturns.size : null,
    };
  });

  return {
    points,
    value,
    change: previousValue !== null ? value - previousValue : null,
    changePercent: previousValue !== null ? (value / previousValue - 1) * 100 : null,
    lastDate,
    components,
  };
}

/** Grafikte gösterilecek noktalar: seçilen dönemin başlangıcından önceki son gün dahil. */
export function sliceIndexRange(points: IndexPoint[], range: AiIndexRange): IndexPoint[] {
  const last = points.at(-1);
  if (!last) return [];
  const { days } = AI_INDEX_RANGES[range];
  if (days === Infinity) return points;
  const start =
    days === null
      ? `${last.date.slice(0, 4)}-01-01`
      : new Date(Date.parse(`${last.date}T00:00:00Z`) - days * 86_400_000)
          .toISOString()
          .slice(0, 10);
  const first = points.findLastIndex((p) => p.date < start);
  return points.slice(Math.max(first, 0));
}

type YahooDaily = {
  chart?: {
    result?: {
      meta: { regularMarketPrice?: number; regularMarketTime?: number; gmtoffset?: number };
      timestamp?: number[];
      indicators?: { quote?: { close?: (number | null)[] }[] };
    }[];
  };
};

/** Yahoo günlük grafik yanıtını kapanış listesine çevirir; son günü anlık fiyatla günceller. */
export function parseYahooDaily(data: YahooDaily, ticker: string): DailyCloses | null {
  const result = data.chart?.result?.[0];
  if (!result) return null;
  const offset = result.meta.gmtoffset ?? -18_000;
  const closes: DailyCloses["closes"] = [];
  const timestamps = result.timestamp ?? [];
  const values = result.indicators?.quote?.[0]?.close ?? [];
  timestamps.forEach((t, i) => {
    const close = values[i];
    if (typeof close !== "number" || !Number.isFinite(close)) return;
    const date = exchangeDate(t, offset);
    if (closes.at(-1)?.date === date) closes[closes.length - 1] = { date, close };
    else closes.push({ date, close });
  });
  const { regularMarketPrice: price, regularMarketTime: time } = result.meta;
  if (typeof price === "number" && typeof time === "number") {
    const date = exchangeDate(time, offset);
    const last = closes.at(-1);
    if (last?.date === date) last.close = price;
    else if (!last || last.date < date) closes.push({ date, close: price });
  }
  return { ticker, closes };
}

async function fetchDailyCloses(ticker: string): Promise<DailyCloses | null> {
  // Taban gününden bir hafta önce başla: tatil olsa da taban kapanışı bulunur.
  const period1 = Math.floor(Date.parse(`${AI_INDEX_BASE_DATE}T00:00:00Z`) / 1000) - 7 * 86_400;
  const period2 = Math.floor(Date.now() / 1000 / 600) * 600 + 86_400;
  const url =
    `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(ticker)}` +
    `?period1=${period1}&period2=${period2}&interval=1d`;
  try {
    const response = await fetch(url, {
      headers: {
        "user-agent": "Mozilla/5.0 (compatible; BultenBot/0.1)",
        accept: "application/json",
      },
      signal: AbortSignal.timeout(8_000),
      next: { revalidate: 120 },
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return parseYahooDaily((await response.json()) as YahooDaily, ticker);
  } catch (error) {
    console.warn(`[ai-index] ${ticker}: ${(error as Error).message}`);
    return null;
  }
}

/** Endeksi canlı veriden hesaplar (her hisse için 1 istek, 2 dk önbellek). */
export async function getAiIndex(tickers: string[]): Promise<AiIndex | null> {
  const series = await Promise.all(tickers.map(fetchDailyCloses));
  const available = series.filter((s): s is DailyCloses => s !== null && s.closes.length > 0);
  // Hisselerin yarısından azı gelirse yanlış bir endeks göstermektense hiç göstermeyiz.
  if (available.length < Math.ceil(tickers.length / 2)) return null;
  return computeAiIndex(available);
}
