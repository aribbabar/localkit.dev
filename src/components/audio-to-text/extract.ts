import { FFmpeg, FFFSType } from "@ffmpeg/ffmpeg";
import coreURL from "@ffmpeg/core?url";
import wasm from "@ffmpeg/core/wasm?url";
import { fetchAsset } from "../../lib/model-assets";

// For codecs the browser cannot play, keep a playable mono WAV for seeking.
export async function extract(file: File, signal: AbortSignal) {
  const ffmpeg = new FFmpeg();
  const binary = await fetchAsset(wasm, { signal });
  const wasmURL = URL.createObjectURL(
    new Blob([await binary.arrayBuffer()], { type: "application/wasm" }),
  );
  const stop = () => ffmpeg.terminate();
  try {
    signal.throwIfAborted();
    signal.addEventListener("abort", stop, { once: true });
    await ffmpeg.load({
      coreURL: new URL(coreURL, location.href).href,
      wasmURL,
    });
    await ffmpeg.createDir("/input");
    await ffmpeg.mount(FFFSType.WORKERFS, { files: [file] }, "/input");
    const code = await ffmpeg.exec([
      "-i",
      "/input/" + file.name,
      "-vn",
      "-ac",
      "1",
      "-ar",
      "16000",
      "-c:a",
      "pcm_s16le",
      "out.wav",
    ]);
    if (code !== 0) throw Error("Missing audio");
    const bytes = await ffmpeg.readFile("out.wav");
    if (typeof bytes === "string") throw Error("Invalid audio");
    return new Blob([bytes as Uint8Array<ArrayBuffer>], { type: "audio/wav" });
  } finally {
    signal.removeEventListener("abort", stop);
    stop();
    URL.revokeObjectURL(wasmURL);
  }
}
