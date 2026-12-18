"use client";

import { usePathname } from "next/navigation";
import {
  chooseVoice,
  savedVoice,
  voiceKey,
  stopSpeech,
  speechSupported,
} from "@/lib/site/speech-player";
import { useEffect, useState } from "react";
import { cleanSelection } from "@/lib/site/speech";
import { speakSections, toggleSpeech } from "@/lib/site/speech-player";
import { RateButton, StopButton, useSpeech } from "./listen-button";

export function SiteSpeaker() {
  const path = usePathname();
  useEffect(
    () => () => {
      if (speechSupported()) stopSpeech();
    },
    [path],
  );
  return path === "/ses-deneme" ? null : <SelectionSpeaker key={path} />;
}

const OWNER = "secim";

type Spot = { text: string; top: number; left: number };

/** Seçim sayfanın içerik bölümünde mi (menü, arama kutusu vb. değil)? */
function selectionSpot(): Spot | null {
  const sel = window.getSelection();
  if (!sel || sel.isCollapsed || sel.rangeCount === 0) return null;
  const node = sel.anchorNode;
  const el = node instanceof Element ? node : node?.parentElement;
  if (!el?.closest("main") || el.closest("input, textarea, button, [contenteditable]")) return null;
  const text = cleanSelection(sel.toString());
  if (text.length < 2) return null;
  const rect = sel.getRangeAt(0).getBoundingClientRect();
  if (rect.width === 0 && rect.height === 0) return null;
  // Seçimin altında göster: telefonda üstte tarayıcının kendi menüsü çıkar.
  const top = Math.min(rect.bottom + 8, window.innerHeight - 48);
  const left = Math.min(Math.max(rect.left + rect.width / 2, 90), window.innerWidth - 90);
  return { text, top, left };
}

/**
 * Sayfada metin seçilince beliren "Seçileni dinle" düğmesi: yalnız seçilen
 * kısmı okur. Okurken altta küçük bir oynatıcı (duraklat, durdur, hız) kalır.
 */
export function SelectionSpeaker() {
  const { supported, state, en } = useSpeech();
  const [fallback, setFallback] = useState(false);
  useEffect(() => {
    const warn = () => setFallback(true);
    window.addEventListener("bulten-voice-fallback", warn);
    return () => window.removeEventListener("bulten-voice-fallback", warn);
  }, []);
  useEffect(() => {
    if (!state.owner) setFallback(false);
  }, [state.owner]);
  const [spot, setSpot] = useState<Spot | null>(null);

  useEffect(() => {
    if (!supported) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const update = () => {
      clearTimeout(timer);
      timer = setTimeout(() => setSpot(selectionSpot()), 150);
    };
    document.addEventListener("selectionchange", update);
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("selectionchange", update);
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [supported]);

  if (!supported) return null;
  const reading = state.owner !== null;
  const selected = state.owner === OWNER;

  return (
    <>
      {spot && (
        <button
          type="button"
          // Basınca seçim kaybolmasın.
          translate="no"
          onPointerDown={(e) => e.preventDefault()}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => {
            speakSections(OWNER, [spot.text], true);
            window.getSelection()?.removeAllRanges();
            setSpot(null);
          }}
          style={{ top: spot.top, left: spot.left }}
          className="fixed z-50 -translate-x-1/2 rounded-full bg-blue-600 px-3.5 py-1.5 text-sm font-semibold text-white shadow-lg hover:bg-blue-500"
        >
          <span aria-hidden="true">🔊 </span>
          {en ? "Listen to selection" : "Seçileni dinle"}
        </button>
      )}
      {reading && (
        <div
          role="region"
          aria-label={selected ? "Seçilen metin okunuyor" : "Bölüm okunuyor"}
          className="fixed bottom-4 left-1/2 z-50 flex w-max max-w-[96vw] flex-wrap justify-center -translate-x-1/2 items-center gap-1.5 rounded-full border border-gray-300 bg-white px-2 py-1.5 text-sm shadow-lg"
        >
          <span className="px-2 text-gray-600">
            <span aria-hidden="true">🔊 </span>
            {state.status === "idle"
              ? en
                ? "Preparing voice…"
                : "Ses hazırlanıyor…"
              : fallback
                ? en
                  ? "Device voice"
                  : "Cihaz sesi"
                : selected
                  ? "Seçilen metin"
                  : "Bölüm"}
          </span>
          <button
            type="button"
            disabled={state.status === "idle"}
            hidden={state.status === "idle"}
            onClick={() => toggleSpeech(state.owner!, [])}
            className="rounded-full border border-gray-300 bg-white px-3 py-1 font-medium text-gray-800 hover:bg-gray-100"
          >
            {state.status === "playing" ? "❚❚ Duraklat" : "▶ Devam et"}
          </button>
          <StopButton />
          <VoicePicker key={en ? "en" : "tr"} lang={en ? "en" : "tr"} />
          <RateButton rate={state.rate} />
        </div>
      )}
    </>
  );
}

function VoicePicker({ lang }: { lang: string }) {
  const [key, setKey] = useState(() => savedVoice(lang));
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  useEffect(() => {
    const synth = window.speechSynthesis;
    const update = () =>
      setVoices(synth.getVoices().filter((v) => v.lang.toLowerCase().startsWith(lang)));
    update();
    synth.addEventListener("voiceschanged", update);
    return () => synth.removeEventListener("voiceschanged", update);
  }, [lang]);
  const en = lang === "en";
  return (
    <label translate="no" className="flex items-center gap-1 px-2 text-xs font-semibold">
      {en ? "Voice" : "Ses"}
      <select
        className="max-w-44 rounded-md border border-gray-300 bg-white p-1 text-gray-800"
        value={key}
        onChange={(e) => {
          setKey(e.target.value);
          chooseVoice(lang, e.target.value);
        }}
      >
        <option value="">{en ? "LJ · Female" : "İlkiz · Kadın"}</option>
        <option value="device">{en ? "Device default" : "Cihaz sesi"}</option>
        {voices.map((v, i) => (
          <option key={i} value={voiceKey(v)}>
            {v.name} · {v.lang}
          </option>
        ))}
      </select>
    </label>
  );
}
