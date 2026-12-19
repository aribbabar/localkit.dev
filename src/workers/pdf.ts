import { createEngine } from "./client";
const engine = createEngine<typeof import("../lib/mupdf")>(
  () =>
    new Worker(new URL("./pdf.worker.ts", import.meta.url), { type: "module" }),
);
export const cancel = engine.cancel;
export const getPageCount = engine.method("getPageCount");
export const pageThumbnails = engine.method("pageThumbnails");
export const pdfToImages = engine.method("pdfToImages");
export const pdfToText = engine.method("pdfToText");
export const pdfToHtml = engine.method("pdfToHtml");
export const pdfToDocx = engine.method("pdfToDocx");
export const extractPages = engine.method("extractPages");
export const mergePdfs = engine.method("mergePdfs");
export const splitPdf = engine.method("splitPdf");
export const compressPdf = engine.method("compressPdf");
export { parsePageRange, splitEveryNPages } from "../lib/page-ranges";
export const imagesToPdf = engine.method("imagesToPdf");
