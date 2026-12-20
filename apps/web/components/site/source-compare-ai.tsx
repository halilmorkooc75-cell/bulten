"use client";

import { useState } from "react";
import type { Comparison } from "@/lib/site/source-compare-core";

/** "Yapay zekâ ile karşılaştır": kaynakların bakış farkını isteğe bağlı olarak Gemini'ye yazdırır. */
export function SourceCompareAi({ slug }: { slug: string }) {
  const [state, setState] = useState<
    | { kind: "idle" }
    | { kind: "loading" }
    | { kind: "error"; message: string }
    | { kind: "done"; comparison: Comparison }
  >({ kind: "idle" });

  async function run() {
    setState({ kind: "loading" });
    try {
      const response = await fetch(`/api/kaynak-karsilastir/${slug}`, { method: "POST" });
      const body = (await response.json().catch(() => ({}))) as {
        comparison?: Comparison;
        message?: string;
      };
      if (!response.ok || !body.comparison) {
        setState({ kind: "error", message: body.message ?? "Karşılaştırma yapılamadı." });
        return;
      }
      setState({ kind: "done", comparison: body.comparison });
    } catch {
      setState({ kind: "error", message: "Bağlantı sorunu; biraz sonra yeniden deneyin." });
    }
  }

  if (state.kind === "done") {
    const { comparison } = state;
    return (
      <div className="space-y-3 rounded-lg border border-teal-300 bg-teal-50 p-4 text-sm">
        <h3 className="font-semibold uppercase tracking-wide text-teal-900">
          <span aria-hidden="true">🤖 </span>Yapay zekâ karşılaştırması
        </h3>
        <p className="text-gray-900">
          <strong>Ortak nokta: </strong>
          {comparison.common}
        </p>
        {comparison.angles.length > 0 && (
          <ul className="space-y-1">
            {comparison.angles.map((row) => (
              <li key={row.source} className="text-gray-900">
                <strong>{row.source}:</strong> {row.angle}
              </li>
            ))}
          </ul>
        )}
        {comparison.differences && (
          <p className="text-gray-900">
            <strong>Farklar: </strong>
            {comparison.differences}
          </p>
        )}
        <p className="text-xs text-gray-600">
          Yapay zekâ yalnız başlıkları ve kısa alıntıları gördü; hata yapabilir. Ayrıntı için
          kaynakları okuyun.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <button
        type="button"
        onClick={run}
        disabled={state.kind === "loading"}
        className="rounded-md bg-teal-700 px-4 py-2 text-sm font-medium text-white disabled:opacity-60 dark:bg-teal-300 dark:text-black"
      >
        {state.kind === "loading" ? "Karşılaştırılıyor…" : "🤖 Yapay zekâ ile karşılaştır"}
      </button>
      {state.kind === "error" && (
        <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-800" role="alert">
          {state.message}
        </p>
      )}
    </div>
  );
}
