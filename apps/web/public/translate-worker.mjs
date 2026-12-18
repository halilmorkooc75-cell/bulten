/* global self */
// The model runs locally. Only static runtime and model files are downloaded.
import {
  pipeline,
  env,
} from "https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.7.2/dist/transformers.min.js";
env.allowLocalModels = false;
env.backends.onnx.wasm.numThreads = 1;
let model;
self.onmessage = async ({ data }) => {
  try {
    model ??= await pipeline("translation", "Xenova/opus-mt-tr-en", {
      dtype: "q8",
      device: "wasm",
      progress_callback: (p) => {
        if (p.status === "progress" && p.total > 1000000)
          self.postMessage({ progress: Math.round(p.progress) + "%" });
      },
    });
    const [result] = await model(data, { max_new_tokens: 256 });
    self.postMessage(result.translation_text || null);
  } catch {
    self.postMessage(null);
  }
};
