/**
 * /yatirimlar sayfasının verisi: yapay zekâ şirketlerinin büyük yatırım
 * turları.
 *
 * Kural: her kayıt güvenilir bir kaynağa bağlanır. Önce şirketin kendi
 * duyurusu (blog, basın bülteni); yoksa Reuters, Bloomberg gibi büyük bir
 * haber ajansı ya da köklü bir teknoloji yayını. "Görüşmelerde", "kaynaklara
 * göre" gibi henüz kapanmamış turlar girmez. Eklemeden önce bağlantının
 * açıldığını ve tutarın sayfada yazdığını doğrulayın, CHECKED_AT'i
 * güncelleyin.
 */

import type { Bilingual } from "./model-compare";

/** Kayıtların kaynaklardan son kontrol edildiği gün. */
export const FUNDING_CHECKED_AT = "2026-12-20";

export type FundingRound = {
  /** Duyuru günü (YYYY-MM-DD). */
  date: string;
  company: string;
  /** Sitedeki şirket sayfası (/sirketler/<slug>), varsa. */
  companySlug?: string;
  /** Ne iş yaptığı, tek kısa ifade. */
  about: Bilingual;
  /** Tutar, milyon birim (ör. 30000 = 30 milyar). */
  amount: number;
  currency: "USD" | "EUR";
  /** Tutar "en az" ise (ör. "3 milyar doları aşkın"). */
  amountAtLeast?: boolean;
  /** Tur adı (Seri G vb.); şirket ad vermediyse boş. */
  round?: Bilingual;
  /** Tur sonrası değerleme, milyon birim; açıklanmadıysa boş. */
  valuation?: number;
  valuationAtLeast?: boolean;
  /** Turu yöneten (lider) yatırımcılar. */
  leads: string[];
  note?: Bilingual;
  source: { label: string; url: string };
};

const series = (letter: string): Bilingual => ({ tr: `Seri ${letter}`, en: `Series ${letter}` });

