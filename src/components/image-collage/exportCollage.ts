import type { CollageLayout } from "../../lib/image-collage";
import type {
  ImageCollageFitMode,
  ImageCollageOutputFormat,
} from "./preferences";
export async function renderCollage(
  layout: CollageLayout,
  photoById: ReadonlyMap<string, { url: string }>,
  {
    fitMode,
    cornerRadius,
    backgroundColor,
    quality,
    outputFormat,
  }: {
    fitMode: ImageCollageFitMode;
    cornerRadius: number;
    backgroundColor: string;
    quality: number;
    outputFormat: ImageCollageOutputFormat;
  },
) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(layout.width);
  canvas.height = Math.round(layout.height);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas is not available in this browser.");

  ctx.fillStyle = backgroundColor;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  for (const tile of layout.tiles) {
    const photo = photoById.get(tile.imageId);
    if (!photo) continue;
    const image = await loadHtmlImage(photo.url);
    drawTile(ctx, image, tile, {
      fitMode,
      cornerRadius,
      backgroundColor,
    });
  }

  const mimeType = `image/${outputFormat}`;
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (result) => {
        if (result) resolve(result);
        else reject(new Error("Could not export the collage."));
      },
      mimeType,
      outputFormat === "png" ? undefined : quality / 100,
    );
  });

  return blob;
}
function drawTile(
  ctx: CanvasRenderingContext2D,
  image: HTMLImageElement,
  tile: CollageLayout["tiles"][number],
  options: {
    fitMode: ImageCollageFitMode;
    cornerRadius: number;
    backgroundColor: string;
  },
) {
  const x = Math.round(tile.x);
  const y = Math.round(tile.y);
  const width = Math.round(tile.width);
  const height = Math.round(tile.height);
  const radius = Math.min(options.cornerRadius, width / 2, height / 2);

  ctx.save();
  roundedRect(ctx, x, y, width, height, radius);
  ctx.clip();
  ctx.fillStyle = options.backgroundColor;
  ctx.fillRect(x, y, width, height);

  const scale =
    options.fitMode === "cover"
      ? Math.max(width / image.naturalWidth, height / image.naturalHeight)
      : Math.min(width / image.naturalWidth, height / image.naturalHeight);
  const drawWidth = image.naturalWidth * scale;
  const drawHeight = image.naturalHeight * scale;
  const drawX = x + (width - drawWidth) / 2;
  const drawY = y + (height - drawHeight) / 2;

  ctx.drawImage(image, drawX, drawY, drawWidth, drawHeight);
  ctx.restore();
}

function roundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + width - radius, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
  ctx.lineTo(x + width, y + height - radius);
  ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
  ctx.lineTo(x + radius, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function loadHtmlImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () =>
      reject(new Error("Could not draw one of the images."));
    image.src = src;
  });
}
