import { describe, expect, it, vi } from "vitest";
import {
  GeminiBusyError,
  GeminiClient,
  GeminiIntroWriter,
  GeminiSummarizer,
} from "../src/ai/gemini";
import { costUsd } from "../src/ai/pricing";
import { RateLimitedError, SummaryRejectedError } from "../src/ai/types";

const input = (title: string) => ({
  items: [{ sourceName: "Example Blog", title, url: "https://example.com/x", content: "Body." }],
});

/** Gerçek ağa çıkmayan sahte fetch; Interactions API yanıtını taklit eder. */
function fakeFetch(body: unknown, status = 200) {
  return vi.fn().mockResolvedValue(
    new Response(JSON.stringify(body), {
      status,
      headers: { "content-type": "application/json" },
    }),
  );
}

function interaction(text: string, extra: Record<string, unknown> = {}) {
  return {
    status: "completed",
    model: "gemini-3.5-flash-lite",
    steps: [{ type: "model_output", content: [{ type: "text", text }] }],
    usage: { total_input_tokens: 900, total_output_tokens: 300, total_thought_tokens: 0 },
    ...extra,
  };
}

const card = {
  title: "  Örnek model duyuruldu ",
  whatHappened: "Yeni model çıktı.",
  whyItMatters: "Daha ucuz.",
  aiBrief: " Yeni ve daha ucuz bir model çıktı. ",
  aiOpinion: "Fiyat avantajı rakipleri zorlayabilir.",
  marketMoving: true,
  companySentiments: [
    { name: "Örnek AI", score: 1 },
    { name: "Rakip", score: -3 },
  ],
  categories: ["llm", "llm", "uydurma"],
  importance: 9,
};

