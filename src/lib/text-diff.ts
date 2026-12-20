import { diffArrays, createTwoFilesPatch } from "diff";

export type Options = {
  detail: "Words" | "Characters" | "Lines";
  ignoreCase: boolean;
  ignoreWhitespace: boolean;
  ignoreBlank: boolean;
};
export const defaults: Options = {
  detail: "Words",
  ignoreCase: false,
  ignoreWhitespace: false,
  ignoreBlank: false,
};
export type Line = {
  number: number;
  text: string;
  ranges?: [number, number][];
};
export type TextRow = { left?: Line; right?: Line; change?: number };
export type Comparison = {
  rows: TextRow[];
  count: number;
  added: number;
  removed: number;
  patch?: string;
};
export const maxBytes = 2 * 1024 * 1024;
export function readText(bytes: ArrayBuffer) {
  const value = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  if (/[\x00-\x08\x0e-\x1f]/.test(value)) throw Error("Binary data");
  return value.replace(/\r\n?/g, "\n");
}
function normalize(value: string, o: Options) {
  if (o.ignoreWhitespace) value = value.trim().replace(/\s+/g, " ");
  return o.ignoreCase ? value.toLowerCase() : value;
}
function lines(source: string, o: Options) {
  if (!source) return [];
  const result = source.split("\n").map((text, i) => ({ text, number: i + 1 }));
  if (result.length > 30000)
    throw Error("Compare up to 30,000 lines per input.");
  return o.ignoreBlank ? result.filter((l) => l.text.trim()) : result;
}
function tokens(value: string, o: Options) {
  const pattern =
    o.detail === "Characters" ? /\s+|\S/gu : /[\p{L}\p{M}\p{N}_]+|\s+|[^\s]/gu;
  const parts = Array.from(
    value.matchAll(
      o.detail === "Characters" && !o.ignoreWhitespace ? /./gu : pattern,
    ),
    (m) => ({ offset: m.index!, text: m[0] }),
  );
  if (o.ignoreWhitespace) {
    if (parts[0]?.text.trim() === "") parts.shift();
    if (parts.at(-1)?.text.trim() === "") parts.pop();
  }
  return parts;
}
function emphasize(a: Line, b: Line, o: Options) {
  if (o.detail === "Lines" || a.text.length + b.text.length > 12000) return;
  const left = tokens(a.text, o),
    right = tokens(b.text, o);
  const keys = (items: typeof left) => items.map((t) => normalize(t.text, o));
  const chunks = diffArrays(keys(left), keys(right), {
    maxEditLength: 500,
    timeout: 50,
  });
  if (!chunks) return;
  let i = 0,
    j = 0;
  for (const chunk of chunks) {
    const n = chunk.count;
    if (chunk.added || chunk.removed) {
      const line = chunk.added ? b : a,
        items = chunk.added ? right : left,
        start = chunk.added ? j : i;
      const end = items[start + n - 1];
      (line.ranges ??= []).push([
        items[start].offset,
        end.offset + end.text.length,
      ]);
    }
    if (!chunk.added) i += n;
    if (!chunk.removed) j += n;
  }
}

