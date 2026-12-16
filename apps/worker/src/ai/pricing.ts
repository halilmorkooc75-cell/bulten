/**
 * Milyon token başına USD fiyatları. Kaynak: Claude API fiyat listesi (Aralık 2026).
 * Listede olmayan model için maliyet bilinmediğinden bütçe korumalı tarafta
 * kalmak adına pahalı bir varsayılan kullanılır.
 */
const PRICES: Record<string, { input: number; output: number }> = {
  "claude-haiku-5-5": { input: 0.1, output: 0.5 },
  "claude-sonnet-5-5": { input: 2, output: 10 },
  "claude-opus-5-5": { input: 4, output: 20 },
};
const FALLBACK = { input: 10, output: 50 };

export function costUsd(model: string, inputTokens: number, outputTokens: number): number {
  // Gemini ücretsiz katmanda kullanılır; ücretli plana geçilirse buraya fiyat eklenmeli.
  if (model.startsWith("gemini-")) return 0;
  const price = PRICES[model] ?? FALLBACK;
  return (inputTokens * price.input + outputTokens * price.output) / 1_000_000;
}
