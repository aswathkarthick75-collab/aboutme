import { pipeline, env } from "@xenova/transformers";

// WASM files served locally — no CDN fetch needed for the runtime.
env.backends.onnx.wasm.wasmPaths = "/ort-wasm/";
// Do NOT set numThreads=1. Let onnxruntime-web use all available threads
// (enabled by SharedArrayBuffer via COOP/COEP headers in vite.config.js).
// Multi-threading makes inference 4-8x faster.

let transcriber = null;

async function ensureModel() {
  if (transcriber) return transcriber;
  transcriber = await pipeline(
    "automatic-speech-recognition",
    "Xenova/whisper-tiny.en",
    {
      progress_callback: (info) => {
        self.postMessage({ type: "progress", info });
      },
    }
  );
  return transcriber;
}

self.addEventListener("message", async (event) => {
  const { type, audio } = event.data;

  if (type === "transcribe") {
    try {
      self.postMessage({ type: "loading" });
      const model = await ensureModel();

      self.postMessage({ type: "transcribing" });

      const result = await model(audio, {
        sampling_rate: 16000,
        language: "english",
        task: "transcribe",
        // Greedy decoding — fastest, no quality loss for short clips.
        num_beams: 1,
        temperature: 0,
        return_timestamps: false,
      });

      self.postMessage({ type: "result", text: (result.text || "").trim() });
    } catch (err) {
      console.error("[speechWorker] error:", err);
      self.postMessage({ type: "error", message: err.message || String(err) });
    }
  }
});

