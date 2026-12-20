/**
 * Hisse grafiğinde haber günleri: şirketi anan haberleri, yayımlandıkları
 * günün işlem seansına bağlar. Hafta sonu ya da tatilde çıkan haber bir
 * sonraki seansa düşer; seans kapandıktan sonra çıkan haber de etkisini
 * ertesi seansta göstereceği için ertesi güne yazılır.
 */
import type { StockPoint } from "./stocks";

export type NewsMark = {
  slug: string;
  title: string;
  /** Yayın zamanı (ms). */
  publishedAt: number;
  marketMoving: boolean;
};

export type NewsDay = {
  /** Noktanın grafikteki sırası. */
  index: number;
  /** Seansın zaman damgası (ms). */
  t: number;
  close: number;
  /** Önceki seansın kapanışına göre yüzde değişim. */
  change: number | null;
  /** En önemlisi ve en yenisi önce. */
  stories: NewsMark[];
  marketMoving: boolean;
};

/** ABD borsaları (sitedeki tüm hisseler ABD'de işlem görüyor). */
const EXCHANGE_TZ = "America/New_York";
/** Seans 16:00'da (New York) kapanır. */
const CLOSE_HOUR = 16;

const partsFormat = new Intl.DateTimeFormat("en-CA", {
  timeZone: EXCHANGE_TZ,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  hourCycle: "h23",
});

function exchangeParts(t: number) {
  const parts = Object.fromEntries(
    partsFormat.formatToParts(new Date(t)).map((p) => [p.type, p.value]),
  );
  return { day: `${parts.year}-${parts.month}-${parts.day}`, hour: Number(parts.hour) };
}

/** Haberin etkisini gösterebileceği ilk seans günü (New York takvimiyle "YYYY-AA-GG"). */
export function sessionDayFor(publishedAt: number): string {
  const { day, hour } = exchangeParts(publishedAt);
  if (hour < CLOSE_HOUR) return day;
  const next = new Date(`${day}T12:00:00Z`);
  next.setUTCDate(next.getUTCDate() + 1);
  return next.toISOString().slice(0, 10);
}

/**
 * Günlük fiyat noktalarına haberleri yerleştirir. Grafiğin ilk seansından
 * önceki ya da henüz açılmamış bir seansa düşen haberler işaretlenmez.
 */
export function markNewsDays(points: StockPoint[], stories: NewsMark[]): NewsDay[] {
  if (points.length === 0 || stories.length === 0) return [];
  const days = points.map((p) => exchangeParts(p.t).day);
  const byIndex = new Map<number, NewsMark[]>();
  for (const story of stories) {
    const target = sessionDayFor(story.publishedAt);
    if (target < days[0]!) continue;
    // İlk günü haberin gününe eşit ya da sonra olan seans.
    let lo = 0;
    let hi = days.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (days[mid]! < target) lo = mid + 1;
      else hi = mid;
    }
    if (lo >= days.length) continue;
    const list = byIndex.get(lo) ?? [];
    list.push(story);
    byIndex.set(lo, list);
  }
  return [...byIndex.entries()]
    .sort(([a], [b]) => a - b)
    .map(([index, list]) => {
      const point = points[index]!;
      const previous = index > 0 ? points[index - 1]!.c : null;
      const ordered = [...list].sort(
        (a, b) => Number(b.marketMoving) - Number(a.marketMoving) || b.publishedAt - a.publishedAt,
      );
      return {
        index,
        t: point.t,
        close: point.c,
        change: previous ? ((point.c - previous) / previous) * 100 : null,
        stories: ordered,
        marketMoving: ordered.some((s) => s.marketMoving),
      };
    });
}
