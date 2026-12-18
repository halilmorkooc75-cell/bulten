import { cancelAudio, pauseAudio, readAudio, resetVoice, audioRate } from "./neural";
import { english } from "./english";
/**
 * Sitedeki tüm "Dinle" düğmelerinin ortak oynatıcısı. Tarayıcının ücretsiz
 * konuşma sentezini (Web Speech API, Türkçe ses) kullanır; aynı anda tek metin
 * okunur. Hangi düğmenin okuttuğu `owner` ile izlenir; hız tüm düğmelerde ortaktır.
 */
import {
  narration,
  pickEnglishVoice,
  pickTurkishVoice,
  remainingChunks,
  speechChunks,
  type SpeechPosition,
} from "./speech";

export type SpeechStatus = "idle" | "playing" | "paused";
export type SpeechState = { owner: string | null; status: SpeechStatus; rate: number };

export const RATES = [1, 1.1, 1.25, 1.5, 0.75, 0.9, 0.95] as const;
const RATE_KEY = "bulten:speech-rate";

const IDLE: SpeechState = { owner: null, status: "idle", rate: 1 };
let state: SpeechState = IDLE;
let runId = 0;
let neural = false;
/** Okunan parçalar ve varılan yer: hız değişince oradan sürülür. */
let queue: string[] = [];
let position: SpeechPosition = { chunk: 0, char: 0 };
const listeners = new Set<() => void>();
let rateLoaded = false;

function set(next: Partial<SpeechState>) {
  state = { ...state, ...next };
  listeners.forEach((l) => l());
}

export function speechSupported(): boolean {
  return (
    typeof window !== "undefined" &&
    "speechSynthesis" in window &&
    typeof SpeechSynthesisUtterance !== "undefined"
  );
}

