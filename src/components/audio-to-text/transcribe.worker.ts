import { configureRuntime, fetchAsset } from "../../lib/model-assets";
import { env, pipeline } from "@huggingface/transformers";
import { toCues, type Cue } from "../../lib/transcript";

env.allowRemoteModels = false;
env.allowLocalModels = true;
env.localModelPath = "/whisper/";
env.useBrowserCache = true;
env.fetch = fetchAsset;

export type RequestData = {
  audio: Float32Array;
  model: string;
  language: string;
};
export type Reply = { status: string } | { cues: Cue[] } | { error: string };
const send = (message: Reply) => self.postMessage(message);

async function run(
  { audio, model, language }: RequestData,
  device: "webgpu" | "wasm",
) {
  send({ status: "Loading Whisper " + model + "…" });
  const transcriber = await pipeline(
    "automatic-speech-recognition",
    "whisper-" + model,
    {
      device,
      dtype: "q8",
      progress_callback(info) {
        if (info.status === "progress" && info.file.endsWith(".onnx")) {
          send({
            status:
              "Loading " +
              (info.file.includes("encoder") ? "encoder" : "decoder") +
              " · " +
              Math.round(info.progress) +
              "%",
          });
        }
      },
    },
  );
  send({
    status: "Transcribing on " + (device === "wasm" ? "CPU" : "GPU") + "…",
  });
  const result = await transcriber(audio, {
    ...(language ? { language } : {}),
    task: "transcribe",
    return_timestamps: true,
    chunk_length_s: 30,
    stride_length_s: 5,
  });
  const output = Array.isArray(result) ? result[0] : result;
  const duration = audio.length / 16000;
  const cues = toCues(output.chunks ?? [], duration);
  if (!cues.length && output.text.trim())
    cues.push({ start: 0, end: duration, text: output.text.trim() });
  send({ cues });
}

self.onmessage = async ({ data }: MessageEvent<RequestData>) => {
  try {
    await configureRuntime(env);
  } catch {
    send({
      error:
        "Couldn’t load the speech engine. Check your connection and try again.",
    });
    return;
  }
  if ("gpu" in navigator) {
    try {
      if (await navigator.gpu.requestAdapter()) {
        await run(data, "webgpu");
        return;
      }
    } catch (error) {
      console.warn("Switching to CPU", error);
    }
  }
  try {
    await run(data, "wasm");
  } catch (error) {
    console.error(error);
    send({
      error:
        "Whisper couldn’t transcribe this file. Check your connection for the model download or try Fast mode.",
    });
  }
};
