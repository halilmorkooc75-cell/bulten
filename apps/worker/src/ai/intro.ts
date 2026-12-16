import Anthropic from "@anthropic-ai/sdk";
import { SummaryRejectedError } from "./types";

export interface IntroInput {
  issueTitle: string;
  stories: { title: string; whatHappened: string; whyItMatters: string }[];
}

export interface IntroResult {
  text: string;
  model: string;
  usage: { inputTokens: number; outputTokens: number };
}

/** Bülten giriş yazısı taslağı üreten sağlayıcı. */
export interface IntroWriter {
  write(input: IntroInput): Promise<IntroResult>;
}

export const INTRO_SYSTEM_PROMPT = `Sen Türkçe bir yapay zekâ haber bülteninin editörüsün. Sana bu sayıdaki haberlerin kartları verilecek. Bültenin başına konacak kısa bir giriş yazısı taslağı hazırla.

- 2-3 kısa paragraf, toplam en çok 120 kelime.
- Haftanın genel temasını ya da en önemli 2-3 gelişmeyi öne çıkar; her haberi tek tek sayma.
- Sıcak ama abartısız, profesyonel bir dil kullan. Ünlem, emoji ve klişe ("heyecan verici bir hafta") kullanma.
- Yalnızca kartlarda yazan bilgileri kullan; yeni rakam, isim veya iddia ekleme.
- Yalnızca giriş metnini yaz: başlık, selamlama satırı ya da imza ekleme.`;

export function buildIntroPrompt(input: IntroInput): string {
  const cards = input.stories.map(
    (story, i) =>
      `<haber no="${i + 1}">\n<baslik>${story.title}</baslik>\n<ne_oldu>${story.whatHappened}</ne_oldu>\n<neden_onemli>${story.whyItMatters}</neden_onemli>\n</haber>`,
  );
  return `Bülten: ${input.issueTitle}\n\n${cards.join("\n\n")}`;
}

/**
 * Giriş yazısı haftada bir yazıldığı için daha güçlü bir model (Sonnet 5.5)
 * kullanılır. Güvenlik sınıflandırıcısı yanlışlıkla reddederse API isteği
 * sunucu tarafında yedek modelle tekrar dener.
 */
export class ClaudeIntroWriter implements IntroWriter {
  constructor(
    private readonly client: Anthropic,
    private readonly model: string,
  ) {}

  async write(input: IntroInput): Promise<IntroResult> {
    const response = await this.client.beta.messages.create({
      model: this.model,
      max_tokens: 8000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "medium" },
      system: INTRO_SYSTEM_PROMPT,
      messages: [{ role: "user", content: buildIntroPrompt(input) }],
    });

    if (response.stop_reason === "refusal") {
      throw new SummaryRejectedError("Model giriş yazısını reddetti");
    }
    if (response.stop_reason === "max_tokens") {
      throw new Error("Giriş yazısı token sınırına takıldı");
    }
    const text = response.content
      .flatMap((block) => (block.type === "text" ? [block.text] : []))
      .join("")
      .trim();
    if (!text) throw new Error("Model boş giriş yazısı döndürdü");

    return {
      text,
      model: response.model,
      usage: {
        inputTokens: response.usage.input_tokens,
        outputTokens: response.usage.output_tokens,
      },
    };
  }
}
