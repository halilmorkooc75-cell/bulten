"use client";

import { useId, useSyncExternalStore } from "react";
import {
  cycleRate,
  formatRate,
  getServerSpeechState,
  getSpeechState,
  speechSupported,
  stopSpeech,
  subscribeSpeech,
  toggleSpeech,
} from "@/lib/site/speech-player";

const noop = () => () => {};

function subscribeLanguage(fn: () => void) {
  window.addEventListener("languagechange-bulten", fn);
  return () => window.removeEventListener("languagechange-bulten", fn);
}
export function useSpeech() {
  const supported = useSyncExternalStore(noop, speechSupported, () => false);
  const state = useSyncExternalStore(subscribeSpeech, getSpeechState, getServerSpeechState);
  const en = useSyncExternalStore(
    subscribeLanguage,
    () => document.documentElement.lang === "en",
    () => false,
  );
  return { supported, state, en };
}

export function StopButton() {
  return (
    <button
      type="button"
      onClick={stopSpeech}
      className="rounded-full border border-gray-300 bg-white px-3 py-1 text-gray-700 hover:bg-gray-100"
    >
      <span aria-hidden="true">■ </span>Durdur
    </button>
  );
}

export function RateButton({ rate }: { rate: number }) {
  return (
    <button
      type="button"
      onClick={cycleRate}
      aria-label={`Okuma hızı ${formatRate(rate)}, değiştir`}
      title="Okuma hızı"
      className="rounded-full px-2 py-1 tabular-nums text-gray-500 hover:bg-gray-100 hover:text-gray-800"
    >
      {formatRate(rate)}
    </button>
  );
}

/**
 * Bölüm başlığının yanındaki küçük 🔊: yalnız o bölümü (ör. "Neden önemli?")
 * okur. Okurken ❚❚ olur; tekrar basınca duraklar/sürer.
 */
export function SpeakSection({
  text,
  label,
  englishText,
}: {
  text: string;
  label: string;
  englishText?: string;
}) {
  const owner = useId();
  const { supported, state, en } = useSpeech();
  if (!supported)
    return en ? (
      <span translate="no" className="text-xs normal-case">
        Audio unavailable in this browser
      </span>
    ) : null;
  const names: Record<string, string> = {
    Başlık: "headline",
    "Ne oldu?": "What happened?",
    "Neden önemli?": "Why it matters",
    "Yapay zekâ görüşü": "AI perspective",
  };
  const loading = state.owner === owner && state.status === "idle";
  const status = state.owner === owner ? state.status : "idle";
  return (
    <button
      type="button"
      translate="no"
      disabled={loading}
      onClick={(e) => {
        // Kapalı "Yapay zekâ görüşü" kutusunun açılıp kapanmasını tetiklemesin.
        e.preventDefault();
        e.stopPropagation();
        if (en && englishText) toggleSpeech(owner, [englishText], true);
        else toggleSpeech(owner, [text]);
      }}
      aria-label={
        en
          ? loading
            ? "Preparing audio"
            : status === "playing"
              ? "Pause"
              : status === "paused"
                ? "Resume"
                : "Listen to " + (names[label] ?? "section")
          : status === "playing"
            ? `${label} okunuyor, duraklat`
            : status === "paused"
              ? `${label}: devam et`
              : `Yalnız "${label}" bölümünü dinle`
      }
      title={en ? "Listen in English" : status === "idle" ? `"${label}" bölümünü dinle` : undefined}
      className={`inline-flex h-6 min-w-6 shrink-0 items-center justify-center rounded-full px-1 align-middle text-xs normal-case tracking-normal hover:bg-gray-200 ${
        status === "idle" ? "text-gray-500" : "bg-blue-50 text-blue-700"
      }`}
    >
      <span aria-hidden="true">{status === "playing" ? "❚❚" : "🔊"}</span>
      {en && (
        <span className="ml-1 font-semibold">
          {loading
            ? "Preparing…"
            : status === "playing"
              ? "Pause"
              : status === "paused"
                ? "Resume"
                : "Listen"}
        </span>
      )}
    </button>
  );
}
