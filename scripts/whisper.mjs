import { mkdir, rename, access } from "node:fs/promises";
import { pipeline } from "node:stream/promises";
import { createWriteStream } from "node:fs";

const revisions = {
  tiny: "ff4177021cc41f7db950912b73ea4fdf7d01d8e7",
  base: "27a07b4b52b3a4c5886134bb4320e93e1a4bbc7c",
  small: "36050c46d777d46dc4b5f43f6d90574fc38f8732",
};
const files = [
  "config.json",
  "generation_config.json",
  "preprocessor_config.json",
  "tokenizer.json",
  "tokenizer_config.json",
  "onnx/encoder_model_quantized.onnx",
  "onnx/decoder_model_merged_quantized.onnx",
];
for (const [size, revision] of Object.entries(revisions)) {
  const model = "whisper-" + size;
  await download("public/whisper/" + model, model, revision, files);
}
await download(
  "public/models/ormbg",
  "ormbg-ONNX",
  "034e2d884afbab897e10e78fc5bb566b29533fd6",
  ["config.json", "preprocessor_config.json", "onnx/model_quantized.onnx"],
);

async function download(root, model, revision, files) {
  await mkdir(root + "/onnx", { recursive: true });
  for (const file of files) {
    const target = root + "/" + file;
    if (
      await access(target).then(
        () => true,
        () => false,
      )
    )
      continue;
    console.log("Downloading", model, file);
    const url =
      "https://huggingface.co/onnx-community/" +
      model +
      "/resolve/" +
      revision +
      "/" +
      file;
    for (let attempt = 1; ; attempt++) {
      try {
        const response = await fetch(url);
        if (!response.ok) throw Error(url + " returned " + response.status);
        await pipeline(response.body, createWriteStream(target + ".tmp"));
        await rename(target + ".tmp", target);
        break;
      } catch (error) {
        if (attempt === 3) throw error;
      }
    }
  }
}
