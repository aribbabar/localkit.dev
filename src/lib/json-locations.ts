import { parseTree, type Node } from "jsonc-parser";
import { pointer } from "./json-utils";
import type { Row } from "./json-diff";

type Location = {
  start: number;
  end: number;
  line: number;
  last: number;
  column: number;
};
export type Mark = Location & { path: string; op: Row["op"] };
export type Locations = Map<string, Location>;

// Offsets refer to the user's source, preserving spacing and property order.
export function indexJson(source: string) {
  const root = parseTree(source);
  const locations: Locations = new Map();
  let line = 0,
    lineStart = 0,
    newline = source.indexOf("\n");
  function advance(offset: number) {
    while (newline !== -1 && newline < offset) {
      line++;
      lineStart = newline + 1;
      newline = source.indexOf("\n", lineStart);
    }
  }
  function walk(node: Node, path: string) {
    const start = node.offset,
      end = start + node.length;
    advance(start);
    const entry = { start, end, line, last: line, column: start - lineStart };
    locations.set(path, entry);
    node.children?.forEach((child, index) => {
      if (child.type === "property") {
        const [key, value] = child.children!;
        walk(value, pointer(path, key.value));
      } else walk(child, pointer(path, String(index)));
    });
    advance(end);
    entry.last = line;
  }
  if (root) walk(root, "");
  return locations;
}

export function getMarks(rows: Row[], locations: Locations) {
  const marks: Mark[] = [];
  for (const { op, path } of rows) {
    const value = locations.get(path);
    if (op !== "same" && value) marks.push({ ...value, path, op });
  }
  return marks.sort((a, b) => a.start - b.start);
}

// For additions and removals, anchor the missing side at the enclosing container.
export function locate(locations: Locations, path: string) {
  while (!locations.has(path) && path)
    path = path.slice(0, path.lastIndexOf("/"));
  return locations.get(path);
}

export function scrollAnchors(from: Locations, to: Locations) {
  const anchors = new Map<number, number>();
  for (const [path, entry] of from) {
    const other = to.get(path);
    if (other && !anchors.has(entry.line)) anchors.set(entry.line, other.line);
  }
  return anchors;
}

export function correspondingLine(anchors: Map<number, number>, line: number) {
  for (let i = line; i >= 0; i--) {
    const target = anchors.get(i);
    if (target !== undefined) return target + line - i;
  }
  return line;
}
