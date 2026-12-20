export const defaults = {
  rotation: 0,
  left: 0,
  right: 0,
  top: 0,
  bottom: 0,
  grayscale: false,
  contrast: false,
  invert: false,
  upscale: false,
};
export type Adjustments = typeof defaults;

// Compare ink with nearby paper instead of a global threshold. Keep one
// rolling column sum per pixel column so large scans don't need a second canvas.
export function flattenShadows(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext("2d")!;
  const { width, height } = canvas;
  const pixels = ctx.getImageData(0, 0, width, height);
  const data = pixels.data;
  const gray = new Uint8Array(width * height);
  for (let i = 0; i < gray.length; i++)
    gray[i] = (data[4 * i] + 2 * data[4 * i + 1] + data[4 * i + 2]) / 4;
  const radius = 24;
  const sums = new Int32Array(width);
  for (let y = -radius; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (y + radius < height) sums[x] += gray[(y + radius) * width + x];
      if (y > radius) sums[x] -= gray[(y - radius - 1) * width + x];
    }
    if (y < 0) continue;
    const rows = Math.min(height, y + radius + 1) - Math.max(0, y - radius);
    let sum = 0;
    for (let x = -radius; x < width; x++) {
      if (x + radius < width) sum += sums[x + radius];
      if (x > radius) sum -= sums[x - radius - 1];
      if (x < 0) continue;
      const count =
        rows * (Math.min(width, x + radius + 1) - Math.max(0, x - radius));
      const i = y * width + x;
      const value = gray[i] * count < sum * 0.86 ? 0 : 255;
      data[4 * i] = data[4 * i + 1] = data[4 * i + 2] = value;
    }
  }
  ctx.putImageData(pixels, 0, 0);
}

export function geometry(
  width: number,
  height: number,
  settings: Adjustments,
  limit = 3200,
) {
  const { rotation, left, right, top, bottom, upscale } = settings;
  const w = (width * (100 - left - right)) / 100,
    h = (height * (100 - top - bottom)) / 100;
  if (w <= 0 || h <= 0) throw Error("Crop leaves no image.");
  const scale = Math.min(upscale ? 2 : 1, limit / Math.max(w, h));
  const dw = Math.max(1, Math.round(w * scale)),
    dh = Math.max(1, Math.round(h * scale));
  const sideways = rotation % 180 !== 0;
  return {
    x: (width * left) / 100,
    y: (height * top) / 100,
    w,
    h,
    dw,
    dh,
    width: sideways ? dh : dw,
    height: sideways ? dw : dh,
  };
}

export async function prepare(
  file: File,
  page: number | undefined,
  settings: Adjustments,
  preview = false,
) {
  // PDF rendering, canvas and the OCR worker briefly hold separate copies.
  const compact = matchMedia("(max-width: 800px)").matches;
  const limit = preview ? (compact ? 960 : 1500) : compact ? 2100 : 3200;
  let source: Blob = file;
  if (page !== undefined) {
    const { pdfPageToImage } = await import("./mupdf");
    const edge = Math.min(limit, 2800);
    source = (
      await pdfPageToImage(await file.arrayBuffer(), page, "png", 150, 85, edge)
    ).blob;
  }
  const image = await createImageBitmap(source);
  try {
    const g = geometry(image.width, image.height, settings, limit);
    const canvas = document.createElement("canvas");
    canvas.width = g.width;
    canvas.height = g.height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw Error("Canvas unavailable");
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, g.width, g.height);
    ctx.translate(g.width / 2, g.height / 2);
    ctx.rotate((settings.rotation * Math.PI) / 180);
    ctx.drawImage(image, g.x, g.y, g.w, g.h, -g.dw / 2, -g.dh / 2, g.dw, g.dh);
    if (settings.grayscale || settings.contrast || settings.invert) {
      const pixels = ctx.getImageData(0, 0, g.width, g.height);
      adjustPixels(pixels.data, settings);
      ctx.putImageData(pixels, 0, 0);
    }
    return canvas;
  } finally {
    image.close();
  }
}

export function adjustPixels(data: Uint8ClampedArray, settings: Adjustments) {
  for (let i = 0; i < data.length; i += 4) {
    const gray = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
    for (let c = i; c < i + 3; c++) {
      let v = settings.grayscale ? gray : data[c];
      if (settings.contrast) v = (v - 128) * 1.6 + 128;
      data[c] = settings.invert ? 255 - v : v;
    }
  }
}