/** En yeniden eskiye. */
export const FUNDING_ROUNDS: FundingRound[] = [
  {
    date: "2026-12-16",
    company: "Databricks",
    companySlug: "databricks",
    about: { tr: "Veri ve yapay zekâ platformu", en: "Data and AI platform" },
    amount: 4000,
    currency: "USD",
    round: { tr: "Stratejik tur", en: "Strategic round" },
    valuation: 236000,
    leads: ["TPG", "Clearlake", "J.P. Morgan Asset Management", "T. Rowe Price"],
    source: {
      label: "Databricks basın bülteni",
      url: "https://www.databricks.com/company/newsroom/press-releases/databricks-surpasses-8-billion-revenue-run-rate-growing-70-year",
    },
  },
  {
    date: "2026-12-16",
    company: "Cyera",
    about: {
      tr: "Yapay zekâ ajanları için veri güvenliği",
      en: "Data security for AI agents",
    },
    amount: 1000,
    currency: "USD",
    valuation: 20000,
    leads: ["Cyberstarts"],
    note: {
      tr: "Tutarın 100–150 milyon dolarlık kısmı çalışanlardan hisse alımı.",
      en: "About $100–150M of the total is a secondary sale for employees.",
    },
    source: {
      label: "Calcalist (Ctech)",
      url: "https://calcalistech.com/ctechnews/article/r1uhtklzme",
    },
  },
  {
    date: "2026-12-15",
    company: "Goodfire",
    about: {
      tr: "Yapay zekâ modellerinin içini anlamak (yorumlanabilirlik)",
      en: "Understanding how AI models work (interpretability)",
    },
    amount: 200,
    currency: "USD",
    round: series("C"),
    leads: ["NEA"],
    source: {
      label: "Goodfire basın bülteni (Fortune)",
      url: "https://fortune.com/press-releases/goodfire-raises-200m-series-c-ai-interpretability-2026-12-15/",
    },
  },
  {
    date: "2026-12-09",
    company: "Exa",
    about: { tr: "Yapay zekâ ajanları için web arama", en: "Web search for AI agents" },
    amount: 500,
    currency: "USD",
    round: series("D"),
    valuation: 7000,
    leads: ["Menlo Ventures"],
    source: { label: "Exa duyurusu", url: "https://exa.ai/blog/announcing-series-d" },
  },
  {
    date: "2026-12-03",
    company: "Cognition",
    about: {
      tr: "Yazılım yazan yapay zekâ ajanı Devin",
      en: "Devin, the AI software engineering agent",
    },
    amount: 3000,
    currency: "USD",
    amountAtLeast: true,
    valuation: 78000,
    leads: ["Founders Fund", "General Catalyst", "Lightspeed", "Khosla Ventures", "Avenir"],
    source: {
      label: "Reuters (The Star)",
      url: "https://www.thestar.com.my/tech/tech-news/2026/12/04/ai-startup-cognition-valued-at-78-billion-in-3-billion-funding-round",
    },
  },
  {
    date: "2026-12-03",
    company: "Baseten",
    about: {
      tr: "Yapay zekâ modellerini çalıştırma (çıkarım) altyapısı",
      en: "AI inference infrastructure",
    },
    amount: 3000,
    currency: "USD",
    round: series("G"),
    valuation: 30000,
    leads: ["Sands Capital", "Altimeter Capital"],
    source: {
      label: "Baseten duyurusu",
      url: "https://www.baseten.co/blog/announcing-our-series-g/",
    },
  },
  {
    date: "2026-09-08",
    company: "Mistral AI",
    companySlug: "mistral-ai",
    about: {
      tr: "Avrupalı açık ağırlıklı model geliştirici",
      en: "European open-weight model lab",
    },
    amount: 3000,
    currency: "EUR",
    round: series("D"),
    valuation: 21000,
    valuationAtLeast: true,
    leads: ["Samsung Electronics", "Scaleup Europe Fund (EQT)", "PSG Equity"],
    note: {
      tr: "Avrupa'nın en büyük teknoloji yatırım turu.",
      en: "Europe's largest tech equity round.",
    },
    source: {
      label: "Mistral AI duyurusu",
      url: "https://mistral.ai/news/mistral-makes-sovereign-open-weight-ai-to-frontier/",
    },
  },
  {
    date: "2026-05-28",
    company: "Anthropic",
    companySlug: "anthropic",
    about: { tr: "Claude modellerinin geliştiricisi", en: "Developer of the Claude models" },
    amount: 65000,
    currency: "USD",
    round: series("H"),
    valuation: 965000,
    leads: ["Altimeter Capital", "Dragoneer", "Greenoaks", "Sequoia Capital"],
    note: {
      tr: "Bu turla OpenAI'ı geçip en değerli yapay zekâ girişimi oldu.",
      en: "This round made it more valuable than OpenAI.",
    },
    source: { label: "Anthropic duyurusu", url: "https://www.anthropic.com/news/series-h" },
  },
  {
    date: "2026-03-31",
    company: "OpenAI",
    companySlug: "openai",
    about: {
      tr: "ChatGPT ve GPT modellerinin geliştiricisi",
      en: "Maker of ChatGPT and GPT models",
    },
    amount: 122000,
    currency: "USD",
    valuation: 852000,
    leads: ["Amazon", "NVIDIA", "SoftBank"],
    note: {
      tr: "Silikon Vadisi tarihinin en büyük yatırım turu; Microsoft da katıldı.",
      en: "The largest funding round in Silicon Valley history; Microsoft also took part.",
    },
    source: {
      label: "OpenAI duyurusu",
      url: "https://openai.com/index/accelerating-the-next-phase-ai/",
    },
  },
  {
    date: "2026-02-12",
    company: "Anthropic",
    companySlug: "anthropic",
    about: { tr: "Claude modellerinin geliştiricisi", en: "Developer of the Claude models" },
    amount: 30000,
    currency: "USD",
    round: series("G"),
    valuation: 380000,
    leads: ["GIC", "Coatue"],
    source: {
      label: "Anthropic duyurusu",
      url: "https://www.anthropic.com/news/anthropic-raises-30-billion-series-g-funding-380-billion-post-money-valuation",
    },
  },
  {
    date: "2026-02-09",
    company: "Databricks",
    companySlug: "databricks",
    about: { tr: "Veri ve yapay zekâ platformu", en: "Data and AI platform" },
    amount: 7000,
    currency: "USD",
    amountAtLeast: true,
    valuation: 134000,
    leads: ["JPMorgan Chase"],
    note: {
      tr: "5 milyar doları aşkın hisse ve 2 milyar dolar borç finansmanı.",
      en: "More than $5B of equity plus $2B of debt.",
    },
    source: {
      label: "SiliconANGLE",
      url: "https://siliconangle.com/2026/02/09/databricks-closes-7b-financing-round-134b-valuation/",
    },
  },
  {
    date: "2026-02-02",
    company: "Waymo",
    about: {
      tr: "Sürücüsüz taksi (Alphabet şirketi)",
      en: "Driverless robotaxis (an Alphabet company)",
    },
    amount: 16000,
    currency: "USD",
    valuation: 126000,
    leads: ["Dragoneer", "DST Global", "Sequoia Capital"],
    note: { tr: "En büyük yatırımcı Alphabet.", en: "Alphabet is the majority investor." },
    source: {
      label: "Waymo duyurusu",
      url: "https://waymo.com/blog/2026/02/waymo-raises-usd16-billion-investment-round",
    },
  },
  {
    date: "2026-01-06",
    company: "xAI",
    companySlug: "xai",
    about: { tr: "Grok modellerinin geliştiricisi", en: "Developer of the Grok models" },
    amount: 20000,
    currency: "USD",
    round: series("E"),
    leads: ["Valor Equity Partners", "StepStone Group", "Fidelity", "Qatar Investment Authority"],
    note: {
      tr: "Hedef 15 milyar dolardı; NVIDIA ve Cisco stratejik yatırımcı.",
      en: "The target was $15B; NVIDIA and Cisco joined as strategic investors.",
    },
    source: { label: "xAI duyurusu", url: "https://x.ai/news/series-e" },
  },
];