describe("GeminiSummarizer", () => {
  it("sends a structured-output request and maps one card", async () => {
    const fetch = fakeFetch(interaction(JSON.stringify(card)));
    const summarizer = new GeminiSummarizer(
      new GeminiClient("key", fetch),
      "gemini-3.5-flash-lite",
    );

    const result = await summarizer.summarize(input("Example"));

    expect(result.output).toEqual({
      title: "Örnek model duyuruldu",
      whatHappened: "Yeni model çıktı.",
      whyItMatters: "Daha ucuz.",
      aiBrief: "Yeni ve daha ucuz bir model çıktı.",
      aiOpinion: "Fiyat avantajı rakipleri zorlayabilir.",
      marketMoving: true,
      companySentiments: [
        { name: "Örnek AI", score: 1 },
        { name: "Rakip", score: -2 },
      ],
      categories: ["llm"],
      importance: 5,
    });
    expect(result.usage).toEqual({ inputTokens: 900, outputTokens: 300 });

    const [url, init] = fetch.mock.calls[0]!;
    expect(url).toBe("https://generativelanguage.googleapis.com/v1beta/interactions");
    expect(init.headers["x-goog-api-key"]).toBe("key");
    const body = JSON.parse(init.body);
    expect(body).toMatchObject({
      model: "gemini-3.5-flash-lite",
      store: false,
      response_format: { mime_type: "application/json" },
    });
    expect(body.system_instruction).toContain("Türkçe");
  });

  it("rejects a card left in Korean or Chinese", async () => {
    const korean = { ...card, title: "신한카드, 에이전틱 AI 생태계 공로로 부총리 표창 수상" };
    const summarizer = new GeminiSummarizer(
      new GeminiClient("key", fakeFetch(interaction(JSON.stringify(korean)))),
      "gemini-3.5-flash-lite",
    );
    await expect(summarizer.summarize(input("Example"))).rejects.toBeInstanceOf(
      SummaryRejectedError,
    );

    const chinese = { ...card, no: 2, whatHappened: "百度发布了新的人工智能模型，性能大幅提升。" };
    const batch = new GeminiSummarizer(
      new GeminiClient(
        "key",
        fakeFetch(interaction(JSON.stringify({ cards: [{ ...card, no: 1 }, chinese] }))),
      ),
      "gemini-3.5-flash-lite",
    );
    const results = await batch.summarizeMany([input("A"), input("B")]);
    expect(results[0]?.output.title).toBe("Örnek model duyuruldu");
    expect(results[1]).toBeNull();
  });

  it("summarizes many stories in one request and matches cards by number", async () => {
    const cards = [
      {
        ...card,
        no: 2,
        title: "İkinci",
        marketMoving: undefined,
        companySentiments: "bozuk",
      },
      // Yapay zekâ görüşü eksik ya da bozuk gelse de kart yayımlanabilir olmalı.
      { ...card, no: 1, title: "Birinci", aiBrief: undefined, aiOpinion: 42, marketMoving: "evet" },
    ];
    const fetch = fakeFetch(interaction("```json\n" + JSON.stringify({ cards }) + "\n```"));
    const summarizer = new GeminiSummarizer(
      new GeminiClient("key", fetch),
      "gemini-3.5-flash-lite",
    );

    const results = await summarizer.summarizeMany([input("A"), input("B"), input("C")]);

    expect(fetch).toHaveBeenCalledTimes(1);
    expect(results.map((r) => r?.output.title ?? null)).toEqual(["Birinci", "İkinci", null]);
    expect(results[0]!.output).toMatchObject({
      aiBrief: null,
      aiOpinion: null,
      marketMoving: false,
    });
    // Önem işareti gelmezse normal (kırmızı olmayan) başlık.
    expect(results[1]!.output.marketMoving).toBe(false);
    // Duygu puanları bozuk gelirse kart yine yayımlanır, liste boş kalır.
    expect(results[1]!.output.companySentiments).toEqual([]);
    expect(results[1]!.output.aiOpinion).toBe("Fiyat avantajı rakipleri zorlayabilir.");
    // Kullanım hikâyelere bölünür.
    expect(results[0]!.usage).toEqual({ inputTokens: 300, outputTokens: 100 });
    expect(JSON.parse(fetch.mock.calls[0]![1].body).input).toContain('<hikaye no="3">');
  });

  it("reports quota exhaustion as a rate limit", async () => {
    const summarizer = new GeminiSummarizer(
      new GeminiClient("key", fakeFetch({ error: { message: "quota" } }, 429)),
      "gemini-3.5-flash-lite",
    );
    await expect(summarizer.summarize(input("A"))).rejects.toBeInstanceOf(RateLimitedError);
  });

  it("retries a busy (503) model and then falls back to the backup model", async () => {
    const busy = () =>
      new Response(JSON.stringify({ error: { message: "high demand" } }), { status: 503 });
    const ok = () =>
      new Response(JSON.stringify(interaction(JSON.stringify(card))), { status: 200 });
    const fetch = vi
      .fn()
      .mockImplementationOnce(async () => busy())
      .mockImplementationOnce(async () => busy())
      .mockImplementationOnce(async () => ok());
    const summarizer = new GeminiSummarizer(new GeminiClient("key", fetch, [0]), "lite", ["flash"]);

    const result = await summarizer.summarize(input("A"));

    expect(result.output.title).toBe("Örnek model duyuruldu");
    const models = fetch.mock.calls.map((call) => JSON.parse(call[1].body).model);
    expect(models).toEqual(["lite", "lite", "flash"]);
  });

  it("gives up with a busy error when every model is busy", async () => {
    const fetch = vi.fn(
      async () =>
        new Response(JSON.stringify({ error: { message: "high demand" } }), { status: 503 }),
    );
    const summarizer = new GeminiSummarizer(new GeminiClient("key", fetch, []), "lite", ["flash"]);
    await expect(summarizer.summarize(input("A"))).rejects.toBeInstanceOf(GeminiBusyError);
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it("moves to the backup model right away when the main model times out", async () => {
    const fetch = vi
      .fn()
      .mockImplementationOnce(async () => {
        throw new DOMException("timed out", "TimeoutError");
      })
      .mockImplementationOnce(
        async () =>
          new Response(JSON.stringify(interaction(JSON.stringify(card))), { status: 200 }),
      );
    const summarizer = new GeminiSummarizer(new GeminiClient("key", fetch, [0, 0]), "lite", [
      "flash",
    ]);
    await summarizer.summarize(input("A"));
    const models = fetch.mock.calls.map((call) => JSON.parse(call[1].body).model);
    expect(models).toEqual(["lite", "flash"]);
  });

  it("reads the error message from an array-shaped error body", async () => {
    const summarizer = new GeminiSummarizer(
      new GeminiClient("key", fakeFetch([{ error: { message: "API key not valid." } }], 400)),
      "m",
    );
    await expect(summarizer.summarize(input("A"))).rejects.toThrow(/400: API key not valid/);
  });

  it("rejects an incomplete or failed interaction", async () => {
    const failed = new GeminiSummarizer(
      new GeminiClient("key", fakeFetch(interaction("", { status: "failed" }))),
      "m",
    );
    await expect(failed.summarize(input("A"))).rejects.toBeInstanceOf(SummaryRejectedError);
  });
});

describe("GeminiIntroWriter", () => {
  it("returns the plain text", async () => {
    const writer = new GeminiIntroWriter(
      new GeminiClient("key", fakeFetch(interaction("Bu hafta..."))),
      "gemini-3.8-flash",
    );
    const result = await writer.write({ issueTitle: "Sayı 1", stories: [] });
    expect(result.text).toBe("Bu hafta...");
  });
});

describe("costUsd", () => {
  it("counts Gemini free tier as zero", () => {
    expect(costUsd("gemini-3.5-flash-lite", 1_000_000, 1_000_000)).toBe(0);
  });
});
