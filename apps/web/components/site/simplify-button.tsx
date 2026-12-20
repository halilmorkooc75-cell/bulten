"use client";

import { useState } from "react";
import type { SimpleSummary } from "@/lib/site/simplify-core";
import { AnswerText } from "./company-search";

type State =
  | { kind: "idle" }
  | { kind: "loading" }
  | { kind: "open"; summary: SimpleSummary }
  | { kind: "closed"; summary: SimpleSummary }
  | { kind: "error"; message: string };

/**
 * "Kolay dille anlat" düğmesi: haberin özetini yapay zekâ teknik bilgisi
 * olmayanlar için sade bir dille yeniden yazar. Metin haber başına bir kez
 * üretilir ve herkesle paylaşılır; tekrar açıp kapatmak yeni istek atmaz.
 */
export function SimplifyButton({ slug, compact = false }: { slug: string; compact?: boolean }) {
  const [state, setState] = useState<State>({ kind: "idle" });
  const panelId = `kolay-dil-${slug}`;

  async function load() {
    setState({ kind: "loading" });
    try {
      const response = await fetch(`/api/kolay-dil/${encodeURIComponent(slug)}`, {
        method: "POST",
      });
      const data = (await response.json().catch(() => ({}))) as {
        summary?: SimpleSummary;
        message?: string;
      };
      if (!response.ok || !data.summary) {
        setState({ kind: "error", message: data.message ?? "Yanıt alınamadı; yeniden deneyin." });
        return;
      }
      setState({ kind: "open", summary: data.summary });
    } catch {
      setState({ kind: "error", message: "Bağlantı kurulamadı; yeniden deneyin." });
    }
  }

  function toggle() {
    if (state.kind === "open") setState({ kind: "closed", summary: state.summary });
    else if (state.kind === "closed") setState({ kind: "open", summary: state.summary });
    else if (state.kind !== "loading") void load();
  }

  const open = state.kind === "open";
  const label =
    state.kind === "loading"
      ? "Sadeleştiriliyor…"
      : open
        ? "Kolay dili kapat"
        : "Kolay dille anlat";

  return (
    <div className={compact ? "space-y-2" : "space-y-3"}>
      <button
        type="button"
        onClick={toggle}
        disabled={state.kind === "loading"}
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        title="Bu haberi teknik bilgisi olmayanlar için sade bir dille anlatır"
        className={`inline-flex items-center gap-1.5 rounded-full border border-amber-600 font-medium text-amber-800 hover:bg-amber-50 disabled:opacity-60 dark:border-amber-300 dark:text-amber-200 ${
          compact ? "px-2.5 py-0.5 text-xs" : "px-3 py-1 text-sm"
        }`}
      >
        <span aria-hidden="true">💡</span>
        {label}
      </button>
      {state.kind === "loading" && (
        <p className="text-sm text-gray-600" role="status">
          Haber sade bir dille yeniden yazılıyor; birkaç saniye sürebilir…
        </p>
      )}
      {state.kind === "error" && (
        <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-800" role="alert">
          {state.message}
        </p>
      )}
      {open && (
        <section
          id={panelId}
          aria-label="Kolay dille"
          aria-live="polite"
          className="space-y-2 rounded-lg border border-amber-300 bg-amber-50 p-4 text-gray-900"
        >
          <h3 className="text-sm font-semibold text-amber-900">Kolay dille</h3>
          <div className={compact ? "text-sm" : "text-base"}>
            <AnswerText text={state.summary.text} />
          </div>
          <p className="text-xs text-amber-900">
            Bu sade anlatımı yapay zekâ (Google Gemini) haberin özetinden otomatik üretti; hata
            içerebilir. Ayrıntılar için yukarıdaki özeti ve kaynağı okuyun.
          </p>
        </section>
      )}
    </div>
  );
}
