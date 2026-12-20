import { env, pipeline, RawImage } from "@huggingface/transformers";
import { configureRuntime, fetchAsset } from "../../lib/model-assets";

env.allowRemoteModels = false;
env.allowLocalModels = true;
env.localModelPath = "/models/";
env.useBrowserCache = true;
env.fetch = fetchAsset;

export type Reply = { status: string } | { result: Blob } | { error: string };
const send = (message: Reply) => self.postMessage(message);

async function load(device: "wasm" | "webgpu") {
  return pipeline("background-removal", "ormbg", {
    device,
    dtype: "q8",
    progress_callback(info) {
      if (info.status === "progress" && info.file.endsWith(".onnx"))
        send({ status: "Loading model · " + Math.round(info.progress) + "%" });
    },
  });
}

let model: Awaited<ReturnType<typeof load>> | undefined;
let device: "wasm" | "webgpu" = "wasm";
async function segment(image: RawImage) {
  model ??= await load(device);
  send({
    status:
      device === "wasm"
        ? "Removing background on CPU…"
        : "Removing background on GPU…",
  });
  return model(image);
}

self.onmessage = async ({ data }: MessageEvent<File>) => {
  try {
    const bitmap = await createImageBitmap(data);
    const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
    const ctx = canvas.getContext("2d")!;
    ctx.drawImage(bitmap, 0, 0);
    bitmap.close();
    // Keep the original pixels (including transparency) outside the model.
    const input = new OffscreenCanvas(1024, 1024);
    const small = input.getContext("2d")!;
    small.drawImage(canvas, 0, 0, 1024, 1024);
    const image = new RawImage(
      small.getImageData(0, 0, 1024, 1024).data,
      1024,
      1024,
      4,
    );
    send({ status: "Loading model…" });
    if (!model) {
      await configureRuntime(env);
      if (
        "gpu" in navigator &&
        (await navigator.gpu.requestAdapter().catch(() => null))
      )
        device = "webgpu";
    }
    const mask = await segment(image).catch(async (error) => {
      if (device === "wasm") throw error;
      await model?.dispose().catch(() => {});
      model = undefined;
      device = "wasm";
      return segment(image);
    });
    ctx.globalCompositeOperation = "destination-in";
    ctx.drawImage(mask.toCanvas(), 0, 0, canvas.width, canvas.height);
    send({ result: await canvas.convertToBlob() });
  } catch (error) {
    console.error(error);
    send({
      error:
        "Couldn’t process this image. Check the model download or try a smaller photo.",
    });
  }
};
