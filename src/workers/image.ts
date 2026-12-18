import { createEngine } from "./client";
const engine = createEngine<typeof import("../lib/imagemagick")>(
  () =>
    new Worker(new URL("./image.worker.ts", import.meta.url), {
      type: "module",
    }),
);
export const cancel = engine.cancel;
export const convertBatch = engine.method("convertBatch");
export const getAvailableOutputFormats = engine.method(
  "getAvailableOutputFormats",
);
