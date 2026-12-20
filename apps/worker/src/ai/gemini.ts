import { z } from "zod";
import {
  INTRO_SYSTEM_PROMPT,
  buildIntroPrompt,
  type IntroInput,
  type IntroResult,
  type IntroWriter,
} from "./intro";
import { cardHasForeignScript } from "./language";
import { cleanSentiments } from "./sentiment";
import { SYSTEM_PROMPT, buildUserPrompt } from "./prompt";
import {
  CATEGORY_SLUGS,
  RateLimitedError,
  SummaryRejectedError,
  type BatchSummarizer,
  type SummaryInput,
  type SummaryOutput,
  type SummaryResult,
  type Summarizer,
} from "./types";

/**
 * Google Gemini (Interactions API). Ücretsiz katmanı olduğu için ücretsiz
 * barındırmada varsayılan özetleyicidir. Ücretsiz katmanda Google gönderilen
 * metni ürün geliştirmede kullanabilir; burada yalnızca herkese açık haber
 * metinleri gönderilir.
 */
const ENDPOINT = "https://generativelanguage.googleapis.com/v1beta/interactions";
const API_REVISION = "2026-05-20";

const CardSchema = z.object({
  title: z.string(),
  whatHappened: z.string(),
  whyItMatters: z.string(),
  // Yapay zekâ görüşü isteğe bağlı: eksik ya da bozuksa kart yine yayımlanır.
  aiBrief: z.string().nullish().catch(null),
  aiOpinion: z.string().nullish().catch(null),
  // Kırmızı başlık işareti isteğe bağlı: eksik ya da bozuksa normal başlık.
  marketMoving: z.boolean().nullish().catch(null),
  // Duygu göstergesi isteğe bağlı: eksik ya da bozuksa boş liste.
  companySentiments: z
    .array(z.object({ name: z.string(), score: z.number() }).nullable().catch(null))
    .nullish()
    .catch(null),
  categories: z.array(z.string()),
  importance: z.number(),
});

const CARD_JSON_SCHEMA = {
  type: "object",
  properties: {
    title: { type: "string" },
    whatHappened: { type: "string" },
    whyItMatters: { type: "string" },
    aiBrief: { type: "string" },
    aiOpinion: { type: "string" },
    marketMoving: { type: "boolean" },
    companySentiments: {
      type: "array",
      items: {
        type: "object",
        properties: {
          name: { type: "string" },
          score: { type: "integer", minimum: -2, maximum: 2 },
        },
        required: ["name", "score"],
      },
    },
    categories: { type: "array", items: { type: "string", enum: [...CATEGORY_SLUGS] } },
    importance: { type: "integer", minimum: 1, maximum: 5 },
  },
  required: ["title", "whatHappened", "whyItMatters", "categories", "importance"],
};

const BATCH_JSON_SCHEMA = {
  type: "object",
  properties: {
    cards: {
      type: "array",
      items: {
        type: "object",
        properties: { no: { type: "integer" }, ...CARD_JSON_SCHEMA.properties },
        required: ["no", ...CARD_JSON_SCHEMA.required],
      },
    },
  },
  required: ["cards"],
};

const BATCH_INSTRUCTIONS = `Sana birden çok, birbirinden bağımsız hikâye verilecek. Her <hikaye no="..."> için yukarıdaki kurallarla ayrı bir kart hazırla ve kartın "no" alanına hikâyenin numarasını yaz. Hikâyeleri birbirine karıştırma; her kart yalnızca kendi hikâyesindeki kaynakları kullanır.`;

interface InteractionResponse {
  status?: string;
  model?: string;
  steps?: { type?: string; content?: { type?: string; text?: string }[] }[];
  usage?: {
    total_input_tokens?: number;
    total_output_tokens?: number;
    total_thought_tokens?: number;
  };
  error?: { message?: string };
}

interface CallResult {
  text: string;
  model: string;
  usage: { inputTokens: number; outputTokens: number };
}

/** Google'ın geçici yoğunluk hataları (ör. 503 "high demand"); biraz sonra yeniden denenebilir. */
export class GeminiBusyError extends Error {}
/** Yanıt süre sınırında gelmedi; aynı modeli beklemek yerine yedek modele geçilir. */
export class GeminiTimeoutError extends GeminiBusyError {}

