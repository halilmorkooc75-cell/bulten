import Anthropic from "@anthropic-ai/sdk";
import { ClaudeSummarizer } from "./claude";
import { GeminiClient, GeminiIntroWriter, GeminiSummarizer } from "./gemini";
import { ClaudeIntroWriter, type IntroWriter } from "./intro";
import type { BatchSummarizer, Summarizer } from "./types";

export interface AiProvider {
  name: string;
  summaryModel: string;
  summarizer: Summarizer;
  /** Yalnızca toplu özet destekleyen sağlayıcıda dolu. */
  batchSummarizer?: BatchSummarizer;
  introWriter: IntroWriter;
}

/** GEMINI_API_KEY varsa Gemini (ücretsiz katman), yoksa ANTHROPIC_API_KEY ile Claude. */
export function createAiProvider(env: {
  GEMINI_API_KEY?: string;
  GEMINI_MODEL: string;
  GEMINI_INTRO_MODEL: string;
  ANTHROPIC_API_KEY?: string;
  SUMMARY_MODEL: string;
  INTRO_MODEL: string;
}): AiProvider | null {
  if (env.GEMINI_API_KEY) {
    const client = new GeminiClient(env.GEMINI_API_KEY);
    const summarizer = new GeminiSummarizer(client, env.GEMINI_MODEL, [env.GEMINI_INTRO_MODEL]);
    return {
      name: "Gemini",
      summaryModel: env.GEMINI_MODEL,
      summarizer,
      batchSummarizer: summarizer,
      introWriter: new GeminiIntroWriter(client, env.GEMINI_INTRO_MODEL),
    };
  }
  if (env.ANTHROPIC_API_KEY) {
    const anthropic = new Anthropic({ apiKey: env.ANTHROPIC_API_KEY });
    return {
      name: "Claude",
      summaryModel: env.SUMMARY_MODEL,
      summarizer: new ClaudeSummarizer(anthropic, env.SUMMARY_MODEL),
      introWriter: new ClaudeIntroWriter(anthropic, env.INTRO_MODEL),
    };
  }
  return null;
}
