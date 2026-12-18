/**
 * Hisse fiyatları: Yahoo Finance'in herkese açık grafik uç noktası (anahtar
 * gerektirmez). Veriler borsaya göre ~15 dakikaya kadar gecikmeli olabilir.
 * İstekler Next veri önbelleğinde tutulur; her ziyaretçi Yahoo'ya gitmez.
 */

export const STOCK_RANGES = {
  "1g": { range: "1d", interval: "5m", label: "1G", revalidate: 60 },
  "5g": { range: "5d", interval: "30m", label: "5G", revalidate: 300 },
  "1a": { range: "1mo", interval: "1d", label: "1A", revalidate: 900 },
  "6a": { range: "6mo", interval: "1d", label: "6A", revalidate: 1800 },
  "1y": { range: "1y", interval: "1d", label: "1Y", revalidate: 3600 },
  "5y": { range: "5y", interval: "1wk", label: "5Y", revalidate: 3600 },
} as const;

export type StockRange = keyof typeof STOCK_RANGES;
export const DEFAULT_STOCK_RANGE: StockRange = "1g";

export function isStockRange(value: unknown): value is StockRange {
  return typeof value === "string" && value in STOCK_RANGES;
}

export type StockPoint = { t: number; c: number };
export type StockChart = {
  ticker: string;
  currency: string;
  exchange: string;
  price: number;
  /** Önceki kapanış (günlük değişim için). */
  previousClose: number | null;
  /** Son işlem zamanı (ms). */
  marketTime: number;
  range: StockRange;
  points: StockPoint[];
};

type YahooChart = {
  chart?: {
    result?: {
      meta: {
        currency?: string;
        symbol?: string;
        fullExchangeName?: string;
        exchangeName?: string;
        regularMarketPrice?: number;
        chartPreviousClose?: number;
        previousClose?: number;
        regularMarketTime?: number;
      };
      timestamp?: number[];
      indicators?: { quote?: { close?: (number | null)[] }[] };
    }[];
    error?: { description?: string } | null;
  };
};

/** Yahoo yanıtını sade bir yapıya çevirir; eksik noktaları atlar. */
export function parseYahooChart(
  data: YahooChart,
  ticker: string,
  range: StockRange,
): StockChart | null {
  const result = data.chart?.result?.[0];
  const price = result?.meta.regularMarketPrice;
  if (!result || typeof price !== "number") return null;
  const timestamps = result.timestamp ?? [];
  const closes = result.indicators?.quote?.[0]?.close ?? [];
  const points: StockPoint[] = [];
  timestamps.forEach((t, i) => {
    const c = closes[i];
    if (typeof c === "number" && Number.isFinite(c)) points.push({ t: t * 1000, c });
  });
  const meta = result.meta;
  return {
    ticker,
    currency: meta.currency ?? "USD",
    exchange: meta.fullExchangeName ?? meta.exchangeName ?? "",
    price,
    previousClose:
      range === "1g"
        ? (meta.previousClose ?? meta.chartPreviousClose ?? null)
        : (meta.previousClose ?? null),
    marketTime: (meta.regularMarketTime ?? Date.now() / 1000) * 1000,
    range,
    points,
  };
}

export async function getStockChart(
  ticker: string,
  range: StockRange = DEFAULT_STOCK_RANGE,
): Promise<StockChart | null> {
  const config = STOCK_RANGES[range];
  const url =
    `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(ticker)}` +
    `?range=${config.range}&interval=${config.interval}`;
  try {
    const response = await fetch(url, {
      headers: {
        "user-agent": "Mozilla/5.0 (compatible; BultenBot/0.1)",
        accept: "application/json",
      },
      signal: AbortSignal.timeout(8_000),
      next: { revalidate: config.revalidate },
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return parseYahooChart((await response.json()) as YahooChart, ticker, range);
  } catch (error) {
    console.warn(`[stocks] ${ticker} ${range}: ${(error as Error).message}`);
    return null;
  }
}

/**
 * Fiyat/kazanç oranı: güncel fiyat ÷ son mali yılın seyreltilmiş hisse başı
 * kârı. Fiyat ile rapor farklı para birimindeyse (ör. TSMC'nin dolar
 * cinsinden ADR'si, Tayvan doları cinsinden rapor) hesaplanmaz.
 */
export function priceEarnings(
  price: number,
  priceCurrency: string,
  eps: number | null | undefined,
  epsCurrency: string | null | undefined,
): { value: number | null; reason?: "currency" | "loss" | "missing" } {
  if (eps === null || eps === undefined || !epsCurrency) return { value: null, reason: "missing" };
  if (epsCurrency !== priceCurrency) return { value: null, reason: "currency" };
  if (eps <= 0) return { value: null, reason: "loss" };
  return { value: price / eps };
}
