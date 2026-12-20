export const CATEGORY_SLUGS = [
  "llm",
  "gorsel-video-ai",
  "acik-kaynak",
  "arastirma",
  "araclar",
  "diger",
] as const;

export type CategorySlug = (typeof CATEGORY_SLUGS)[number];

export interface SummaryInput {
  /** Aynı hikâyeyi anlatan kayıtlar; en güvenilir kaynak önce. */
  items: {
    sourceName: string;
    title: string;
    url: string;
    content?: string | null;
  }[];
}

export interface SummaryOutput {
  title: string;
  whatHappened: string;
  whyItMatters: string;
  /** "Yapay zekâ görüşü" bölümündeki sade anlatım; model üretemezse null. */
  aiBrief: string | null;
  /** "Yapay zekâ görüşü" bölümündeki yorum; model üretemezse null. */
  aiOpinion: string | null;
  /** Piyasaları çok etkileyebilecek, çok önemli haber; sitede kırmızı başlık. */
  marketMoving: boolean;
  /**
   * Haberde adı geçen şirketler için haberin havası (-2 … +2); şirket
   * sayfasındaki duygu göstergesi için. Model üretemezse boş dizi.
   */
  companySentiments: { name: string; score: number }[];
  categories: CategorySlug[];
  /** 1 (önemsiz) - 5 (sektörü etkileyen gelişme) */
  importance: number;
}

export interface SummaryResult {
  output: SummaryOutput;
  model: string;
  usage: { inputTokens: number; outputTokens: number };
}

/** Özetleme sağlayıcısı. Claude dışında bir sağlayıcıya geçiş yalnızca yeni bir uygulama ister. */
export interface Summarizer {
  readonly model: string;
  summarize(input: SummaryInput): Promise<SummaryResult>;
}

/**
 * Birden çok hikâyeyi tek istekte özetleyebilen sağlayıcı. Dönen dizi girdiyle
 * aynı sırada; model bir kartı üretemezse o sırada null olur.
 */
export interface BatchSummarizer {
  summarizeMany(inputs: SummaryInput[]): Promise<(SummaryResult | null)[]>;
}

export class SummaryRejectedError extends Error {}

/** Sağlayıcının hız ya da günlük kota sınırı doldu; kalan iş sonraki çalışmaya kalır. */
export class RateLimitedError extends Error {}
