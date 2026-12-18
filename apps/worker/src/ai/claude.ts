import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { z } from "zod";
import { cleanModelRelease } from "./model-release";
import { buildUserPrompt, SYSTEM_PROMPT } from "./prompt";
import {
  CATEGORY_SLUGS,
  SummaryRejectedError,
  type SummaryInput,
  type SummaryResult,
  type Summarizer,
} from "./types";

const SummarySchema = z.object({
  title: z.string(),
  whatHappened: z.string(),
  whyItMatters: z.string(),
  aiBrief: z.string(),
  aiOpinion: z.string(),
  marketMoving: z.boolean(),
  modelRelease: z
    .object({
      company: z.string(),
      model: z.string(),
      status: z.enum(["released", "announced"]),
      date: z.string().nullable(),
      expected: z.string().nullable(),
    })
    .nullable(),
  categories: z.array(z.enum(CATEGORY_SLUGS)),
  importance: z.number().int(),
});

/** Claude ile özet: yapılandırılmış çıktı (JSON şeması) sayesinde her kart aynı biçimde döner. */
export class ClaudeSummarizer implements Summarizer {
  constructor(
    private readonly client: Anthropic,
    readonly model: string,
  ) {}

  async summarize(input: SummaryInput): Promise<SummaryResult> {
    const response = await this.client.messages.parse({
      model: this.model,
      max_tokens: 4000,
      // Kısa, kalıbı belli bir görev: düşük efor yeterli ve ucuz.
      output_config: { effort: "low", format: zodOutputFormat(SummarySchema) },
      system: SYSTEM_PROMPT,
      messages: [{ role: "user", content: buildUserPrompt(input) }],
    });

    if (response.stop_reason === "refusal") {
      throw new SummaryRejectedError(
        `Model özetlemeyi reddetti (${response.stop_details?.category ?? "kategori yok"})`,
      );
    }
    if (response.stop_reason === "max_tokens") {
      throw new Error("Özet token sınırına takıldı");
    }
    const parsed = response.parsed_output;
    if (!parsed) throw new Error("Modelin çıktısı şemaya uymadı");

    return {
      output: {
        title: parsed.title.trim(),
        whatHappened: parsed.whatHappened.trim(),
        whyItMatters: parsed.whyItMatters.trim(),
        aiBrief: parsed.aiBrief.trim() || null,
        aiOpinion: parsed.aiOpinion.trim() || null,
        marketMoving: parsed.marketMoving,
        modelRelease: cleanModelRelease(parsed.modelRelease),
        categories: parsed.categories.length ? [...new Set(parsed.categories)] : ["diger"],
        importance: Math.min(Math.max(parsed.importance, 1), 5),
      },
      model: response.model,
      usage: {
        inputTokens: response.usage.input_tokens,
        outputTokens: response.usage.output_tokens,
      },
    };
  }
}
