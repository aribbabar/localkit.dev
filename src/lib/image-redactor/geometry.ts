import type { Result } from "../ocr";
import type { DetectedEntity } from "../redactor";
export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}
export interface Style {
  kind: "Solid" | "Pixelate" | "Blur";
  color: string;
  strength: number;
}
export interface Mask extends Rect, Style {
  id: number;
  category: string;
  enabled: boolean;
  uncertain?: boolean;
}
export const clamp = (n: number, max = 1) => Math.max(0, Math.min(max, n));
export function rect(a: number, b: number, c: number, d: number) {
  const x = clamp(Math.min(a, c)),
    y = clamp(Math.min(b, d));
  return { x, y, w: clamp(Math.max(a, c)) - x, h: clamp(Math.max(b, d)) - y };
}
export function move<T extends Rect>(r: T, dx: number, dy: number) {
  return { ...r, x: clamp(r.x + dx, 1 - r.w), y: clamp(r.y + dy, 1 - r.h) };
}
export function textMasks({ boxes, text }: Result, hits: DetectedEntity[]) {
  const masks: (Rect & { category: string; uncertain: boolean })[] = [];
  let warning = boxes.some((b) => b.start < 0 || b.confidence < 75);
  for (const hit of hits) {
    let line: Rect | undefined,
      end = hit.start,
      uncertain = false;
    function finish() {
      if (!line) return;
      const { x, y, w, h } = line;
      masks.push({
        ...rect(x - w * 0.04, y - h * 0.16, x + w * 1.04, y + h * 1.16),
        category: hit.type,
        uncertain,
      });
      line = undefined;
      uncertain = false;
    }
    for (const b of boxes) {
      if (
        b.start < 0 ||
        b.start >= hit.end ||
        b.start + b.word.length <= hit.start
      )
        continue;
      const gap = text.slice(end, b.start);
      if (gap.includes("\n")) finish();
      if (gap.trim()) warning = true;
      uncertain ||= b.confidence < 75;
      line = line
        ? rect(
            Math.min(line.x, b.x),
            Math.min(line.y, b.y),
            Math.max(line.x + line.w, b.x + b.w),
            Math.max(line.y + line.h, b.y + b.h),
          )
        : b;
      end = b.start + b.word.length;
    }
    if (text.slice(end, hit.end).trim()) warning = true;
    finish();
  }
  return { masks, warning };
}
