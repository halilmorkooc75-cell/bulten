"use client";

import { useEffect, useRef, useState } from "react";
import { remainingChunks, speechChunks, type SpeechPosition } from "@/lib/site/speech";

type Status = "idle" | "playing" | "paused";

const RATES = [1, 1.25, 1.5, 0.75] as const;

/** Aynı anda tek haber okunsun: biri başlayınca diğerleri durur. */
const rateAt = (i: number) => RATES[i % RATES.length] ?? 1;

const START_EVENT = "bulten:speech-start";

function turkishVoice(): SpeechSynthesisVoice | undefined {
  const voices = window.speechSynthesis.getVoices();
  return (
    voices.find((v) => v.lang.toLowerCase() === "tr-tr") ??
    voices.find((v) => v.lang.toLowerCase().startsWith("tr"))
  );
}

/**
 * "Dinle" düğmesi: haberi tarayıcının ücretsiz sesli okumasıyla (Web Speech
 * API, Türkçe ses) okur. Sunucuya istek atmaz, ücret yoktur. Tarayıcı
 * desteklemiyorsa düğme hiç görünmez.
 */
export function ListenButton({
  sections,
  size = "sm",
}: {
  sections: string[];
  size?: "sm" | "base";
}) {
  const [supported, setSupported] = useState(false);
  const [status, setStatus] = useState<Status>("idle");
  const [rateIndex, setRateIndex] = useState(0);
  const runId = useRef(0);
  /** Okunmakta olan parçalar ve içlerinde varılan yer (hız değişince oradan sürer). */
  const queue = useRef<string[]>([]);
  const position = useRef<SpeechPosition>({ chunk: 0, char: 0 });
  const id = useRef(Math.random().toString(36).slice(2));

  useEffect(() => {
    if (!("speechSynthesis" in window) || typeof SpeechSynthesisUtterance === "undefined") return;
    setSupported(true);
    // Sesler bazı tarayıcılarda geç yüklenir; listeyi önceden iste.
    window.speechSynthesis.getVoices();

    const onOtherStart = (e: Event) => {
      if ((e as CustomEvent<string>).detail !== id.current) {
        runId.current++;
        setStatus("idle");
      }
    };
    window.addEventListener(START_EVENT, onOtherStart);
    return () => {
      window.removeEventListener(START_EVENT, onOtherStart);
      if (runId.current > 0) {
        runId.current++;
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  if (!supported) return null;

  /** `chunks` verilmezse haber baştan okunur. */
  function speak(rate: number, chunks: string[] = speechChunks(sections)) {
    const synth = window.speechSynthesis;
    window.dispatchEvent(new CustomEvent(START_EVENT, { detail: id.current }));
    synth.cancel();
    const run = ++runId.current;
    queue.current = chunks;
    position.current = { chunk: 0, char: 0 };
    if (chunks.length === 0) {
      setStatus("idle");
      return;
    }
    const voice = turkishVoice();
    chunks.forEach((text, i) => {
      const u = new SpeechSynthesisUtterance(text);
      u.lang = "tr-TR";
      if (voice) u.voice = voice;
      u.rate = rate;
      u.onstart = () => {
        if (runId.current === run) position.current = { chunk: i, char: 0 };
      };
      // Kelime kelime ilerleme; her tarayıcı göndermez, o zaman parça başı yeter.
      u.onboundary = (e) => {
        if (runId.current === run) position.current = { chunk: i, char: e.charIndex };
      };
      if (i === chunks.length - 1) {
        u.onend = () => {
          if (runId.current === run) setStatus("idle");
        };
      }
      u.onerror = (e) => {
        if (runId.current === run && e.error !== "interrupted" && e.error !== "canceled") {
          setStatus("idle");
        }
      };
      synth.speak(u);
    });
    setStatus("playing");
  }

  function toggle() {
    const synth = window.speechSynthesis;
    if (status === "idle") speak(rateAt(rateIndex));
    else if (status === "playing") {
      synth.pause();
      setStatus("paused");
    } else {
      synth.resume();
      setStatus("playing");
    }
  }

  function stop() {
    runId.current++;
    window.speechSynthesis.cancel();
    setStatus("idle");
  }

  function changeRate() {
    const next = (rateIndex + 1) % RATES.length;
    setRateIndex(next);
    // Hız okuma sırasında değiştirilemiyor; okunan cümlenin başından yeni hızla
    // sürdürülür (haber baştan okunmaz).
    if (status !== "idle") speak(rateAt(next), remainingChunks(queue.current, position.current));
  }

  const text = size === "base" ? "text-sm" : "text-xs";
  const label = status === "playing" ? "Duraklat" : status === "paused" ? "Devam et" : "Dinle";
  const icon = status === "playing" ? "❚❚" : "▶";

  return (
    <div className={`inline-flex flex-wrap items-center gap-1.5 ${text}`}>
      <button
        type="button"
        onClick={toggle}
        aria-label={status === "idle" ? "Haberi sesli dinle" : label}
        className="inline-flex items-center gap-1.5 rounded-full border border-gray-300 bg-white px-3 py-1 font-medium text-gray-800 hover:bg-gray-100"
      >
        <span aria-hidden="true" className="text-[0.7em]">
          {icon}
        </span>
        <span aria-hidden="true">🔊</span>
        {label}
      </button>
      {status !== "idle" && (
        <button
          type="button"
          onClick={stop}
          className="rounded-full border border-gray-300 bg-white px-3 py-1 text-gray-700 hover:bg-gray-100"
        >
          <span aria-hidden="true">■ </span>Durdur
        </button>
      )}
      <button
        type="button"
        onClick={changeRate}
        aria-label={`Okuma hızı ${rateAt(rateIndex)} kat, değiştir`}
        title="Okuma hızı"
        className="rounded-full px-2 py-1 tabular-nums text-gray-500 hover:bg-gray-100 hover:text-gray-800"
      >
        {rateAt(rateIndex).toString().replace(".", ",")}x
      </button>
      <span role="status" className="sr-only">
        {status === "playing" ? "Okunuyor" : status === "paused" ? "Duraklatıldı" : ""}
      </span>
    </div>
  );
}
