import { glob, readFile, writeFile, stat } from "node:fs/promises";
import { join } from "node:path";

// Cloudflare Pages limits each static file to 25 MiB. Keep the original
// URL as a small manifest so dev can serve unsplit binaries directly.
export async function splitAssets(directory) {
  const chunkSize = 20 * 1024 * 1024;
  for await (const file of glob(
    [
      "whisper/**/*.onnx",
      "models/**/*.onnx",
      "_astro/*asyncify*.wasm",
      "_astro/ffmpeg-core*.wasm",
    ],
    { cwd: directory },
  )) {
    const path = join(directory, file);
    if ((await stat(path)).size <= 25 * 1024 * 1024) continue;
    const bytes = await readFile(path);
    const parts = Math.ceil(bytes.length / chunkSize);
    for (let i = 0; i < parts; i++) {
      await writeFile(
        path + "." + i,
        bytes.subarray(i * chunkSize, (i + 1) * chunkSize),
      );
    }
    await writeFile(path, JSON.stringify({ parts, size: bytes.length }));
  }
}
