import type { Mask } from "./geometry";
export function surface(w: number, h: number) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  return canvas;
}
export function paint(
  canvas: HTMLCanvasElement,
  image: ImageBitmap,
  masks: Mask[],
  white = false,
) {
  const { width: w, height: h } = canvas;
  const ctx = canvas.getContext("2d")!;
  ctx.clearRect(0, 0, w, h);
  if (white) {
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, w, h);
  }
  ctx.drawImage(image, 0, 0, w, h);
  // Cover secrets before sampling, so blur can't spread their colors outside
  // a mask. Reapply solid fills afterward to preserve their exact edges.
  const enabled = masks.filter((m) => m.enabled);
  const covers = enabled.filter((m) => m.kind === "Solid");
  const effects = enabled.filter((m) => m.kind !== "Solid");
  const layers = effects.length ? [...covers, ...effects, ...covers] : covers;
  for (const m of layers) {
    const x = Math.floor(m.x * w),
      y = Math.floor(m.y * h);
    const width = Math.ceil((m.x + m.w) * w) - x,
      height = Math.ceil((m.y + m.h) * h) - y;
    if (!width || !height) continue;
    if (m.kind === "Solid") {
      ctx.fillStyle = m.color;
      ctx.fillRect(x, y, width, height);
      continue;
    }
    const block = Math.max(2, (m.strength * w) / image.width);
    const tile = surface(
      Math.max(1, Math.round(width / block)),
      Math.max(1, Math.round(height / block)),
    );
    const small = tile.getContext("2d")!;
    small.imageSmoothingQuality = "high";
    small.drawImage(canvas, x, y, width, height, 0, 0, tile.width, tile.height);
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, width, height);
    ctx.clip();
    ctx.fillStyle = "#fff";
    ctx.fillRect(x, y, width, height);
    ctx.imageSmoothingEnabled = m.kind === "Blur";
    ctx.drawImage(tile, x, y, width, height);
    if (m.kind === "Blur" && "filter" in ctx) {
      ctx.filter = "blur(" + block * 0.65 + "px)";
      ctx.drawImage(tile, x, y, width, height);
    }
    ctx.restore();
  }
}
export async function download(
  image: ImageBitmap,
  masks: Mask[],
  name: string,
  format: string,
  quality: number,
) {
  const out = surface(image.width, image.height);
  try {
    paint(out, image, masks, format === "jpeg");
    const mime = "image/" + format;
    const blob = await new Promise<Blob | null>((resolve) =>
      out.toBlob(resolve, mime, quality / 100),
    );
    if (!blob || blob.type !== mime) throw Error("Encoding failed");
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = name.replace(/\.[^.]+$/, "") + "-redacted." + format;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 30000);
  } finally {
    out.width = 0;
  }
}
