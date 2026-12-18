import { createEngine } from "./client";
const engine = createEngine<typeof import("../lib/image-to-svg")>(
  () =>
    new Worker(new URL("./trace.worker.ts", import.meta.url), {
      type: "module",
    }),
);
export const cancel = engine.cancel;
export const convertBatch = engine.method("convertBatch");
export const convertFile = engine.method("convertFile");
