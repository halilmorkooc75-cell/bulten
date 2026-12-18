import { pathToFileURL } from "node:url";

type Copy = {
  title: string;
  whatHappened: string;
  whyItMatters: string;
  aiBrief?: string | null;
  aiOpinion?: string | null;
};
let offline = false;

// Translate before opening a transaction. Scheduled backfill retries on failure.
export async function englishCopy(input: Copy) {
  const file = process.env.BULTEN_OPUS;
  if (!file || offline) return;
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const run = async () => {
      const { translate } = (await import(pathToFileURL(file).href)) as {
        translate: (text: string) => Promise<string>;
      };
      return {
        lang: "en",
        model: "opus-tr-en-v1",
        title: await translate(input.title),
        whatHappened: await translate(input.whatHappened),
        whyItMatters: await translate(input.whyItMatters),
        aiBrief: input.aiBrief ? await translate(input.aiBrief) : null,
        aiOpinion: input.aiOpinion ? await translate(input.aiOpinion) : null,
      };
    };
    return await Promise.race([
      run(),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error("Timeout")), 90000);
      }),
    ]);
  } catch {
    offline = true;
    console.warn("English translation deferred to scheduled backfill");
  } finally {
    clearTimeout(timer);
  }
}