const BUSY_STATUSES = new Set([500, 502, 503, 504]);
/** Yoğunluk hatasında aynı modelle yeniden denemeden önce beklenecek süreler. */
const DEFAULT_RETRY_DELAYS_MS = [5_000, 15_000];

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export class GeminiClient {
  constructor(
    private readonly apiKey: string,
    private readonly fetchImpl: typeof fetch = fetch,
    private readonly retryDelaysMs: number[] = DEFAULT_RETRY_DELAYS_MS,
    private readonly timeoutMs = 120_000,
  ) {}

  /** İsteği gönderir; Google yoğunsa birkaç kez bekleyip yeniden dener. */
  async create(body: Record<string, unknown>): Promise<CallResult> {
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.createOnce(body);
      } catch (error) {
        const delay = this.retryDelaysMs[attempt];
        if (!(error instanceof GeminiBusyError) || error instanceof GeminiTimeoutError) throw error;
        if (delay === undefined) throw error;
        console.warn(
          `[gemini] ${String(body.model)} yoğun, ${delay / 1000} sn sonra yeniden denenecek`,
        );
        await sleep(delay);
      }
    }
  }

  private async createOnce(body: Record<string, unknown>): Promise<CallResult> {
    let response: Response;
    try {
      response = await this.fetchImpl(ENDPOINT, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-goog-api-key": this.apiKey,
          "api-revision": API_REVISION,
        },
        // Konuşma geçmişi gerekmiyor; Google tarafında saklanmasın.
        body: JSON.stringify({ ...body, store: false }),
        signal: AbortSignal.timeout(this.timeoutMs),
      });
    } catch (error) {
      const name = (error as Error).name;
      if (name === "TimeoutError" || name === "AbortError") {
        throw new GeminiTimeoutError(`Gemini ${this.timeoutMs / 1000} sn içinde yanıt vermedi`);
      }
      throw error;
    }

    if (response.status === 429) {
      throw new RateLimitedError("Gemini hız/kota sınırı doldu (429)");
    }
    const raw: unknown = await response.json().catch(() => ({}));
    // Hata yanıtı bazen tek elemanlı bir dizi olarak gelir.
    const data = (Array.isArray(raw) ? raw[0] : raw) as InteractionResponse;
    if (BUSY_STATUSES.has(response.status)) {
      throw new GeminiBusyError(
        `Gemini hatası ${response.status}: ${data?.error?.message ?? "bilinmiyor"}`,
      );
    }
    if (!response.ok) {
      throw new Error(`Gemini hatası ${response.status}: ${data?.error?.message ?? "bilinmiyor"}`);
    }
    if (data.status === "incomplete") throw new Error("Gemini yanıtı token sınırına takıldı");
    if (data.status && data.status !== "completed") {
      throw new SummaryRejectedError(`Gemini yanıtı tamamlanmadı (${data.status})`);
    }

    const text = (data.steps ?? [])
      .filter((step) => step.type === "model_output")
      .flatMap((step) => step.content ?? [])
      .flatMap((part) => (part.type === "text" && part.text ? [part.text] : []))
      .join("")
      .trim();
    if (!text) throw new SummaryRejectedError("Gemini boş yanıt döndürdü");

    return {
      text,
      model: data.model ?? String(body.model),
      usage: {
        inputTokens: data.usage?.total_input_tokens ?? 0,
        outputTokens:
          (data.usage?.total_output_tokens ?? 0) + (data.usage?.total_thought_tokens ?? 0),
      },
    };
  }
}

function toOutput(card: z.infer<typeof CardSchema>): SummaryOutput {
  const categories = card.categories.filter((c): c is SummaryOutput["categories"][number] =>
    (CATEGORY_SLUGS as readonly string[]).includes(c),
  );
  return {
    title: card.title.trim(),
    whatHappened: card.whatHappened.trim(),
    whyItMatters: card.whyItMatters.trim(),
    aiBrief: card.aiBrief?.trim() || null,
    aiOpinion: card.aiOpinion?.trim() || null,
    marketMoving: card.marketMoving === true,
    companySentiments: cleanSentiments(card.companySentiments),
    categories: categories.length ? [...new Set(categories)] : ["diger"],
    importance: Math.min(Math.max(Math.round(card.importance), 1), 5),
  };
}

