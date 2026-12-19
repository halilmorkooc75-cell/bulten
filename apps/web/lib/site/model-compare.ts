/**
 * /modeller karşılaştırma tablosunun verisi.
 *
 * Kural: her değer şirketin kendi resmî sayfasından (fiyat sayfası, model
 * belgesi, model kartı) alınır; haber sitesi ya da üçüncü taraf fiyat
 * listesi kaynak sayılmaz. Değerleri güncellerken CHECKED_AT tarihini de
 * değiştirin. Fiyatlar ABD doları, 1 milyon token başına, standart (anlık)
 * katmandır; toplu (batch) ve önbellek indirimleri dahil değildir.
 */

/** Değerlerin resmî sayfalardan son kontrol edildiği gün. */
export const CHECKED_AT = "2026-12-19";

export type Bilingual = { tr: string; en: string };

/**
 * Hız sınıfı. Anthropic kendi tablosunda göreli gecikme veriyor; diğer
 * şirketler sayı vermediği için sınıf, şirketin modeli tanımlarken
 * kullandığı ifadeden ("fast", "most efficient", "most capable reasoning")
 * çıkarılır. Bağımsız bir ölçüm değildir.
 */
export type SpeedTier = 1 | 2 | 3 | 4;

export const SPEED_LABELS: Record<SpeedTier, Bilingual> = {
  1: { tr: "Derin düşünür", en: "Deep thinker" },
  2: { tr: "Dengeli", en: "Balanced" },
  3: { tr: "Hızlı", en: "Fast" },
  4: { tr: "En hızlı", en: "Fastest" },
};

export type Provider = {
  id: string;
  name: string;
  /** Sitedeki şirket sayfası (/sirketler/<slug>). */
  companySlug: string;
  sources: { label: string; url: string }[];
};

export const PROVIDERS: Provider[] = [
  {
    id: "anthropic",
    name: "Anthropic",
    companySlug: "anthropic",
    sources: [
      { label: "Models overview", url: "https://platform.claude.com/docs/en/models/overview" },
      { label: "Pricing", url: "https://platform.claude.com/docs/en/about-claude/pricing" },
    ],
  },
  {
    id: "openai",
    name: "OpenAI",
    companySlug: "openai",
    sources: [
      { label: "Pricing", url: "https://developers.openai.com/api/docs/pricing" },
      { label: "Models", url: "https://developers.openai.com/api/docs/models" },
    ],
  },
  {
    id: "google",
    name: "Google",
    companySlug: "alphabet",
    sources: [
      { label: "Gemini API pricing", url: "https://aistudio.google.com/docs/pricing" },
      {
        label: "Gemini 4 Carbon model card",
        url: "https://deepmind.google/models/model-cards/gemini-4-carbon/",
      },
      {
        label: "Gemini 4 Neon model card",
        url: "https://deepmind.google/models/model-cards/gemini-4-neon/",
      },
      {
        label: "Gemini 4 Hydrogen model card",
        url: "https://deepmind.google/models/model-cards/gemini-4-hydrogen/",
      },
    ],
  },
  {
    id: "xai",
    name: "xAI",
    companySlug: "xai",
    sources: [
      { label: "Models", url: "https://docs.grok.com/developers/models" },
      { label: "Release notes", url: "https://docs.grok.com/developers/release-notes" },
    ],
  },
  {
    id: "deepseek",
    name: "DeepSeek",
    companySlug: "deepseek",
    sources: [
      { label: "Models & Pricing", url: "https://api-docs.deepseek.com/quick_start/pricing" },
    ],
  },
  {
    id: "mistral",
    name: "Mistral AI",
    companySlug: "mistral-ai",
    sources: [
      { label: "API pricing", url: "https://docs.mistral.ai/inference/pricing" },
      {
        label: "Mistral Large 4",
        url: "https://docs.mistral.ai/llms/models/mistral-large-4-0/llms.txt",
      },
    ],
  },
];

export type Modality = "text" | "image" | "audio" | "video";

export const MODALITY_LABELS: Record<Modality, Bilingual> = {
  text: { tr: "Metin", en: "Text" },
  image: { tr: "Görsel", en: "Image" },
  audio: { tr: "Ses", en: "Audio" },
  video: { tr: "Video", en: "Video" },
};

export type ComparedModel = {
  provider: string;
  name: string;
  /** API'de kullanılan model adı. */
  apiId: string;
  /** Giriş fiyatı, $ / 1M token (en düşük standart katman). */
  input: number;
  /** Çıkış fiyatı, $ / 1M token. */
  output: number;
  /** Uzun istem ya da yoğun saat gibi fiyatı değiştiren koşul. */
  priceNote?: Bilingual;
  /** Bağlam penceresi, token. */
  context: number;
  /** En uzun yanıt, token; şirket ayrıca belirtmediyse yok. */
  maxOutput?: number;
  speed: SpeedTier;
  inputs: Modality[];
  /** Düşünme / akıl yürütme kipi. */
  reasoning: Bilingual;
  /** Şirketin modeli tanımlama cümlesinden kısa özet. */
  strength: Bilingual;
};

