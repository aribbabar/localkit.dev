import { composite, pointer, type Json } from "./json-utils";
export type Row = {
  path: string;
  before?: Json;
  after?: Json;
  op: "add" | "remove" | "replace" | "same";
};
export function compareJson(left: Json, right: Json) {
  const rows: Row[] = [];
  function walk(before: Json, after: Json, path: string) {
    if (
      composite(before) &&
      composite(after) &&
      Array.isArray(before) === Array.isArray(after)
    ) {
      const a = before as Record<string, Json>,
        b = after as Record<string, Json>;
      const keys = Object.keys(a);
      if (!keys.length && !Object.keys(b).length)
        rows.push({ path, before, after, op: "same" });
      for (const key of keys)
        if (Object.hasOwn(b, key)) walk(a[key], b[key], pointer(path, key));
      // Remove array entries from the end so subsequent indices remain valid.
      for (const key of keys.reverse())
        if (!Object.hasOwn(b, key))
          rows.push({ path: pointer(path, key), before: a[key], op: "remove" });
      for (const key of Object.keys(b))
        if (!Object.hasOwn(a, key))
          rows.push({ path: pointer(path, key), after: b[key], op: "add" });
    } else
      rows.push({
        path,
        before,
        after,
        op: before === after ? "same" : "replace",
      });
  }
  walk(left, right, "");
  return rows;
}
export function jsonPatch(rows: Row[]) {
  return rows
    .filter((row) => row.op !== "same")
    .map(({ op, path, after }) =>
      op === "remove" ? { op, path } : { op, path, value: after },
    );
}
