export interface ImagePage {
  file: File;
  rotation: number;
}

export interface PageSettings {
  size: "Original" | "A4" | "US Letter";
  orientation: "Automatic" | "Portrait" | "Landscape";
  margin: "None" | "Small" | "Medium" | "Large";
  fit: "Fit" | "Fill";
}

export const defaultSettings: PageSettings = {
  size: "Original",
  orientation: "Automatic",
  margin: "None",
  fit: "Fit",
};

// Use PDF points throughout. Original maps 96 screen pixels to one inch.
export function imageLayout(w: number, h: number, settings: PageSettings) {
  const margin = { None: 0, Small: 18, Medium: 36, Large: 72 }[settings.margin];
  const scale = Math.min(0.75, (14400 - 2 * margin) / Math.max(w, h));
  let [width, height] =
    settings.size === "Original"
      ? [w * scale + 2 * margin, h * scale + 2 * margin]
      : settings.size === "A4"
        ? [595.28, 841.89]
        : [612, 792];
  const landscape =
    settings.orientation === "Automatic"
      ? w > h
      : settings.orientation === "Landscape";
  if (landscape !== width > height) [width, height] = [height, width];
  const innerWidth = width - 2 * margin;
  const innerHeight = height - 2 * margin;
  const factor = (settings.fit === "Fit" ? Math.min : Math.max)(
    innerWidth / w,
    innerHeight / h,
  );
  const drawWidth = w * factor;
  const drawHeight = h * factor;
  return {
    width,
    height,
    margin,
    innerWidth,
    innerHeight,
    drawWidth,
    drawHeight,
    x: (width - drawWidth) / 2,
    y: (height - drawHeight) / 2,
  };
}
