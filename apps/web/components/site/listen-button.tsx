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

export function useSpeech() {
  const supported = useSyncExternalStore(noop, speechSupported, () => false);
  const state = useSyncExternalStore(subscribeSpeech, getSpeechState, getServerSpeechState);
  return { supported, state };
}

/**
 * "Tümünü dinle" düğmesi: haberin tamamını (başlık, Ne oldu?, Neden önemli?,
 * Yapay zekâ görüşü) tarayıcının ücretsiz Türkçe sesiyle okur. Sunucuya istek
 * atmaz. Tarayıcı desteklemiyorsa düğme hiç görünmez.
 */
export function ListenButton({
  sections,
  size = "sm",
}: {
  sections: string[];
  size?: "sm" | "base";
}) {
  const owner = useId();
  const { supported, state } = useSpeech();
  if (!supported) return null;

  const status = state.owner === owner ? state.status : "idle";
  const text = size === "base" ? "text-sm" : "text-xs";
  const label =
    status === "playing" ? "Duraklat" : status === "paused" ? "Devam et" : "Tümünü dinle";
  const icon = status === "playing" ? "❚❚" : "▶";

  return (
    <div className={`inline-flex flex-wrap items-center gap-1.5 ${text}`}>
      <button
        type="button"
        onClick={() => toggleSpeech(owner, sections)}
        aria-label={status === "idle" ? "Haberin tamamını sesli dinle" : label}
        className="inline-flex items-center gap-1.5 rounded-full border border-gray-300 bg-white px-3 py-1 font-medium text-gray-800 hover:bg-gray-100"
      >
        <span aria-hidden="true" className="text-[0.7em]">
          {icon}
        </span>
        <span aria-hidden="true">🔊</span>
        {label}
      </button>
      {status !== "idle" && <StopButton />}
      <RateButton rate={state.rate} />
      <span role="status" className="sr-only">
        {status === "playing" ? "Okunuyor" : status === "paused" ? "Duraklatıldı" : ""}
      </span>
    </div>
  );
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
export function SpeakSection({ text, label }: { text: string; label: string }) {
  const owner = useId();
  const { supported, state } = useSpeech();
  if (!supported) return null;
  const status = state.owner === owner ? state.status : "idle";
  return (
    <button
      type="button"
      onClick={(e) => {
        // Kapalı "Yapay zekâ görüşü" kutusunun açılıp kapanmasını tetiklemesin.
        e.preventDefault();
        e.stopPropagation();
        toggleSpeech(owner, [text]);
      }}
      aria-label={
        status === "playing"
          ? `${label} okunuyor, duraklat`
          : status === "paused"
            ? `${label}: devam et`
            : `Yalnız "${label}" bölümünü dinle`
      }
      title={status === "idle" ? `"${label}" bölümünü dinle` : undefined}
      className={`inline-flex h-6 min-w-6 shrink-0 items-center justify-center rounded-full px-1 align-middle text-xs normal-case tracking-normal hover:bg-gray-200 ${
        status === "idle" ? "text-gray-500" : "bg-blue-50 text-blue-700"
      }`}
    >
      <span aria-hidden="true">{status === "playing" ? "❚❚" : "🔊"}</span>
    </button>
  );
}