function parseJson(text: string): unknown {
  // Model nadiren JSON'u ``` bloğuna sarar.
  const cleaned = text.replace(/^```(?:json)?\s*|\s*```$/g, "");
  return JSON.parse(cleaned);
}

export class GeminiSummarizer implements Summarizer, BatchSummarizer {
  constructor(
    private readonly client: GeminiClient,
    readonly model: string,
    /** Ana model yoğun olduğunda sırayla denenecek yedek modeller. */
    private readonly fallbackModels: string[] = [],
  ) {}

  /** Ana model yoğunsa (503 vb.) aynı isteği yedek modellerle dener. */
  private async call(body: Record<string, unknown>): Promise<CallResult> {
    const models = [...new Set([this.model, ...this.fallbackModels])];
    let lastError: unknown;
    for (const model of models) {
      try {
        return await this.client.create({ ...body, model });
      } catch (error) {
        if (!(error instanceof GeminiBusyError)) throw error;
        lastError = error;
        console.warn(`[gemini] ${model} şu an yoğun; varsa yedek modele geçiliyor`);
      }
    }
    throw lastError;
  }

  async summarize(input: SummaryInput): Promise<SummaryResult> {
    const result = await this.call({
      system_instruction: SYSTEM_PROMPT,
      input: buildUserPrompt(input),
      generation_config: { max_output_tokens: 4000 },
      response_format: { type: "text", mime_type: "application/json", schema: CARD_JSON_SCHEMA },
    });
    const card = CardSchema.safeParse(parseJson(result.text));
    if (!card.success) throw new Error("Gemini çıktısı şemaya uymadı");
    if (cardHasForeignScript(card.data)) {
      throw new SummaryRejectedError("Gemini kartı Türkçeye çevirmeden döndürdü");
    }
    return { output: toOutput(card.data), model: result.model, usage: result.usage };
  }

  async summarizeMany(inputs: SummaryInput[]): Promise<(SummaryResult | null)[]> {
    if (inputs.length === 0) return [];
    if (inputs.length === 1) return [await this.summarize(inputs[0]!)];

    const stories = inputs.map(
      (input, index) => `<hikaye no="${index + 1}">\n${buildUserPrompt(input)}\n</hikaye>`,
    );
    const result = await this.call({
      system_instruction: `${SYSTEM_PROMPT}\n\n${BATCH_INSTRUCTIONS}`,
      input: stories.join("\n\n"),
      generation_config: { max_output_tokens: Math.min(3000 * inputs.length, 60_000) },
      response_format: { type: "text", mime_type: "application/json", schema: BATCH_JSON_SCHEMA },
    });

    const parsed = z
      .object({ cards: z.array(CardSchema.extend({ no: z.number() }).loose()) })
      .safeParse(parseJson(result.text));
    if (!parsed.success) throw new Error("Gemini toplu çıktısı şemaya uymadı");

    // Kullanım tek istek için gelir; kayıtlara hikâye başına eşit pay yazılır.
    const share = {
      inputTokens: Math.round(result.usage.inputTokens / inputs.length),
      outputTokens: Math.round(result.usage.outputTokens / inputs.length),
    };
    const byNo = new Map(parsed.data.cards.map((card) => [Math.round(card.no), card]));
    return inputs.map((_, index) => {
      const card = byNo.get(index + 1);
      if (!card) return null;
      // Kaynağın dilinde (Çince, Korece…) kalan kart yayımlanmaz; hikâye sonra yeniden denenir.
      if (cardHasForeignScript(card)) {
        console.warn(`[gemini] ${index + 1}. kart Türkçeye çevrilmemiş geldi; atlandı`);
        return null;
      }
      return { output: toOutput(card), model: result.model, usage: share };
    });
  }
}

export class GeminiIntroWriter implements IntroWriter {
  constructor(
    private readonly client: GeminiClient,
    private readonly model: string,
  ) {}

  async write(input: IntroInput): Promise<IntroResult> {
    const result = await this.client.create({
      model: this.model,
      system_instruction: INTRO_SYSTEM_PROMPT,
      input: buildIntroPrompt(input),
      generation_config: { max_output_tokens: 8000 },
    });
    return { text: result.text, model: result.model, usage: result.usage };
  }
}
