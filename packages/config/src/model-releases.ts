/**
 * Yapay zekâ model çıkış takvimi (/takvim). Sitede kayıtlı şirketlerin
 * (companies.ts) yeni model çıkışları burada editörce derlenir; her kaydın
 * resmî duyuru ya da güvenilir haber bağlantısı vardır.
 *
 * İki tür kayıt var:
 * - "released": model çıktı; `date` çıkış (ilk erişim) günüdür.
 * - "announced": şirket resmî olarak duyurdu ama kesin günü yok. `date` boş,
 *   `expected` "2027 başı" gibi şirketin verdiği zaman aralığıdır. Söylenti ve
 *   sızıntılar listeye girmez.
 *
 * Worker, yeni haberlerin özetinden yakaladığı çıkışları ayrıca veritabanına
 * (model_releases tablosu) yazar; sayfa iki listeyi birleştirir, aynı model
 * iki yerde varsa bu dosyadaki kayıt geçerli olur.
 */

export type ModelReleaseStatus = "released" | "announced";

export type ModelRelease = {
  /** companies.ts içindeki şirket slug'ı. */
  company: string;
  model: string;
  status: ModelReleaseStatus;
  /** YYYY-MM-DD; "announced" kayıtlarda boş olabilir. */
  date: string | null;
  /** Kesin günü olmayan kayıtlar için şirketin verdiği zaman (Türkçe / İngilizce). */
  expected?: { tr: string; en: string };
  url: string;
};

/** Listenin en son web'de elle doğrulandığı gün. */
export const MODEL_RELEASES_CHECKED = "2026-12-18";