export const MODELS: ComparedModel[] = [
  {
    provider: "anthropic",
    name: "Claude Fable 5.2",
    apiId: "claude-fable-5-2",
    input: 8,
    output: 40,
    context: 1_000_000,
    maxOutput: 128_000,
    speed: 1,
    inputs: ["text", "image"],
    reasoning: { tr: "Uyarlanır düşünme (hep açık)", en: "Adaptive thinking (always on)" },
    strength: {
      tr: "Zorlu akıl yürütme ve uzun soluklu ajan işleri",
      en: "Demanding reasoning and long-horizon agentic work",
    },
  },
  {
    provider: "anthropic",
    name: "Claude Opus 5.5",
    apiId: "claude-opus-5-5",
    input: 4,
    output: 20,
    context: 1_000_000,
    maxOutput: 128_000,
    speed: 2,
    inputs: ["text", "image"],
    reasoning: { tr: "Uyarlanır düşünme (hep açık)", en: "Adaptive thinking (always on)" },
    strength: {
      tr: "Uzun süren ajan kodlama ve bilgi işleri",
      en: "Long-running agentic coding and knowledge work",
    },
  },
  {
    provider: "anthropic",
    name: "Claude Sonnet 5.5",
    apiId: "claude-sonnet-5-5",
    input: 2,
    output: 10,
    context: 1_000_000,
    maxOutput: 128_000,
    speed: 3,
    inputs: ["text", "image"],
    reasoning: { tr: "Uyarlanır düşünme", en: "Adaptive thinking" },
    strength: {
      tr: "Hız ile zekânın en iyi dengesi",
      en: "Best combination of speed and intelligence",
    },
  },
  {
    provider: "anthropic",
    name: "Claude Haiku 5.5",
    apiId: "claude-haiku-5-5",
    input: 0.1,
    output: 0.5,
    priceNote: {
      tr: "100 bin token üstü istemde $0,50 / $2,50",
      en: "$0.50 / $2.50 for prompts over 100K tokens",
    },
    context: 1_000_000,
    maxOutput: 128_000,
    speed: 4,
    inputs: ["text", "image"],
    reasoning: { tr: "Uyarlanır düşünme", en: "Adaptive thinking" },
    strength: {
      tr: "Sınıflandırma, bilgi çıkarma gibi yüksek hacimli, gecikmeye duyarlı işler",
      en: "High-volume, latency-sensitive tasks like classification and extraction",
    },
  },
  {
    provider: "openai",
    name: "GPT-6.3 Astra",
    apiId: "gpt-6.3-astra",
    input: 8,
    output: 40,
    priceNote: {
      tr: "272 bin token üstü girişte $16 / $60",
      en: "$16 / $60 above 272K input tokens",
    },
    context: 1_050_000,
    maxOutput: 128_000,
    speed: 1,
    inputs: ["text", "image"],
    reasoning: { tr: "Ayarlanır akıl yürütme (low → max)", en: "Reasoning effort (low → max)" },
    strength: {
      tr: "Şirketin amiral gemisi; en zor projeler için",
      en: "Flagship model for the hardest projects",
    },
  },
  {
    provider: "openai",
    name: "GPT-6.2 Sol",
    apiId: "gpt-6.2-sol",
    input: 2,
    output: 10,
    priceNote: {
      tr: "272 bin token üstü girişte $4 / $15",
      en: "$4 / $15 above 272K input tokens",
    },
    context: 1_050_000,
    maxOutput: 128_000,
    speed: 2,
    inputs: ["text", "image"],
    reasoning: { tr: "Ayarlanır akıl yürütme (low → max)", en: "Reasoning effort (low → max)" },
    strength: {
      tr: "Kodlamadan ajanlara günlük işlerin genel modeli",
      en: "Go-to model for everyday work, from coding to agents",
    },
  },
  {
    provider: "openai",
    name: "GPT-6.1 Terra",
    apiId: "gpt-6.1-terra",
    input: 1,
    output: 5,
    priceNote: {
      tr: "272 bin token üstü girişte $2 / $7,50",
      en: "$2 / $7.50 above 272K input tokens",
    },
    context: 1_050_000,
    maxOutput: 128_000,
    speed: 3,
    inputs: ["text", "image"],
    reasoning: {
      tr: "Ayarlanır akıl yürütme (kapalı → max)",
      en: "Reasoning effort (none → max)",
    },
    strength: {
      tr: "Hızlı ve verimli; görsel akıl yürütme, bilgisayar kullanımı, yazı",
      en: "Fast and efficient: visual reasoning, computer use, writing",
    },
  },
  {
    provider: "openai",
    name: "GPT-6 Luna",
    apiId: "gpt-6-luna",
    input: 0.1,
    output: 0.5,
    priceNote: {
      tr: "272 bin token üstü girişte $0,20 / $0,75",
      en: "$0.20 / $0.75 above 272K input tokens",
    },
    context: 1_050_000,
    maxOutput: 128_000,
    speed: 4,
    inputs: ["text", "image"],
    reasoning: {
      tr: "Ayarlanır akıl yürütme (kapalı → max)",
      en: "Reasoning effort (none → max)",
    },
    strength: {
      tr: "En verimli model; odaklı, yüksek hacimli işler",
      en: "Most efficient model for focused, high-volume tasks",
    },
  },
  {
    provider: "google",
    name: "Gemini 4 Carbon",
    apiId: "gemini-4-carbon",
    input: 4,
    output: 20,
    context: 1_000_000,
    speed: 1,
    inputs: ["text", "image", "audio", "video"],
    reasoning: { tr: "Ayarlanır düşünme seviyeleri", en: "Configurable thinking levels" },
    strength: {
      tr: "En yetenekli akıl yürütme modeli; yazılım, matematik, bilim",
      en: "Most capable reasoning model: software, math, science",
    },
  },
  {
    provider: "google",
    name: "Gemini 4 Neon",
    apiId: "gemini-4-neon",
    input: 3,
    output: 15,
    context: 1_000_000,
    maxOutput: 64_000,
    speed: 2,
    inputs: ["text", "image", "audio", "video"],
    reasoning: { tr: "Düşünme modeli", en: "Thinking model" },
    strength: {
      tr: "Öncü seviye zekâ, işleri hızlı uçtan uca bitirir",
      en: "Frontier-level intelligence with fast end-to-end task completion",
    },
  },
  {
    provider: "google",
    name: "Gemini 4 Hydrogen",
    apiId: "gemini-4-hydrogen",
    input: 1.5,
    output: 7.5,
    priceNote: { tr: "Ücretsiz katmanı da var", en: "Also has a free tier" },
    context: 1_000_000,
    maxOutput: 64_000,
    speed: 3,
    inputs: ["text", "image", "audio", "video"],
    reasoning: { tr: "Düşünme modeli", en: "Thinking model" },
    strength: {
      tr: "Günlük kodlama ve ajan işleri için hızlı, verimli",
      en: "Fast and efficient for everyday coding and agentic workflows",
    },
  },
  {
    provider: "xai",
    name: "Grok 4.7",
    apiId: "grok-4.7",
    input: 2,
    output: 6,
    context: 500_000,
    speed: 2,
    inputs: ["text", "image"],
    reasoning: { tr: "Ayarlanır akıl yürütme", en: "Configurable reasoning effort" },
    strength: {
      tr: "Amiral gemisi; kod, sohbet ve ajan araç kullanımı",
      en: "Flagship for code, chat and agentic tool calling",
    },
  },
  {
    provider: "deepseek",
    name: "DeepSeek V4 Pro",
    apiId: "deepseek-v4-pro",
    input: 1.32,
    output: 3.96,
    priceNote: {
      tr: "Yoğun saat dışında yarı fiyat: $0,66 / $1,98",
      en: "Half price off-peak: $0.66 / $1.98",
    },
    context: 1_000_000,
    maxOutput: 384_000,
    speed: 2,
    inputs: ["text"],
    reasoning: { tr: "Düşünen ve düşünmeyen kip", en: "Thinking and non-thinking modes" },
    strength: {
      tr: "Şirketin en güçlü modeli, çok düşük fiyat",
      en: "The company's strongest model at a very low price",
    },
  },
  {
    provider: "deepseek",
    name: "DeepSeek V4.1 Flash",
    apiId: "deepseek-flash",
    input: 0.3,
    output: 1.2,
    priceNote: {
      tr: "Yoğun saat dışında yarı fiyat: $0,15 / $0,60",
      en: "Half price off-peak: $0.15 / $0.60",
    },
    context: 1_000_000,
    maxOutput: 384_000,
    speed: 4,
    inputs: ["text", "image"],
    reasoning: { tr: "Düşünen ve düşünmeyen kip", en: "Thinking and non-thinking modes" },
    strength: {
      tr: "Hızlı ve ucuz; görsel girdi destekli",
      en: "Fast and cheap, with image input",
    },
  },
  {
    provider: "mistral",
    name: "Mistral Large 4",
    apiId: "mistral-large-4",
    input: 0.7,
    output: 2.1,
    context: 1_000_000,
    speed: 2,
    inputs: ["text", "image"],
    reasoning: { tr: "Karma: talimat + akıl yürütme", en: "Hybrid instruct + reasoning" },
    strength: {
      tr: "Açık ağırlıklı; ajan kodlama ve siber güvenlik",
      en: "Open-weight; agentic coding and cybersecurity",
    },
  },
];
