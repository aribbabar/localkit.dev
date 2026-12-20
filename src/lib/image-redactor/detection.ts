import { startOcr, type Language } from "../ocr";
import { createEngine } from "../../workers/client";
import * as redact from "../../workers/redact";
import { textMasks, type Rect } from "./geometry";
import { surface } from "./render";
const face = createEngine<typeof import("../../workers/face-detection.worker")>(
  () =>
    new Worker(
      new URL("../../workers/face-detection.worker.ts", import.meta.url),
      { type: "module" },
    ),
);
export async function scan(
  image: ImageBitmap,
  options: {
    faces: boolean;
    personal: boolean;
    keywords: string[];
    language: Language;
  },
  progress: (s: string) => void,
  signal: AbortSignal,
) {
  const found: (Rect & { category: string; uncertain?: boolean })[] = [];
  const notes: string[] = [];
  const stop = () => {
    face.cancel();
    redact.cancel();
  };
  signal.addEventListener("abort", stop, { once: true });
  try {
    if (options.faces) {
      progress("Looking for faces…");
      try {
        const scale = Math.min(1, 1600 / Math.max(image.width, image.height));
        const input =
          scale === 1
            ? image
            : await createImageBitmap(image, {
                resizeWidth: Math.max(1, Math.round(image.width * scale)),
                resizeHeight: Math.max(1, Math.round(image.height * scale)),
              });
        try {
          signal.throwIfAborted();
          const boxes = await face.method("faces")(input);
          found.push(...boxes.map((b) => ({ ...b, category: "Face" })));
        } finally {
          if (input !== image) input.close();
        }
      } catch {
        signal.throwIfAborted();
        notes.push("Face scan failed. Draw masks over faces manually.");
      }
    }
    if (options.personal || options.keywords.length) {
      progress("Loading OCR…");
      try {
        const read = await startOcr(
          options.language,
          "SPARSE_TEXT",
          progress,
          signal,
        );
        const scale = Math.min(1, 3200 / Math.max(image.width, image.height));
        const canvas = surface(
          Math.max(1, Math.round(image.width * scale)),
          Math.max(1, Math.round(image.height * scale)),
        );
        const ctx = canvas.getContext("2d")!;
        ctx.fillStyle = "white";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
        const data = await read(canvas);
        signal.throwIfAborted();
        progress("Checking text…");
        const hits = await redact.detectEntities(data.text, {
          entityTypes: options.personal
            ? [
                "name",
                "email",
                "phone",
                "card",
                "ssn",
                "address",
                "url",
                "location",
                "organization",
              ]
            : [],
          keywords: options.keywords,
          engine: "compromise",
          style: "blackbox",
        });
        const result = textMasks(data, hits);
        found.push(...result.masks);
        if (result.warning || !data.text.trim())
          notes.push(
            "Some text may be unreadable or missing. Check it manually.",
          );
      } catch {
        signal.throwIfAborted();
        notes.push("Text scan failed. Cover private text manually.");
      }
    }
    return { found, notes };
  } finally {
    stop();
    signal.removeEventListener("abort", stop);
  }
}
