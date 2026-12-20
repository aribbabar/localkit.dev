import { visit } from "jsonc-parser";

export type Json =
  null | boolean | number | string | Json[] | { [key: string]: Json };
export function composite(value: Json): value is Json[] | Record<string, Json> {
  return value !== null && typeof value === "object";
}
export const maxBytes = 2 * 1024 * 1024;
export function parseJson(source: string): { value?: Json; error?: string } {
  if (!source.trim()) return {};
  if (new Blob([source]).size > maxBytes)
    return { error: "Choose JSON up to 2 MB." };
  try {
    const value: Json = JSON.parse(source);
    let count = 0;
    function check(item: Json, depth: number) {
      if (++count > 30000 || depth > 100)
        throw Error("Limit reached. Use at most 30,000 values and 100 levels.");
      if (
        typeof item === "number" &&
        (!Number.isFinite(item) ||
          (Number.isInteger(item) && !Number.isSafeInteger(item)))
      )
        throw Error(
          "Number outside the safe range. Quote large IDs to preserve them.",
        );
      if (composite(item))
        for (const child of Object.values(item)) check(child, depth + 1);
    }
    check(value, 0);
    return { value };
  } catch (e) {
    const message = (e as Error).message;
    if (!(e instanceof SyntaxError)) return { error: message };
    const location = message.match(/line \d+ column \d+/i);
    if (location) return { error: message };
    // Some engines omit offsets for unexpected tokens. Stop at the first error.
    let pos = source.length;
    const stop = Symbol();
    try {
      visit(
        source,
        {
          onError(_, offset) {
            pos = offset;
            throw stop;
          },
          onObjectBegin: (_, __, ___, ____, path) => {
            if (path().length > 100) throw stop;
          },
          onArrayBegin: (_, __, ___, ____, path) => {
            if (path().length > 100) throw stop;
          },
        },
        { disallowComments: true },
      );
    } catch (error) {
      if (error !== stop) throw error;
    }
    const lines = source.slice(0, pos).split(/\r\n?|\n/);
    return {
      error:
        "Check line " +
        lines.length +
        ", column " +
        (lines.at(-1)!.length + 1) +
        ". " +
        message,
    };
  }
}
export function pointer(parent: string, key: string) {
  return parent + "/" + key.replaceAll("~", "~0").replaceAll("/", "~1");
}
