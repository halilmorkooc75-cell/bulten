import { homedir } from "node:os";
let engine;
export async function translate(text) {
  if (!text) return text;
  if (!engine) {
    const { pipeline, env } = await import("@huggingface/transformers");
    env.cacheDir = homedir() + "/.cache/bulten-translation";
    engine = await pipeline("translation", "Xenova/opus-mt-tr-en", { dtype: "q8", device: "cpu" });
  }
  const parts = [];
  for (const word of text.split(/\s+/)) {
    if (!parts.length || parts.at(-1).length + word.length > 340) parts.push(word);
    else parts[parts.length - 1] += " " + word;
  }
  const out = [];
  for (const part of parts) {
    const [result] = await engine(part, { max_new_tokens: 256 });
    if (!result.translation_text?.trim()) throw new Error("Empty translation");
    out.push(result.translation_text.trim());
  }
  return out.join(" ");
}

