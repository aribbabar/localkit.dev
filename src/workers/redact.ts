import { createEngine } from "./client";
const engine = createEngine<typeof import("../lib/redactor")>(
  () =>
    new Worker(new URL("./redact.worker.ts", import.meta.url), {
      type: "module",
    }),
);
export const cancel = engine.cancel;
export const extractTextFromFile = engine.method("extractTextFromFile");
export const detectEntities = engine.method("detectEntities");
export const applyRedactions = engine.method("applyRedactions");
export const redactPdf = engine.method("redactPdf");
export const createRedactedTextFile = engine.method("createRedactedTextFile");
export const inspectPdf = engine.method("inspectPdf");
export const previewPage = engine.method("previewPage");
