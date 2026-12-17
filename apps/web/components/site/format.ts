const TZ = "Europe/Istanbul";

const dayFormat = new Intl.DateTimeFormat("tr-TR", {
  weekday: "long",
  day: "numeric",
  month: "long",
  timeZone: TZ,
});
const dateFormat = new Intl.DateTimeFormat("tr-TR", { dateStyle: "long", timeZone: TZ });
const timeFormat = new Intl.DateTimeFormat("tr-TR", {
  hour: "2-digit",
  minute: "2-digit",
  timeZone: TZ,
});
const dateTimeFormat = new Intl.DateTimeFormat("tr-TR", {
  day: "numeric",
  month: "long",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: TZ,
});
const dayKeyFormat = new Intl.DateTimeFormat("sv-SE", { dateStyle: "short", timeZone: TZ });

export const formatDay = (date: Date) => dayFormat.format(date);
export const formatLongDate = (date: Date | null | undefined) =>
  date ? dateFormat.format(date) : "";
/** Türkiye saatiyle "14:30". */
export const formatTime = (date: Date | null | undefined) => (date ? timeFormat.format(date) : "");
/** Türkiye saatiyle "17 Aralık 2026 14:30". */
export const formatDateTime = (date: Date | null | undefined) =>
  date ? dateTimeFormat.format(date) : "";
/** Türkiye saatine göre gün anahtarı: "2026-12-16". */
export const dayKey = (date: Date) => dayKeyFormat.format(date);

export function hostname(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}
