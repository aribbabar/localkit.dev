import { getLocalStorage } from "../../lib/storage";
import { defaults, type TraceOptions } from "../../lib/image-to-svg";
export const IMAGE_TO_SVG_PREFERENCES_KEY = "localkit:image-to-svg";
type StorageLike = Pick<Storage, "getItem" | "setItem">;
export function sanitizeImageToSvgPreferences(value: unknown): TraceOptions {
  if (!value || typeof value !== "object") return { ...defaults };
  const p = value as Partial<TraceOptions> & {
    potrace?: { extractcolors?: boolean };
  };
  const percent = (n: unknown, fallback: number) =>
    typeof n === "number" && Number.isFinite(n)
      ? Math.max(0, Math.min(100, Math.round(n)))
      : fallback;
  return {
    mode:
      p.mode === "mono" || (!p.mode && p.potrace?.extractcolors === false)
        ? "mono"
        : "color",
    preset:
      p.preset === "illustration" || p.preset === "photo" ? p.preset : "logo",
    detail: percent(p.detail, defaults.detail),
    smoothness: percent(p.smoothness, defaults.smoothness),
    colors: p.colors && [2, 4, 8, 16, 32, 64].includes(p.colors) ? p.colors : 0,
    removeBackground: p.removeBackground === true,
  };
}
export function loadImageToSvgPreferences(
  storage: StorageLike | undefined = getLocalStorage(),
): TraceOptions {
  try {
    const raw = storage?.getItem(IMAGE_TO_SVG_PREFERENCES_KEY);
    if (!raw) {
      return sanitizeImageToSvgPreferences(undefined);
    }
    return sanitizeImageToSvgPreferences(JSON.parse(raw));
  } catch {
    return sanitizeImageToSvgPreferences(undefined);
  }
}

export function saveImageToSvgPreferences(
  preferences: TraceOptions,
  storage: StorageLike | undefined = getLocalStorage(),
) {
  try {
    storage?.setItem(
      IMAGE_TO_SVG_PREFERENCES_KEY,
      JSON.stringify(sanitizeImageToSvgPreferences(preferences)),
    );
  } catch {
    // Storage may be unavailable or full.
  }
}