export function subscribeSpeech(listener: () => void): () => void {
  if (!rateLoaded && typeof window !== "undefined") {
    rateLoaded = true;
    const saved = Number(window.localStorage?.getItem(RATE_KEY));
    if ((RATES as readonly number[]).includes(saved)) state = { ...state, rate: saved };
    // Sesler bazı tarayıcılarda geç yüklenir; listeyi önceden iste.
    if (speechSupported()) window.speechSynthesis.getVoices();
  }
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export const getSpeechState = () => state;
export const getServerSpeechState = () => IDLE;

const choices = new Map<string, string>();
export function voiceKey(v: SpeechSynthesisVoice) {
  return v.voiceURI || v.name;
}
export function savedVoice(lang: string) {
  try {
    return choices.get(lang) ?? localStorage.getItem("bulten:neural-voice:" + lang) ?? "";
  } catch {
    return choices.get(lang) ?? "";
  }
}
export function chooseVoice(lang: string, key: string) {
  choices.set(lang, key);
  try {
    localStorage.setItem("bulten:neural-voice:" + lang, key);
  } catch {
    /* Session only */
  }
  if (state.owner && (state.status !== "idle" || neural))
    play(state.owner, remainingChunks(queue, position));
}
function preferredVoice(): SpeechSynthesisVoice | undefined {
  const lang = document.documentElement.lang;
  const chosen = savedVoice(lang);
  const match =
    chosen &&
    window.speechSynthesis
      .getVoices()
      .find((v) => v.lang.toLowerCase().startsWith(lang) && voiceKey(v) === chosen);
  if (match) return match;
  return (document.documentElement.lang === "en" ? pickEnglishVoice : pickTurkishVoice)(
    window.speechSynthesis.getVoices(),
  );
}

function play(owner: string, chunks: string[], fallback = false) {
  cancelAudio();
  neural = false;
  const synth = window.speechSynthesis;
  synth.cancel();
  const run = ++runId;
  queue = chunks;
  position = { chunk: 0, char: 0 };
  if (chunks.length === 0) {
    set({ owner: null, status: "idle" });
    return;
  }
  const lang = document.documentElement.lang;
  if (
    !fallback &&
    !savedVoice(lang) &&
    typeof AudioContext !== "undefined" &&
    typeof Worker !== "undefined"
  ) {
    neural = true;
    set({ owner, status: "idle" });
    void readAudio(
      chunks,
      lang,
      state.rate,
      () => run === runId,
      (i) => {
        position = { chunk: i, char: 0 };
        set({ owner, status: "playing" });
      },
    )
      .then(() => {
        if (run === runId) {
          neural = false;
          set({ owner: null, status: "idle" });
        }
      })
      .catch(() => {
        if (run === runId) {
          resetVoice();
          play(owner, chunks.slice(position.chunk), true);
          window.dispatchEvent(new Event("bulten-voice-fallback"));
        }
      });
    return;
  }
  const voice = preferredVoice();
  const rate = state.rate;
  chunks.forEach((text, i) => {
    const u = new SpeechSynthesisUtterance(text);
    u.lang = voice?.lang ?? (document.documentElement.lang === "en" ? "en-US" : "tr-TR");
    if (voice) u.voice = voice;
    u.rate = rate;
    u.onstart = () => {
      if (runId === run) position = { chunk: i, char: 0 };
    };
    // Kelime kelime ilerleme; her tarayıcı göndermez, o zaman parça başı yeter.
    u.onboundary = (e) => {
      if (runId === run) position = { chunk: i, char: e.charIndex };
    };
    if (i === chunks.length - 1) {
      u.onend = () => {
        if (runId === run) set({ owner: null, status: "idle" });
      };
    }
    u.onerror = (e) => {
      if (runId === run && e.error !== "interrupted" && e.error !== "canceled") {
        set({ owner: null, status: "idle" });
      }
    };
    synth.speak(u);
  });
  set({ owner, status: "playing" });
}

/** `owner` düğmesi adına metni baştan okur; başka okuma varsa durur. */
export function speakSections(owner: string, sections: string[], displayed = false) {
  if (document.documentElement.lang === "en" && !displayed) {
    stopSpeech();
    const id = runId;
    set({ owner, status: "idle" });
    void Promise.all(
      sections.map((section) => english(section.replace(/^(Ne oldu\?|Neden önemli\?)\s+/, ""))),
    )
      .then((parts) => {
        if (id === runId) play(owner, speechChunks(parts.map((t) => narration(t, true))));
      })
      .catch(() => {
        if (id === runId) {
          set({ owner: null, status: "idle" });
          window.dispatchEvent(new Event("translation-error"));
        }
      });
    return;
  }
  play(
    owner,
    speechChunks(sections.map((t) => narration(t, document.documentElement.lang === "en"))),
  );
}

/** Aynı düğmeye basılınca: okuyorsa duraklat, duraklatılmışsa sürdür, yoksa başlat. */
export function toggleSpeech(owner: string, sections: string[], displayed = false) {
  if (state.owner === owner && state.status === "playing") {
    if (neural) pauseAudio(true);
    else window.speechSynthesis.pause();
    set({ status: "paused" });
  } else if (state.owner === owner && state.status === "paused") {
    if (neural) pauseAudio(false);
    else window.speechSynthesis.resume();
    set({ status: "playing" });
  } else {
    speakSections(owner, sections, displayed);
  }
}

export function stopSpeech() {
  runId++;
  cancelAudio();
  neural = false;
  window.speechSynthesis.cancel();
  set({ owner: null, status: "idle" });
}

/** Sıradaki hıza geçer; okuma sürüyorsa okunan cümlenin başından yeni hızla devam eder. */
export function cycleRate() {
  const index = (RATES as readonly number[]).indexOf(state.rate);
  const rate = RATES[(index + 1) % RATES.length] ?? 1;
  try {
    window.localStorage.setItem(RATE_KEY, String(rate));
  } catch {
    // Gizli sekmede kaydedilemeyebilir; hız yine de bu sayfada geçerli.
  }
  set({ rate });
  if (neural) {
    audioRate(rate);
    return;
  }
  if (state.owner && state.status !== "idle") play(state.owner, remainingChunks(queue, position));
}

export function formatRate(rate: number): string {
  return `${rate.toString().replace(".", ",")}x`;
}
