import type { Worker, Page } from "tesseract.js";
import {
  defaults,
  flattenShadows,
  type Adjustments,
} from "./ocr-preprocessing";

export const languages = {
  eng: "English",
  spa: "Spanish",
  fra: "French",
  deu: "German",
};
export const layouts = {
  AUTO: "Document",
  SINGLE_BLOCK: "Text block",
  SPARSE_TEXT: "Sparse text",
};
export type Layout = keyof typeof layouts;
export type Language = keyof typeof languages;

export function summarize(
  data: Pick<Page, "text" | "blocks" | "confidence">,
  width: number,
  height: number,
) {
  const words = (data.blocks ?? []).flatMap((b) =>
    b.paragraphs.flatMap((p) => p.lines.flatMap((l) => l.words)),
  );
  let cursor = 0;
  const text = data.text.trimEnd();
  const boxes = words.map(({ bbox, confidence, text: word }) => {
    const start = text.indexOf(word, cursor);
    if (start >= 0) cursor = start + word.length;
    return {
      word,
      verified: false,
      start,
      confidence,
      x: bbox.x0 / width,
      y: bbox.y0 / height,
      w: (bbox.x1 - bbox.x0) / width,
      h: (bbox.y1 - bbox.y0) / height,
    };
  });
  return { text, confidence: data.confidence, boxes };
}
export type Result = ReturnType<typeof summarize>;
export type WordBox = Result["boxes"][number];
export function needsReview(box: WordBox) {
  return !box.verified && box.start >= 0 && box.confidence < 75;
}

// Preserve positions of unchanged words, including repeated occurrences.
// A replaced word no longer has a reliable link to its source box.
export function trackEdit(boxes: WordBox[], before: string, after: string) {
  let left = 0;
  while (left < before.length && before[left] === after[left]) left++;
  let end = before.length,
    tail = after.length;
  while (end > left && tail > left && before[end - 1] === after[tail - 1]) {
    end--;
    tail--;
  }
  return boxes.flatMap((box) => {
    if (box.start < 0 || box.start + box.word.length <= left) return [box];
    if (box.start >= end)
      return [{ ...box, start: box.start + after.length - before.length }];
    return [];
  });
}
export interface Input {
  file: File;
  page?: number;
  name: string;
  settings: Adjustments;
  result?: Result;
  edited?: string;
  error?: string;
  changed?: boolean;
}
export async function inputs(file: File): Promise<Input[]> {
  if (file.type === "application/pdf" || /\.pdf$/i.test(file.name)) {
    const count = await (await import("./mupdf")).getPageCount(file);
    if (!count) throw Error("Empty PDF");
    return Array.from({ length: count }, (_, page) => ({
      file,
      page,
      name: file.name.replace(/\.pdf$/i, "") + " – page " + (page + 1),
      settings: defaults,
    }));
  }
  if (
    !/\.(png|jpe?g|webp|bmp)$/i.test(file.name) &&
    !/^image\/(png|jpeg|webp|bmp)$/.test(file.type)
  )
    throw Error("Unsupported image");
  return [{ file, name: file.name, settings: defaults }];
}
export function output(item: Input) {
  return item.edited ?? item.result?.text ?? "";
}
export function exportText(item: Input) {
  const base =
    item.page === undefined ? item.name.replace(/\.[^.]+$/, "") : item.name;
  return {
    name: (base.replace(/[\\/]/g, "_") || "text") + ".txt",
    blob: new Blob([output(item)], { type: "text/plain;charset=utf-8" }),
  };
}

export async function startOcr(
  language: Language,
  layout: Layout,
  progress: (status: string) => void,
  signal: AbortSignal,
) {
  const { createWorker, PSM, OEM } = await import("tesseract.js");
  signal.throwIfAborted();
  const root = new URL("/ocr/", location.origin).href;
  let worker: Worker | undefined;
  // Language load failures may reach errorHandler before createWorker settles.
  let fail!: (reason: unknown) => void;
  const failure = new Promise<never>((_, reject) => {
    fail = reject;
  });
  const stop = () => {
    void worker?.terminate();
    fail(signal.reason);
  };
  signal.addEventListener("abort", stop, { once: true });
  const ready = createWorker(language, OEM.LSTM_ONLY, {
    workerPath: root + "worker.min.js",
    workerBlobURL: false,
    corePath: root,
    langPath: root,
    cacheMethod: "write",
    errorHandler: fail,
    logger: ({ status, progress: value }) => {
      if (!signal.aborted)
        progress(
          status === "recognizing text"
            ? "Reading text " + Math.round(value * 100) + "%"
            : "Loading " + languages[language] + " OCR…",
        );
    },
  }).then(async (instance) => {
    worker = instance;
    if (signal.aborted) {
      await instance.terminate();
      signal.throwIfAborted();
    }
    await instance.setParameters({ tessedit_pageseg_mode: PSM[layout] });
    return instance;
  });
  const engine = await Promise.race([ready, failure]);
  return async (canvas: HTMLCanvasElement) => {
    const recognize = () =>
      Promise.race([
        engine.recognize(canvas, {}, { text: true, blocks: true }),
        failure,
      ]);
    let { data } = await recognize();
    if (!data.text.trim() && layout === "AUTO") {
      signal.throwIfAborted();
      flattenShadows(canvas);
      await Promise.race([
        engine.setParameters({ tessedit_pageseg_mode: PSM.SINGLE_BLOCK }),
        failure,
      ]);
      data = (await recognize()).data;
      await Promise.race([
        engine.setParameters({ tessedit_pageseg_mode: PSM.AUTO }),
        failure,
      ]);
    }
    return summarize(data, canvas.width, canvas.height);
  };
}
