import { FaceDetector, FilesetResolver } from "@mediapipe/tasks-vision";
import { expose } from "comlink";
import { rect, type Rect } from "../lib/image-redactor/geometry";
// MediaPipe 1.5 tries to POST runtime metrics. This isolated worker can
// only read the bundled model and runtime from our own origin.
const localFetch = globalThis.fetch.bind(globalThis);
globalThis.fetch = async (input, init) => {
  const request = new Request(input, init);
  if (
    new URL(request.url).origin !== location.origin ||
    request.method !== "GET"
  )
    throw new Error("Only local assets are allowed");
  return localFetch(request);
};
export async function faces(image: ImageBitmap) {
  const files = await FilesetResolver.forVisionTasks(
    location.origin + "/vision",
    true,
  );
  const detector = await FaceDetector.createFromOptions(files, {
    baseOptions: { modelAssetPath: location.origin + "/blazeface.tflite" },
    minDetectionConfidence: 0.5,
  });
  const results: Rect[] = [];
  const { width: w, height: h } = image;
  // Overlapping crops give distant faces more pixels in the short-range model.
  function scan(input: ImageBitmap | OffscreenCanvas, x: number, y: number) {
    for (const { boundingBox: b, categories } of detector.detect(input)
      .detections) {
      if (!b || (input !== image && categories[0].score < 0.75)) continue;
      const cx = (x + b.originX + b.width / 2) / w,
        cy = (y + b.originY + b.height / 2) / h;
      const dx = (b.width * 0.68) / w,
        dy = (b.height * 0.8) / h;
      if (
        !results.some(
          (r) =>
            Math.abs(cx - r.x - r.w / 2) < r.w * 0.28 &&
            Math.abs(cy - r.y - r.h / 2) < r.h * 0.28,
        )
      )
        results.push(rect(cx - dx, cy - dy, cx + dx, cy + dy));
    }
  }
  try {
    scan(image, 0, 0);
    const size = Math.ceil(Math.min(w, h) * 0.72);
    const tile = new OffscreenCanvas(size, size);
    function offsets(length: number) {
      const count = Math.min(5, Math.ceil((length - size) / (size * 0.7)));
      return Array.from({ length: count + 1 }, (_, i) =>
        Math.round(((length - size) * i) / Math.max(1, count)),
      );
    }
    const ctx = tile.getContext("2d")!;
    for (const x of offsets(w))
      for (const y of offsets(h)) {
        ctx.clearRect(0, 0, tile.width, tile.height);
        ctx.drawImage(image, -x, -y);
        scan(tile, x, y);
      }
    return results;
  } finally {
    image.close();
    detector.close();
  }
}
expose({ faces });
