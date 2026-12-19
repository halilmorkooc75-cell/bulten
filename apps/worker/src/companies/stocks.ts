import { COMPANIES, type Company } from "@bulten/config/companies";

/** Bir hissenin haftalık hareketi. */
export interface WeeklyStockMove {
  slug: string;
  name: string;
  ticker: string;
  close: number;
  currency: string;
  changePercent: number;
}

type FetchLike = (url: string, init?: RequestInit) => Promise<Response>;

interface YahooChart {
  chart?: {
    result?: {
      meta?: { currency?: string };
      timestamp?: number[];
      indicators?: { quote?: { close?: (number | null)[] }[] };
    }[];
  };
}

const DAY_MS = 86_400_000;

/**
 * Günlük kapanışlardan haftalık değişim: son kapanış ile, son kapanıştan en
 * az 7 gün önceki en yakın kapanış karşılaştırılır (tatiller sorun olmaz).
 */
export function weeklyChange(
  points: { time: number; close: number }[],
): { close: number; changePercent: number } | null {
  const sorted = points
    .filter((p) => Number.isFinite(p.close) && p.close > 0)
    .sort((a, b) => a.time - b.time);
  const last = sorted.at(-1);
  if (!last) return null;
  const base = sorted.filter((p) => p.time <= last.time - 7 * DAY_MS + DAY_MS / 2).at(-1);
  if (!base) return null;
  return { close: last.close, changePercent: ((last.close - base.close) / base.close) * 100 };
}

/** Yahoo Finance'in herkese açık grafik verisinden son bir ayın günlük kapanışları. */
async function fetchDailyCloses(fetchFn: FetchLike, ticker: string) {
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(ticker)}?range=1mo&interval=1d`;
  const response = await fetchFn(url, {
    headers: {
      "user-agent": "Mozilla/5.0 (compatible; BultenBot/0.1)",
      accept: "application/json",
    },
    signal: AbortSignal.timeout(15_000),
  });
  if (!response.ok) throw new Error(`${ticker}: ${response.status}`);
  const data = (await response.json()) as YahooChart;
  const result = data.chart?.result?.[0];
  const times = result?.timestamp ?? [];
  const closes = result?.indicators?.quote?.[0]?.close ?? [];
  const points = times.flatMap((time, i) => {
    const close = closes[i];
    return typeof close === "number" ? [{ time: time * 1000, close }] : [];
  });
  return { currency: result?.meta?.currency ?? "USD", points };
}

/**
 * Sitedeki halka açık AI şirketlerinin haftalık hisse hareketleri, en çok
 * yükselenden başlayarak. Verisi alınamayan şirket atlanır; hepsi başarısız
 * olursa boş liste döner (rapor yine gider, yalnız bu bölüm çıkmaz).
 */
export async function fetchWeeklyStockMoves(
  fetchFn: FetchLike = fetch,
  companies: Company[] = COMPANIES,
): Promise<WeeklyStockMove[]> {
  const listed = companies.filter((c) => c.status === "public" && c.ticker);
  const moves = await Promise.all(
    listed.map(async (company): Promise<WeeklyStockMove | null> => {
      try {
        const { currency, points } = await fetchDailyCloses(fetchFn, company.ticker!);
        const change = weeklyChange(points);
        if (!change) return null;
        return {
          slug: company.slug,
          name: company.name,
          ticker: company.ticker!,
          currency,
          ...change,
        };
      } catch (error) {
        console.warn(`[stocks] ${company.ticker}: ${(error as Error).message}`);
        return null;
      }
    }),
  );
  return moves
    .filter((move): move is WeeklyStockMove => move !== null)
    .sort((a, b) => b.changePercent - a.changePercent);
}