export const MODEL_RELEASES: ModelRelease[] = [
  // Anthropic
  {
    company: "anthropic",
    model: "Claude Opus 4.6",
    status: "released",
    date: "2026-02-05",
    url: "https://www.anthropic.com/news/claude-opus-4-6",
  },
  {
    company: "anthropic",
    model: "Claude Sonnet 4.6",
    status: "released",
    date: "2026-02-17",
    url: "https://www.anthropic.com/news/claude-sonnet-4-6",
  },
  {
    company: "anthropic",
    model: "Claude Opus 4.7",
    status: "released",
    date: "2026-04-16",
    url: "https://www.anthropic.com/news/claude-opus-4-7",
  },
  {
    company: "anthropic",
    model: "Claude Opus 4.8",
    status: "released",
    date: "2026-05-28",
    url: "https://www.macrumors.com/2026/05/28/anthropic-claude-opus-4-8/",
  },
  {
    company: "anthropic",
    model: "Claude Opus 5.5",
    status: "released",
    date: "2026-09-22",
    url: "https://www.anthropic.com/claude-opus-5-5",
  },

  // OpenAI
  {
    company: "openai",
    model: "GPT-5.4",
    status: "released",
    date: "2026-03-05",
    url: "https://openai.com/index/introducing-gpt-5-4/",
  },
  {
    company: "openai",
    model: "GPT-5.5",
    status: "released",
    date: "2026-04-23",
    url: "https://openai.com/index/introducing-gpt-5-5/",
  },
  {
    company: "openai",
    model: "GPT-6 Astra",
    status: "released",
    date: "2026-09-03",
    url: "https://axios.com/2026/09/03/openai-astra-gpt-6-agi-brockman",
  },
  {
    company: "openai",
    model: "GPT-6 Sol & Luna (ChatGPT)",
    status: "released",
    date: "2026-10-07",
    url: "https://openai.com/index/gpt-6-for-everyone/",
  },
  {
    company: "openai",
    model: "GPT-6.2 Astra & Sol",
    status: "released",
    date: "2026-11-17",
    url: "https://openai.com/index/introducing-gpt-6-2-astra-sol/",
  },
  {
    company: "openai",
    model: "GPT-6.3 Astra",
    status: "released",
    date: "2026-12-11",
    url: "https://openai.com/index/introducing-gpt-6-3-astra/",
  },

  // Google (Alphabet)
  {
    company: "alphabet",
    model: "Gemini 3.1 Pro Preview",
    status: "released",
    date: "2026-02-19",
    url: "https://blog.google/innovation-and-ai/models-and-research/gemini-models/gemini-3-1-pro/",
  },
  {
    company: "alphabet",
    model: "Gemini 4 Argon",
    status: "released",
    date: "2026-09-30",
    url: "https://blog.google/innovation-and-ai/models-and-research/gemini-models/gemini-4-argon/",
  },
  {
    company: "alphabet",
    model: "Gemini 4 Carbon",
    status: "released",
    date: "2026-10-28",
    url: "https://blog.google/innovation-and-ai/models-and-research/gemini-models/introducing-gemini-4-carbon/",
  },

  // Meta
  {
    company: "meta",
    model: "Muse Spark",
    status: "released",
    date: "2026-04-08",
    url: "https://about.fb.com/news/2026/04/introducing-muse-spark-meta-superintelligence-labs/",
  },
  {
    company: "meta",
    model: "Muse Wonder & Muse Wonder Full",
    status: "released",
    date: "2026-10-12",
    url: "https://about.fb.com/news/2026/10/introducing-muse-wonder-models/",
  },

  // Microsoft
  {
    company: "microsoft",
    model: "MAI Thinking 1",
    status: "released",
    date: "2026-08-12",
    url: "https://microsoft.ai/news/introducing-mai-thinking-1/",
  },

  // Apple
  {
    company: "apple",
    model: "Apple Foundation Models 3",
    status: "released",
    date: "2026-06-08",
    url: "https://machinelearning.apple.com/research/introducing-third-generation-of-apple-foundation-models",
  },

  // xAI
  {
    company: "xai",
    model: "Grok 4.7",
    status: "released",
    date: "2026-09-21",
    url: "https://x.ai/news/grok-4-7",
  },
  {
    company: "xai",
    model: "Grok 4.8",
    status: "announced",
    date: null,
    expected: {
      tr: 'Elon Musk "bir iki hafta" dedi; tarih yok',
      en: 'Musk said "a week or two"; no date',
    },
    url: "https://www.testingcatalog.com/grok-4-8-teaser-hints-at-december-9-release-date/",
  },
  {
    company: "xai",
    model: "Grok 5",
    status: "announced",
    date: null,
    expected: { tr: "Eğitimde; tarih verilmedi", en: "In training; no date given" },
    url: "https://decrypt.co/378824/xai-launches-grok-4-7",
  },

  // Mistral AI
  {
    company: "mistral-ai",
    model: "Mistral Large 4",
    status: "released",
    date: "2026-10-06",
    url: "https://mistral.ai/news/mistral-large-4/",
  },

  // DeepSeek
  {
    company: "deepseek",
    model: "DeepSeek V4.1 Flash 1214",
    status: "released",
    date: "2026-12-14",
    url: "https://api-docs.deepseek.com/news/news261214/",
  },

  // NVIDIA
  {
    company: "nvidia",
    model: "Nemotron 4 Super",
    status: "announced",
    date: null,
    expected: { tr: "2027 başı", en: "Early 2027" },
    url: "https://nvidianews.nvidia.com/news/nvidia-open-models-advance-frontier-for-enterprises-and-industries",
  },
  {
    company: "nvidia",
    model: "Nemotron 4 Ultra & Lightning",
    status: "announced",
    date: null,
    expected: { tr: "Super'den sonra; tarih yok", en: "After Super; no date" },
    url: "https://nvidianews.nvidia.com/news/nvidia-open-models-advance-frontier-for-enterprises-and-industries",
  },
];

/** Aynı modeli iki listede eşlemek için sade anahtar: "GPT-6.3 Astra" → "gpt63astra". */
export function modelKey(model: string): string {
  return model
    .toLocaleLowerCase("en-US")
    .replace(/\(.*?\)/g, "")
    .replace(/[^a-z0-9]/g, "");
}

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;

/** "2026-12-18" gibi geçerli bir takvim günü mü? */
export function isIsoDay(value: string | null | undefined): value is string {
  if (!value || !ISO_DAY.test(value)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

/**
 * Editör listesi ile worker'ın bulduklarını birleştirir: aynı şirket + model
 * için editör kaydı kazanır. Çıkmış modeller tarihe göre, duyurulanlar sonda.
 */
export function mergeModelReleases(
  curated: ModelRelease[],
  detected: ModelRelease[],
): ModelRelease[] {
  const seen = new Set(curated.map((r) => `${r.company}:${modelKey(r.model)}`));
  const extra = detected.filter((r) => {
    const key = `${r.company}:${modelKey(r.model)}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  return [...curated, ...extra].sort((a, b) => {
    if (a.date && b.date) return a.date.localeCompare(b.date);
    if (a.date) return -1;
    if (b.date) return 1;
    return a.company.localeCompare(b.company);
  });
}
