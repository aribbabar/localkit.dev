import { createEngine } from "./client";
const engine = createEngine<typeof import("../lib/svg-optimizer")>(
  () =>
    new Worker(new URL("./svg.worker.ts", import.meta.url), { type: "module" }),
);
export const cancel = engine.cancel;
export const optimizeSvgBatch = engine.method("optimizeSvgBatch");
export const optimizeSvgAsset = engine.method("optimizeSvgAsset");