/** "30 milyar dolar" / "$30B" biçiminde tutar. */
export function formatMoney(
  millions: number,
  currency: FundingRound["currency"],
  lang: "tr" | "en",
  atLeast = false,
): string {
  const billions = millions >= 1000;
  const value = billions ? millions / 1000 : millions;
  const number = value.toLocaleString(lang === "tr" ? "tr-TR" : "en-US", {
    maximumFractionDigits: 1,
  });
  if (lang === "tr") {
    const unit = billions ? "milyar" : "milyon";
    const cur = currency === "USD" ? "dolar" : "avro";
    return `${atLeast ? "en az " : ""}${number} ${unit} ${cur}`;
  }
  const symbol = currency === "USD" ? "$" : "€";
  return `${atLeast ? "over " : ""}${symbol}${number}${billions ? "B" : "M"}`;
}

/**
 * Haberlerde yatırım turu geçen başlık/özet ifadeleri (Postgres tam kelime
 * eşleşmesi, büyük/küçük harfe duyarlı). Özetler Türkçe yazıldığı için
 * Türkçe kalıplar yeterli.
 */
export const FUNDING_NEWS_PHRASES = [
  "yatırım turu",
  "yatırım turunda",
  "yatırım turuyla",
  "yatırım turunu",
  "Yatırım turu",
  "finansman turu",
  "finansman turunda",
  "finansman turuyla",
  "Finansman turu",
  "yatırım aldı",
  "yatırım topladı",
  "fon topladı",
  "değerlemeyle",
  "değerleme üzerinden",
  ...["A", "B", "C", "D", "E", "F", "G", "H"].map((l) => `Seri ${l}`),
];
