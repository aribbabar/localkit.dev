import type { DetectedEntity, EntityType, RedactionStyle } from "./redactor";

export function span(
  text: string,
  start: number,
  end: number,
  type: EntityType = "custom",
): DetectedEntity {
  return { start, end, text: text.slice(start, end), type };
}

export function findAll(text: string, query: string) {
  const term = query.trim();
  if (!term) return [];
  const escaped = term.replace(/[.*+?^$()|[\]\\]/g, "\\$&");
  const start = /^[\p{L}\p{N}]/u.test(term) ? "(?<![\\p{L}\\p{N}])" : "";
  const end = /[\p{L}\p{N}]$/u.test(term) ? "(?![\\p{L}\\p{N}])" : "";
  const pattern = new RegExp(start + escaped + end, "giu");
  return Array.from(text.matchAll(pattern), (m) =>
    span(text, m.index, m.index + m[0].length),
  );
}

// Preserve the full extent of overlapping detections, including partial overlaps.
export function mergeRanges(text: string, matches: DetectedEntity[]) {
  const ranges: DetectedEntity[] = [];
  for (const match of matches.toSorted(
    (a, b) => a.start - b.start || b.end - a.end,
  )) {
    const last = ranges.at(-1);
    if (!last || match.start >= last.end) ranges.push(match);
    else if (match.end > last.end)
      ranges[ranges.length - 1] = span(text, last.start, match.end, last.type);
  }
  return ranges;
}

export interface Area {
  page: number;
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export interface PageMap {
  start: number;
  end: number;
  images: boolean;
  // Page-relative character boxes indexed by UTF-16 offset. Newlines have no box.
  boxes: ([number, number, number, number] | null)[];
}

export function areasFor(page: PageMap, index: number, match: DetectedEntity) {
  const areas: Area[] = [];
  let line: Area | undefined;
  for (
    let i = Math.max(match.start, page.start);
    i < Math.min(match.end, page.end);
    i++
  ) {
    const box = page.boxes[i - page.start];
    if (!box) {
      line = undefined;
      continue;
    }
    const [left, top, right, bottom] = box;
    if (!line) {
      line = { page: index, left, top, right, bottom };
      areas.push(line);
    } else {
      line.left = Math.min(line.left, left);
      line.top = Math.min(line.top, top);
      line.right = Math.max(line.right, right);
      line.bottom = Math.max(line.bottom, bottom);
    }
  }
  return areas;
}
// ── Placeholder labels ──

const PLACEHOLDER_MAP: Record<EntityType, string> = {
  custom: "[REDACTED]",
  card: "[CARD]",
  name: "[NAME]",
  address: "[ADDRESS]",
  ssn: "[SSN]",
  phone: "[PHONE]",
  email: "[EMAIL]",
  url: "[URL]",
  organization: "[ORGANIZATION]",
  location: "[LOCATION]",
};

const BLACKBOX = "\u2588\u2588\u2588\u2588\u2588\u2588";

export function applyRedactions(
  text: string,
  entities: DetectedEntity[],
  style: RedactionStyle,
): string {
  let from = 0;
  const parts: string[] = [];
  for (const entity of mergeRanges(text, entities)) {
    parts.push(
      text.slice(from, entity.start),
      style === "placeholder" ? PLACEHOLDER_MAP[entity.type] : BLACKBOX,
    );
    from = entity.end;
  }
  return parts.join("") + text.slice(from);
}
