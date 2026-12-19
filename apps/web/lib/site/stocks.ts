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
  /** Seçilen aralığın başlangıcından önceki kapanış (aralık değişimi için). */
  rangeStartClose: number | null;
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
    rangeStartClose: meta.chartPreviousClose ?? null,
    range,
    points,
  };
}

export async function getStockChart(
  ticker: string,
  range: StockRange = DEFAULT_STOCK_RANGE,
  /** Önbellek süresi (sn); verilmezse aralığın varsayılanı. */
  revalidate?: number,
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
      next: { revalidate: revalidate ?? config.revalidate },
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

/** Hisse panosundaki dönemler; `scale` rengin en koyu olduğu değişim (%). */
export const BOARD_PERIODS = {
  "1g": { label: "Günlük", description: "önceki kapanışa göre", scale: 3 },
  "1h": { label: "1 hafta", description: "5 işlem günü öncesine göre", scale: 6 },
  "1a": { label: "1 ay", description: "1 ay önceki kapanışa göre", scale: 12 },
} as const;

export type BoardPeriod = keyof typeof BOARD_PERIODS;
export const DEFAULT_BOARD_PERIOD: BoardPeriod = "1g";

export function isBoardPeriod(value: unknown): value is BoardPeriod {
  return typeof value === "string" && value in BOARD_PERIODS;
}

/** Günlük çubuklar seansın açılışıyla zaman damgalanır; seans ~6,5 saat sürer. */
const SAME_SESSION_MS = 18 * 60 * 60 * 1000;

/**
 * 1 aylık günlük grafikten günlük, haftalık ve aylık yüzde değişimleri çıkarır.
 * Son işlem zamanıyla aynı seansa ait çubuk "bugün" sayılır; günlük değişim
 * bir önceki seansın kapanışına, haftalık değişim 5 seans öncesine göredir.
 */
export function boardChanges(chart: StockChart): Record<BoardPeriod, number | null> {
  const past = chart.points.filter((p) => chart.marketTime - p.t >= SAME_SESSION_MS);
  const change = (base: number | null | undefined) =>
    typeof base === "number" && base > 0 ? ((chart.price - base) / base) * 100 : null;
  return {
    "1g": change(past.at(-1)?.c),
    "1h": change(past.length >= 5 ? past.at(-5)?.c : null),
    "1a": change(chart.rangeStartClose ?? chart.points[0]?.c),
  };
}

export type BoardEntry = {
  ticker: string;
  price: number | null;
  currency: string;
  marketTime: number | null;
  changes: Record<BoardPeriod, number | null>;
};

/** Panodaki her hisse için 1 aylık günlük veriyi çeker (2 dk önbellek). */
export async function getStockBoard(tickers: string[]): Promise<Map<string, BoardEntry>> {
  const charts = await Promise.all(tickers.map((t) => getStockChart(t, "1a", 120)));
  const board = new Map<string, BoardEntry>();
  tickers.forEach((ticker, i) => {
    const chart = charts[i];
    board.set(ticker, {
      ticker,
      price: chart?.price ?? null,
      currency: chart?.currency ?? "USD",
      marketTime: chart?.marketTime ?? null,
      changes: chart ? boardChanges(chart) : { "1g": null, "1h": null, "1a": null },
    });
  });
  return board;
}

const NEUTRAL = [65, 69, 84];
const GREEN = [21, 128, 61];
const RED = [185, 28, 28];

/**
 * Isı haritası rengi: değişim sıfıra yakınken koyu gri, ölçeğe yaklaştıkça
 * koyu yeşil (yükseliş) ya da koyu kırmızı (düşüş). Hepsinde beyaz yazı okunur.
 */
export function heatColor(change: number | null, scale: number): string {
  if (change === null || !Number.isFinite(change)) return "rgb(107, 114, 128)";
  const t = Math.min(Math.abs(change) / scale, 1);
  const target = change >= 0 ? GREEN : RED;
  const [r, g, b] = NEUTRAL.map((n, i) => Math.round(n + ((target[i] ?? n) - n) * t));
  return `rgb(${r}, ${g}, ${b})`;
}
