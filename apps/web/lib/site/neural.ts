let worker: Worker | undefined;
let language = "";
let serial = 0;
let context: AudioContext | undefined;
let source: AudioBufferSourceNode | undefined;
let pending: ((e: Error) => void) | undefined;
let rate = 1;
let paused = false;

function render(text: string, lang: string): Promise<AudioBuffer> {
  if (!worker || language !== lang) {
    worker?.terminate();
    language = lang;
    worker = new Worker("/voice-worker.mjs", { type: "module" });
  }
  const w = worker;
  const id = ++serial;
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => fail(new Error("Audio timeout")), 120000);
    function fail(error: Error) {
      clearTimeout(timer);
      pending = undefined;
      reject(error);
    }
    pending = fail;
    w.onerror = () => fail(new Error("Voice unavailable"));
    w.onmessage = ({ data }) => {
      if (data.id !== id) return;
      clearTimeout(timer);
      pending = undefined;
      if (data.error) return reject(new Error(data.error));
      try {
        const buf = context!.createBuffer(1, data.samples.length, data.rate);
        buf.copyToChannel(data.samples, 0);
        resolve(buf);
      } catch (e) {
        reject(e);
      }
    };
    w.postMessage({ lang, text, id });
  });
}
export function cancelAudio() {
  if (pending) {
    pending(new Error("Stopped"));
    worker?.terminate();
    worker = undefined;
  }
  if (source) {
    source.stop();
    source = undefined;
  }
  paused = false;
}
export function audioRate(value: number) {
  rate = value;
  if (source) source.playbackRate.value = value;
}
export function pauseAudio(value: boolean) {
  paused = value;
  if (value) void context?.suspend();
  else void context?.resume();
}
export async function readAudio(
  chunks: string[],
  lang: string,
  speed: number,
  current: () => boolean,
  started: (index: number) => void,
) {
  context ??= new AudioContext();
  const ctx = context;
  rate = speed;
  await ctx.resume();
  if (!current()) return;
  let next = render(chunks[0]!, lang);
  for (let i = 0; i < chunks.length; i++) {
    const buf = await next;
    if (!current()) return;
    const node = ctx.createBufferSource();
    node.buffer = buf;
    node.playbackRate.value = rate;
    node.connect(ctx.destination);
    const end = new Promise<void>((resolve) => {
      node.onended = () => {
        node.disconnect();
        resolve();
      };
    });
    source = node;
    node.start();
    if (!paused) started(i);
    if (i + 1 < chunks.length) {
      next = render(chunks[i + 1]!, lang);
      void next.catch(() => {});
    }
    await end;
    if (!current()) return;
    source = undefined;
  }
}
export function resetVoice() {
  worker?.terminate();
  worker = undefined;
}
