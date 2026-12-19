import {
  ImageMagick,
  MagickFormat,
  QuantizeSettings,
  type IMagickImage,
} from "@imagemagick/magick-wasm";
import { ensureInitialized } from "./imagemagick";

export interface ImageSettings {
  quality: number;
  webp: boolean;
  lossless: boolean;
  palette: boolean;
  strip: boolean;
  shrink: boolean;
}

// Search using actual encoded byte counts. Never keep a view into WASM memory.
function encode(
  image: IMagickImage,
  format: MagickFormat,
  options: ImageSettings,
  target?: number,
) {
  const png = format === MagickFormat.Png;
  const fixed = png
    ? !options.palette
    : format === MagickFormat.WebP && options.lossless;
  let low = 1,
    high = 100;
  let best: Blob | undefined;
  while (low <= high) {
    const quality =
      target && !fixed ? Math.floor((low + high) / 2) : options.quality;
    const result = image.clone((copy) => {
      if (png && options.palette) {
        const settings = new QuantizeSettings();
        settings.colors = Math.max(2, Math.round((256 * quality) / 100));
        copy.quantize(settings);
      }
      copy.quality = png ? 95 : quality;
      if (format === MagickFormat.WebP)
        copy.settings.setDefine(format, "lossless", options.lossless);
      return copy.write(
        format,
        (data) =>
          new Blob([new Uint8Array(data)], {
            type: "image/" + format.toLowerCase(),
          }),
      );
    });
    if (!target) return result;
    if (result.size <= target) {
      best = result;
      low = quality + 1;
    } else high = quality - 1;
    if (fixed) break;
  }
  return best;
}

export async function compressImage(
  file: File,
  options: ImageSettings,
  target?: number,
) {
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (bytes.length < 24) throw Error("The image is incomplete.");
  const header = new DataView(bytes.buffer);
  const magic = header.getUint32(0);
  const png = magic === 0x89504e47;
  const webp = magic === 0x52494646 && header.getUint32(8) === 0x57454250;
  if (!png && !webp && magic >>> 16 !== 0xffd8)
    throw Error("Choose a JPEG, PNG or WebP image.");
  // Reject animated inputs instead of silently discarding frames.
  if (png) {
    for (let i = 8; i + 8 <= bytes.length; i += 8 + header.getUint32(i)) {
      const type = header.getUint32(i + 4);
      if (type === 0x49444154) break;
      if (type === 0x6163544c) throw Error("Animated PNG is unsupported.");
    }
  }
  if (webp && header.getUint32(12) === 0x56503858 && bytes[20] & 2)
    throw Error("Animated WebP is unsupported.");
  await ensureInitialized();
  const format =
    options.webp || webp
      ? MagickFormat.WebP
      : png
        ? MagickFormat.Png
        : MagickFormat.Jpeg;
  return ImageMagick.read(bytes, (image) => {
    image.autoOrient();
    if (options.strip) image.strip();
    let scale = 1;
    for (let attempt = 0; attempt < 14; attempt++) {
      const width = Math.max(1, Math.round(image.width * scale));
      const height = Math.max(1, Math.round(image.height * scale));
      const blob = image.clone((copy) => {
        if (scale < 1) copy.resize(width, height);
        return encode(copy, format, options, target);
      });
      if (blob) {
        const ext = format === MagickFormat.Jpeg ? "jpg" : format.toLowerCase();
        return {
          name: file.name.replace(/\.[^.]+$/, "") + "-compressed." + ext,
          blob,
        };
      }
      if (!options.shrink || (width === 1 && height === 1)) break;
      scale *= 0.75;
    }
    throw Error(
      "Couldn’t meet this limit. Try a larger size, WebP or smaller dimensions.",
    );
  });
}
