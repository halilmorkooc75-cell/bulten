// Piper phonemizer (MIT), ONNX Runtime Web (MIT). Only static files are fetched.
import { createPiperPhonemize } from "https://cdn.jsdelivr.net/npm/@mintplex-labs/piper-tts-web@1.0.5/dist/piper-o91UDS6e.js";
import * as ort from "https://cdn.jsdelivr.net/npm/onnxruntime-web@1.21.0/dist/ort.wasm.min.mjs";
ort.env.wasm.numThreads = 1;
ort.env.wasm.wasmPaths = "https://cdn.jsdelivr.net/npm/onnxruntime-web@1.21.0/dist/";
const models = {
  tr: "https://huggingface.co/ilkeraktuna/piper-tts-tr-ilkiz-medium/resolve/ecf42bcc271974d000542f5868d81bbcf4e4ec0f/ilkiz.onnx",
  en: "https://huggingface.co/rhasspy/piper-voices/resolve/main/en/en_US/ljspeech/medium/en_US-ljspeech-medium.onnx",
};
async function file(url) {
  const cache = await globalThis.caches?.open("bulten-voice-v1").catch(() => null);
  const saved = await cache?.match(url);
  if (saved) return saved;
  const res = await fetch(url, { credentials: "omit" });
  if (!res.ok) throw Error("Download " + res.status);
  if (cache) void cache.put(url, res.clone()).catch(() => {});
  return res;
}
let session, config;
globalThis.onmessage = async ({ data: { text, lang, id } }) => {
  try {
    if (!session) {
      const url = models[lang];
      config = await (await file(url + ".json")).json();
      session = await ort.InferenceSession.create(await (await file(url)).arrayBuffer(), {
        executionProviders: ["wasm"],
      });
    }
    let ids = [];
    const phon = await createPiperPhonemize({
      print: (s) => {
        ids.push(...JSON.parse(s).phoneme_ids);
      },
      printErr: () => {},
      locateFile: (path) =>
        "https://cdn.jsdelivr.net/npm/@diffusionstudio/piper-wasm@1.0.0/build/piper_phonemize" +
        (path.endsWith(".data") ? ".data" : ".wasm"),
    });
    phon.callMain([
      "-l",
      config.espeak.voice,
      "--input",
      JSON.stringify([{ text }]),
      "--espeak_data",
      "/espeak-ng-data",
    ]);
    if (!ids.length) throw Error("phonemes");
    const input = {
      input: new ort.Tensor("int64", BigInt64Array.from(ids, BigInt), [1, ids.length]),
      input_lengths: new ort.Tensor("int64", BigInt64Array.of(BigInt(ids.length)), [1]),
      scales: new ort.Tensor("float32", Float32Array.of(0.58, 1.03, 0.65), [3]),
    };
    if (session.inputNames.includes("sid"))
      input.sid = new ort.Tensor("int64", BigInt64Array.of(0n), [1]);
    const result = await session.run(input);
    const samples = result[session.outputNames[0]].data.slice();
    if (!samples.length) throw Error("Empty audio");
    globalThis.postMessage({ id, samples, rate: config.audio.sample_rate }, [samples.buffer]);
  } catch (e) {
    globalThis.postMessage({ id, error: String(e) });
  }
};
