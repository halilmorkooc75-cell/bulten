/**
 * Okuma serisi: üst üste kaç gün haber okunduğunu sayar. Yalnız ziyaretçinin
 * kendi tarayıcısında (localStorage `bulten-seri`) durur, sunucuya gönderilmez.
 * Hangi haberin okunduğu tutulmaz; yalnız son okuma günü, seri ve en uzun seri.
 * Günler İstanbul saatine göre sayılır. Başka modül içe aktarmaz.
 */

export const STREAK_STORAGE_KEY = "bulten-seri";
/** Seri değişince pencereye gönderilen olay; rozet bununla yenilenir. */
export const STREAK_EVENT = "bulten-seri";

export type Streak = { last: string; count: number; best: number };

export const EMPTY_STREAK: Streak = { last: "", count: 0, best: 0 };

const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** Verilen anın İstanbul takvimindeki günü: "2026-12-20". */
export function istanbulDay(date: Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Istanbul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

/** İki gün ("YYYY-MM-DD") arasındaki takvim günü farkı. */
function dayDiff(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);
}

export function parseStreak(raw: string | null | undefined): Streak {
  if (!raw) return EMPTY_STREAK;
  try {
    const value = JSON.parse(raw) as Partial<Streak>;
    const count = Number(value.count);
    const best = Number(value.best);
    if (typeof value.last !== "string" || !DAY.test(value.last)) return EMPTY_STREAK;
    if (!Number.isInteger(count) || count < 1 || count > 100_000) return EMPTY_STREAK;
    return {
      last: value.last,
      count,
      best: Number.isInteger(best) && best >= count ? Math.min(best, 100_000) : count,
    };
  } catch {
    return EMPTY_STREAK;
  }
}

export function serializeStreak(streak: Streak): string {
  return JSON.stringify(streak);
}

/** Bugün bir haber okundu: aynı gün değişmez, dün okunduysa seri uzar, yoksa 1'den başlar. */
export function recordReadingDay(streak: Streak, today: string): Streak {
  if (streak.last === today) return streak;
  const diff = streak.last ? dayDiff(streak.last, today) : Infinity;
  if (diff < 0) return streak; // Saat geri alınmış: dokunma.
  const count = diff === 1 ? streak.count + 1 : 1;
  return { last: today, count, best: Math.max(streak.best, count) };
}

/** Bugün itibarıyla yaşayan seri: son okuma bugün ya da dünse sayılır, yoksa 0. */
export function currentStreak(streak: Streak, today: string): number {
  if (!streak.last) return 0;
  const diff = dayDiff(streak.last, today);
  return diff === 0 || diff === 1 ? streak.count : 0;
}

/** Seri bugün henüz uzatılmadıysa (dün okundu, bugün okunmadı) true. */
export function needsReadingToday(streak: Streak, today: string): boolean {
  return Boolean(streak.last) && dayDiff(streak.last, today) === 1;
}

export type StreakBadge = { days: number; name: string; icon: string };

export const STREAK_BADGES: StreakBadge[] = [
  { days: 3, name: "Meraklı okur", icon: "🌱" },
  { days: 7, name: "Haftanın okuru", icon: "⭐" },
  { days: 14, name: "İki haftalık seri", icon: "🔥" },
  { days: 30, name: "Sadık okur", icon: "🏅" },
  { days: 100, name: "Bülten ustası", icon: "🏆" },
];

/** Bu gün sayısıyla kazanılmış en yüksek rozet; yoksa null. */
export function earnedBadge(days: number): StreakBadge | null {
  let earned: StreakBadge | null = null;
  for (const badge of STREAK_BADGES) if (days >= badge.days) earned = badge;
  return earned;
}

/** Sıradaki rozet; hepsi kazanıldıysa null. */
export function nextBadge(days: number): StreakBadge | null {
  return STREAK_BADGES.find((badge) => days < badge.days) ?? null;
}
