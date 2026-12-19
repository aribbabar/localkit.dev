import type QrScanner from "qr-scanner";

export type Scan = QrScanner.ScanResult & {
  preview: string;
  width: number;
  height: number;
};

export function capture(
  source: HTMLImageElement | HTMLVideoElement,
  limit: number,
) {
  const video = source instanceof HTMLVideoElement;
  const w = video ? source.videoWidth : source.naturalWidth;
  const h = video ? source.videoHeight : source.naturalHeight;
  const scale = Math.min(1, limit / Math.max(w, h));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(w * scale));
  canvas.height = Math.max(1, Math.round(h * scale));
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "white";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
  return canvas;
}

export function snapshot(
  canvas: HTMLCanvasElement,
  result: QrScanner.ScanResult,
): Scan {
  const { width, height } = canvas;
  return {
    ...result,
    width,
    height,
    preview: canvas.toDataURL("image/jpeg", 0.92),
  };
}

export async function scanFile(file: File) {
  if (
    !["image/png", "image/jpeg", "image/webp", "image/bmp"].includes(file.type)
  )
    throw new Error("Choose a PNG, JPEG, WebP or BMP image.");
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode().catch(() => {
      throw new Error("This image couldn’t be read. Try another file.");
    });
    const { default: Scanner } = await import("qr-scanner");
    for (const limit of [1200, 3000]) {
      const canvas = capture(image, limit);
      try {
        const result = await Scanner.scanImage(canvas, {
          returnDetailedScanResult: true,
        });
        return snapshot(canvas, result);
      } catch (error) {
        if (error !== Scanner.NO_QR_CODE_FOUND)
          throw new Error("Scanning failed. Try a smaller image.");
        if (Math.max(image.naturalWidth, image.naturalHeight) <= limit) break;
      }
    }
    throw new Error(
      "No QR code found. Crop closer to the code or try a clearer image.",
    );
  } finally {
    URL.revokeObjectURL(url);
  }
}
