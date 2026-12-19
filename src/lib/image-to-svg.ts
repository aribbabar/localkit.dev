import type { Options as VTracerOptions } from "@visioncortex/vtracer";

export const PRESETS = {
  logo: { detail: 50, smoothness: 50 },
  illustration: { detail: 65, smoothness: 45 },
  photo: { detail: 40, smoothness: 60 },
};
export type Preset = keyof typeof PRESETS;
export interface TraceOptions {
  mode: "color" | "mono";
  preset: Preset;
  detail: number;
  smoothness: number;
  colors: number;
  removeBackground: boolean;
}
export const defaults: TraceOptions = {
  mode: "color",
  preset: "logo",
  ...PRESETS.logo,
  colors: 0,
  removeBackground: false,
};
export const PREVIEW_SIZE = 512;
export const exportSize = (settings: TraceOptions) =>
  settings.detail > 80 && settings.preset !== "photo" ? 1536 : 1024;

async function loadBitmap(
  file: File,
  maxDim?: number,
): Promise<{ bitmap: ImageBitmap; width: number; height: number }> {
  let bitmap = await createImageBitmap(file);
  let { width, height } = bitmap;

  if (maxDim && (width > maxDim || height > maxDim)) {
    const scale = Math.min(maxDim / width, maxDim / height);
    const newWidth = Math.max(1, Math.round(width * scale));
    const newHeight = Math.max(1, Math.round(height * scale));
    const originalBitmap = bitmap;
    bitmap = await createImageBitmap(file, {
      resizeWidth: newWidth,
      resizeHeight: newHeight,
      resizeQuality: "high",
    });
    originalBitmap.close();
    width = newWidth;
    height = newHeight;
  }

  return { bitmap, width, height };
}

export async function extractImageData(
  file: File,
  maxDim?: number,
): Promise<ImageData> {
  const { bitmap, width, height } = await loadBitmap(file, maxDim);

  if (typeof OffscreenCanvas !== "undefined") {
    const canvas = new OffscreenCanvas(width, height);
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Failed to create offscreen canvas context");
    ctx.drawImage(bitmap, 0, 0);
    bitmap.close();
    return ctx.getImageData(0, 0, width, height);
  }

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    bitmap.close();
    throw new Error("Failed to create canvas context");
  }
  ctx.drawImage(bitmap, 0, 0);
  bitmap.close();
  return ctx.getImageData(0, 0, width, height);
}

// Erase only the border-connected matte, preserving enclosed areas of the same color.
export function removeMatte({ data, width, height }: ImageData) {
  const last = width * height - 1;
  const corners = [0, width - 1, last - width + 1, last].filter(
    (i) => data[i * 4 + 3] > 240,
  );
  const similar = (a: number, b: number) =>
    [0, 1, 2].every((c) => Math.abs(data[a * 4 + c] - data[b * 4 + c]) <= 24);
  const sample = corners.find(
    (a) => corners.filter((b) => similar(a, b)).length >= 3,
  );
  if (sample === undefined) return;
  const queue = new Uint32Array(width * height);
  let head = 0,
    tail = 0;
  function add(i: number) {
    if (data[i * 4 + 3] && similar(i, sample!)) {
      data[i * 4 + 3] = 0;
      queue[tail++] = i;
    }
  }
  for (let x = 0; x < width; x++) {
    add(x);
    add(last - x);
  }
  for (let y = 0; y < height; y++) {
    add(y * width);
    add(y * width + width - 1);
  }
  while (head < tail) {
    const i = queue[head++];
    if (i >= width) add(i - width);
    if (i + width <= last) add(i + width);
    if (i % width) add(i - 1);
    if (i % width !== width - 1) add(i + 1);
  }
}

export function colorSettings(options: TraceOptions): VTracerOptions {
  const { detail, smoothness, preset, colors } = options;
  const profile =
    preset === "illustration"
      ? "poster"
      : preset === "photo"
        ? "photo"
        : undefined;
  const delta = detail - PRESETS[preset].detail;
  const smoothing = smoothness - PRESETS[preset].smoothness;
  return {
    ...(profile ? { preset: profile } : {}),
    ...(colors ? { maxColors: colors } : {}),
    ...(delta
      ? {
          filterSpeckle: Math.max(1, Math.round(4 - delta / 12)),
          colorPrecision: Math.max(2, Math.min(8, 6 + Math.round(delta / 20))),
        }
      : {}),
    ...(smoothing
      ? {
          cornerThreshold: Math.max(1, Math.round(60 + smoothing)),
          lengthThreshold: Math.max(3, 4 + smoothing / 25),
        }
      : {}),
  };
}

let monoEngine: Promise<typeof import("esm-potrace-wasm")> | undefined;
async function monochrome(image: ImageData, options: TraceOptions) {
  monoEngine ??= import("esm-potrace-wasm").then(async (module) => {
    await module.init();
    return module;
  });
  // Composite transparency onto white so invisible RGB never becomes ink.
  const { data } = image;
  for (let i = 0; i < data.length; i += 4) {
    const alpha = data[i + 3] / 255;
    if (alpha === 1) continue;
    for (let c = i; c < i + 3; c++) data[c] = 255 + (data[c] - 255) * alpha;
    data[i + 3] = 255;
  }
  const { potrace } = await monoEngine;
  return potrace(image, {
    extractcolors: false,
    pathonly: false,
    turnpolicy: 4,
    opticurve: 1,
    turdsize: Math.round(12 * (1 - options.detail / 100)),
    alphamax: options.smoothness / 80,
    opttolerance: 0.05 + options.smoothness / 400,
  });
}

export async function convertFile(
  file: File,
  options: TraceOptions,
  maxDim = exportSize(options),
) {
  const image = await extractImageData(file, maxDim);
  const { data, width, height } = image;
  if (options.removeBackground) removeMatte(image);
  let svg: string;
  if (options.mode === "mono") svg = await monochrome(image, options);
  else {
    const { vectorize_rgba } =
      await import("@visioncortex/vtracer/pkg/vtracer_wasm.js");
    svg = vectorize_rgba(
      new Uint8Array(data.buffer, data.byteOffset, data.byteLength),
      width,
      height,
      colorSettings(options),
    );
    // VTracer emits fixed pixel dimensions. Supply a viewport for scalable embedding.
    if (!svg.includes("viewBox="))
      svg = svg.replace("<svg ", `<svg viewBox="0 0 ${width} ${height}" `);
  }
  if (!svg.includes("<svg")) throw new Error("Tracing failed");
  return {
    name: file.name.replace(/\.[^.]+$/, "") + ".svg",
    svg,
    width,
    height,
  };
}

export function describeSvg(svg: string) {
  const fills = new Set(
    Array.from(svg.matchAll(/\bfill="(#[a-f0-9]+)"/gi), (match) =>
      match[1].toLowerCase(),
    ),
  );
  const paths = svg.match(/<path\b/g)?.length ?? 0;
  return { paths, colors: fills.size || (paths ? 1 : 0) };
}