// Within a replacement block, preserve order and pair lines with common words.
// Bound the similarity matrix so a large paste stays linear after the line diff.
function align(a: Line[], b: Line[]): TextRow[] {
  if (!a.length || !b.length || a.length * b.length > 2500)
    return Array.from({ length: Math.max(a.length, b.length) }, (_, i) => ({
      left: a[i],
      right: b[i],
    }));
  const words = (line: Line) =>
    new Set(
      line.text
        .slice(0, 500)
        .toLowerCase()
        .match(/[\p{L}\p{N}_]+/gu),
    );
  const left = a.map(words),
    right = b.map(words);
  const scores = Array.from(
    { length: a.length + 1 },
    () => new Float64Array(b.length + 1),
  );
  for (let i = a.length - 1; i >= 0; i--) {
    for (let j = b.length - 1; j >= 0; j--) {
      let shared = 0;
      for (const word of left[i]) if (right[j].has(word)) shared++;
      const similarity =
        (2 * shared) / Math.max(1, left[i].size + right[j].size);
      scores[i][j] = Math.max(
        scores[i + 1][j],
        scores[i][j + 1],
        scores[i + 1][j + 1] + 0.2 + similarity,
      );
    }
  }
  const rows: TextRow[] = [];
  let i = 0,
    j = 0;
  while (i < a.length || j < b.length) {
    if (j === b.length || (i < a.length && scores[i][j] === scores[i + 1][j]))
      rows.push({ left: a[i++] });
    else if (i === a.length || scores[i][j] === scores[i][j + 1])
      rows.push({ right: b[j++] });
    else rows.push({ left: a[i++], right: b[j++] });
  }
  return rows;
}

export function compareText(
  original: string,
  modified: string,
  o: Options = defaults,
): Comparison {
  const a = lines(original, o),
    b = lines(modified, o);
  const keys = (items: Line[]) => items.map((l) => normalize(l.text, o));
  const chunks = diffArrays(keys(a), keys(b), {
    timeout: 1500,
    maxEditLength: 8000,
  });
  if (!chunks)
    throw Error(
      "These texts have too many differences. Compare smaller sections.",
    );
  const rows: TextRow[] = [];
  let i = 0,
    j = 0,
    count = 0,
    added = 0,
    removed = 0;
  const deadline = Date.now() + 1500;
  for (let k = 0; k < chunks.length; k++) {
    const part = chunks[k];
    if (!part.added && !part.removed) {
      for (let n = 0; n < part.count; n++)
        rows.push({ left: a[i++], right: b[j++] });
      continue;
    }
    const oldCount = part.removed ? part.count : 0;
    const newCount = part.added
      ? part.count
      : chunks[k + 1]?.added
        ? chunks[++k].count
        : 0;
    removed += oldCount;
    added += newCount;
    for (const { left, right } of align(
      a.slice(i, i + oldCount),
      b.slice(j, j + newCount),
    )) {
      if (left && right && Date.now() < deadline) emphasize(left, right, o);
      rows.push({ left, right, change: count });
    }
    i += oldCount;
    j += newCount;
    count++;
  }
  // A patch always reproduces the full input, even when the display ignores changes.
  const patch =
    original === modified
      ? undefined
      : createTwoFilesPatch(
          "original.txt",
          "modified.txt",
          original,
          modified,
          undefined,
          undefined,
          { timeout: 1500, maxEditLength: 8000 },
        );
  return { rows, count, added, removed, patch };
}

export type DisplayRow = TextRow | { hidden: number; start: number };
export function foldRows(
  rows: TextRow[],
  context: number,
  expanded: Set<number>,
) {
  const result: DisplayRow[] = [];
  for (let i = 0; i < rows.length;) {
    if (rows[i].change !== undefined) {
      result.push(rows[i++]);
      continue;
    }
    const start = i;
    while (i < rows.length && rows[i].change === undefined) i++;
    const first = start + (start ? context : 0),
      last = i - (i < rows.length ? context : 0);
    if (last <= first || expanded.has(start))
      result.push(...rows.slice(start, i));
    else
      result.push(
        ...rows.slice(start, first),
        { hidden: last - first, start },
        ...rows.slice(last, i),
      );
  }
  return result;
}

export function unifiedRows(rows: DisplayRow[]) {
  const result: DisplayRow[] = [];
  let pending: TextRow[] = [];
  for (const row of rows) {
    if ("hidden" in row || row.change === undefined) {
      result.push(...pending, row);
      pending = [];
    } else {
      if (row.left) result.push({ left: row.left, change: row.change });
      if (row.right) pending.push({ right: row.right, change: row.change });
    }
  }
  return result.concat(pending);
}
