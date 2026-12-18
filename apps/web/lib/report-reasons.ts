/** İstemci bileşenlerinin de kullandığı şikayet seçenekleri (sunucu kodu içermez). */

/** Ziyaretçinin seçebileceği şikayet nedenleri (formdaki sırayla). */
export const REPORT_REASONS = {
  wrong: "Yanlış ya da hatalı bilgi",
  misleading: "Yanıltıcı başlık veya özet",
  offensive: "Uygunsuz ya da saldırgan içerik",
  copyright: "Telif hakkı / izinsiz içerik",
  spam: "Reklam veya spam",
  other: "Diğer",
} as const;

export type ReportReason = keyof typeof REPORT_REASONS;

export function isReportReason(value: unknown): value is ReportReason {
  return typeof value === "string" && Object.hasOwn(REPORT_REASONS, value);
}

export const REPORT_NOTE_MAX = 500;
