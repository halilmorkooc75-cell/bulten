"use client";

import { useRef, useState } from "react";
import { QUESTION_MAX, QUESTION_MIN } from "@/lib/site/ask-company-core";
import { STORY_PRESET_QUESTIONS, type StoryAskAnswer } from "@/lib/site/ask-story-core";
import { AnswerText } from "./company-search";

type State =
  | { kind: "idle" }
  | { kind: "loading"; question: string }
  | { kind: "answer"; question: string; answer: StoryAskAnswer }
  | { kind: "error"; message: string };

/**
 * Haber sayfasının altındaki "Bu ne anlama geliyor?" kutusu. Hazır sorulardan
 * birine dokunulur ya da kendi soru yazılır; yanıtı yapay zekâ (Gemini) yalnız
 * bu haberin özetine dayanarak verir.
 */
export function StoryAsk({ slug }: { slug: string }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [state, setState] = useState<State>({ kind: "idle" });

  async function ask(raw: string) {
    const question = raw.trim();
    if (question.length < QUESTION_MIN) {
      setState({
        kind: "error",
        message: `Lütfen en az ${QUESTION_MIN} karakterlik bir soru yazın.`,
      });
      inputRef.current?.focus();
      return;
    }
    setState({ kind: "loading", question });
    try {
      const response = await fetch(`/api/haber-sor/${encodeURIComponent(slug)}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ soru: question }),
      });
      const data = (await response.json().catch(() => ({}))) as {
        answer?: StoryAskAnswer;
        message?: string;
      };
      if (!response.ok || !data.answer) {
        setState({ kind: "error", message: data.message ?? "Yanıt alınamadı; yeniden deneyin." });
        return;
      }
      setState({ kind: "answer", question, answer: data.answer });
    } catch {
      setState({ kind: "error", message: "Bağlantı kurulamadı; yeniden deneyin." });
    }
  }

  const loading = state.kind === "loading";

  return (
    <section
      id="haber-sor"
      aria-labelledby="haber-sor-baslik"
      className="scroll-mt-6 space-y-3 rounded-lg bg-gray-50 p-4 ring-1 ring-gray-200"
    >
      <h2 id="haber-sor-baslik" className="font-semibold text-black">
        Bu haber hakkında yapay zekâya sor
      </h2>
      <div className="flex flex-wrap gap-2">
        {STORY_PRESET_QUESTIONS.map((preset) => (
          <button
            key={preset}
            type="button"
            disabled={loading}
            onClick={() => ask(preset)}
            className="rounded-full border border-teal-700 px-3 py-1 text-sm font-medium text-teal-800 hover:bg-teal-50 disabled:opacity-60 dark:border-teal-300 dark:text-teal-200"
          >
            {preset}
          </button>
        ))}
      </div>
      <form
        className="flex flex-col gap-2 sm:flex-row"
        onSubmit={(event) => {
          event.preventDefault();
          void ask(inputRef.current?.value ?? "");
        }}
      >
        <label htmlFor="haber-sor-soru" className="sr-only">
          Kendi sorunuz
        </label>
        <input
          ref={inputRef}
          id="haber-sor-soru"
          type="text"
          maxLength={QUESTION_MAX}
          placeholder="ya da kendi sorunuzu yazın"
          className="min-w-0 flex-1 rounded-md border border-gray-300 bg-white px-3 py-2"
        />
        <button
          disabled={loading}
          className="rounded-md bg-teal-700 px-4 py-2 text-sm font-medium text-white disabled:opacity-60 dark:bg-teal-300 dark:text-black"
        >
          {loading ? "Düşünüyor…" : "Sor"}
        </button>
      </form>
      <p className="text-xs text-gray-500">
        Yanıtı yapay zekâ bu haberin özetine dayanarak verir. Sorunuza kişisel bilgi yazmayın.
      </p>

      {state.kind === "loading" && (
        <p className="text-sm text-gray-600" role="status">
          &quot;{state.question}&quot; yanıtlanıyor; birkaç saniye sürebilir…
        </p>
      )}
      {state.kind === "error" && (
        <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-800" role="alert">
          {state.message}
        </p>
      )}
      {state.kind === "answer" && (
        <div
          aria-live="polite"
          className="space-y-3 rounded-lg border border-teal-300 bg-teal-50 p-4"
        >
          <h3 className="text-sm font-semibold text-teal-900">{state.question}</h3>
          <AnswerText text={state.answer.text} />
          <p className="text-xs text-teal-900">
            Bu yanıtı yapay zekâ (Google Gemini) otomatik üretti; editörlerimiz denetlemedi ve hata
            içerebilir. Yatırım tavsiyesi değildir.
          </p>
        </div>
      )}
    </section>
  );
}
