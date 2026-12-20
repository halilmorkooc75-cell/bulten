import type Anthropic from "@anthropic-ai/sdk";
import { describe, expect, it, vi } from "vitest";
import { ClaudeSummarizer } from "../src/ai/claude";
import { buildUserPrompt } from "../src/ai/prompt";
import { SummaryRejectedError } from "../src/ai/types";

const input = {
  items: [
    {
      sourceName: "Example Blog",
      title: "Introducing Example Model 2",
      url: "https://example.com/m2",
      content: "Faster and cheaper.",
    },
  ],
};

/** Yalnızca messages.parse'ı taklit eden sahte istemci; gerçek API çağrısı yapılmaz. */
function fakeClient(response: Record<string, unknown>) {
  const parse = vi.fn().mockResolvedValue({
    model: "claude-haiku-5-5",
    usage: { input_tokens: 1200, output_tokens: 300 },
    stop_reason: "end_turn",
    stop_details: null,
    ...response,
  });
  return { client: { messages: { parse } } as unknown as Anthropic, parse };
}

describe("ClaudeSummarizer", () => {
  it("sends the system prompt and structured output format, and maps the result", async () => {
    const { client, parse } = fakeClient({
      parsed_output: {
        title: "  Example Model 2 duyuruldu ",
        whatHappened: "Yeni model çıktı.",
        whyItMatters: "Daha ucuz.",
        aiBrief: "Daha ucuz bir model.",
        aiOpinion: "  ",
        marketMoving: true,
        companySentiments: [
          { name: " Example AI ", score: 7 },
          { name: "example ai", score: -1 },
        ],
        categories: ["llm", "llm"],
        importance: 9,
      },
    });

    const result = await new ClaudeSummarizer(client, "claude-haiku-5-5").summarize(input);

    const request = parse.mock.calls[0]![0];
    expect(request.model).toBe("claude-haiku-5-5");
    expect(request.output_config.effort).toBe("low");
    expect(request.output_config.format).toBeDefined();
    expect(request.system).toContain("Yalnızca verilen kaynak metinlerdeki bilgileri kullan");
    expect(result).toEqual({
      output: {
        title: "Example Model 2 duyuruldu",
        whatHappened: "Yeni model çıktı.",
        whyItMatters: "Daha ucuz.",
        aiBrief: "Daha ucuz bir model.",
        aiOpinion: null,
        marketMoving: true,
        companySentiments: [{ name: "Example AI", score: 2 }],
        categories: ["llm"],
        importance: 5,
      },
      model: "claude-haiku-5-5",
      usage: { inputTokens: 1200, outputTokens: 300 },
    });
  });

  it("falls back to the 'diger' category when none is given", async () => {
    const { client } = fakeClient({
      parsed_output: {
        title: "t",
        whatHappened: "w",
        whyItMatters: "y",
        aiBrief: "b",
        aiOpinion: "o",
        marketMoving: false,
        companySentiments: [],
        categories: [],
        importance: 0,
      },
    });
    const result = await new ClaudeSummarizer(client, "claude-haiku-5-5").summarize(input);
    expect(result.output.categories).toEqual(["diger"]);
    expect(result.output.importance).toBe(1);
  });

  it("raises SummaryRejectedError on a refusal", async () => {
    const { client } = fakeClient({
      stop_reason: "refusal",
      stop_details: { type: "refusal", category: "cyber", explanation: null },
      parsed_output: null,
    });
    await expect(
      new ClaudeSummarizer(client, "claude-haiku-5-5").summarize(input),
    ).rejects.toBeInstanceOf(SummaryRejectedError);
  });

  it("fails when the output does not match the schema", async () => {
    const { client } = fakeClient({ parsed_output: null });
    await expect(new ClaudeSummarizer(client, "claude-haiku-5-5").summarize(input)).rejects.toThrow(
      /şemaya uymadı/,
    );
  });
});

describe("buildUserPrompt", () => {
  it("wraps every source and marks missing text", () => {
    const prompt = buildUserPrompt({
      items: [
        ...input.items,
        { sourceName: "HN", title: "Discussion", url: "https://hn", content: null },
      ],
    });
    expect(prompt).toContain('<kaynak no="1" ad="Example Blog">');
    expect(prompt).toContain('<kaynak no="2" ad="HN">');
    expect(prompt).toContain("(metin yok, yalnızca başlık)");
  });
});
