import { test, expect } from "vitest";
import { applyPatch } from "diff";
import {
  compareText,
  defaults,
  foldRows,
  unifiedRows,
  readText,
} from "../src/lib/text-diff";

test("keeps insertions separate from adjacent word edits", () => {
  const result = compareText(
    "before\nsend to Paris\nafter",
    "before\nNew line\nsend to London\nafter",
  );
  expect(result).toMatchObject({ count: 1, added: 2, removed: 1 });
  expect(result.rows[1].left).toBeUndefined();
  expect(result.rows[2].left?.ranges).toEqual([[8, 13]]);
  expect(result.rows[2].right?.ranges).toEqual([[8, 14]]);
  expect(result.rows[3]).toMatchObject({
    left: { number: 3 },
    right: { number: 4 },
  });
  expect(
    unifiedRows(result.rows).map((row) =>
      "hidden" in row ? "" : (row.left ?? row.right)?.text,
    ),
  ).toEqual(["before", "send to Paris", "New line", "send to London", "after"]);
});

test("preserves original numbers and full patches under display filters", () => {
  const a = "One  two\n\nend\n",
    b = "  ONE two\nend";
  const result = compareText(a, b, {
    ...defaults,
    ignoreBlank: true,
    ignoreCase: true,
    ignoreWhitespace: true,
  });
  expect(result.count).toBe(0);
  expect(result.rows[1]).toMatchObject({
    left: { number: 3 },
    right: { number: 2 },
  });
  expect(applyPatch(a, result.patch!)).toBe(b);
});

test("character offsets retain emoji and preserve the unchanged prefix", () => {
  const result = compareText("A🐝B", "A🐞B", {
    ...defaults,
    detail: "Characters",
  });
  expect(result.rows[0].left?.ranges).toEqual([[1, 3]]);
  expect(
    compareText("cat", "cut", { ...defaults, detail: "Lines" }).rows[0].left
      ?.ranges,
  ).toBeUndefined();
});

test("context can be collapsed and expanded without losing data", () => {
  const result = compareText("a\nb\nc\nd\ne", "a\nb\nc\nd\nx");
  expect(foldRows(result.rows, 2, new Set())[0]).toEqual({
    hidden: 2,
    start: 0,
  });
  expect(foldRows(result.rows, 0, new Set([0]))).toEqual(result.rows);
});

test("handles empty inputs, duplicate lines and final newlines", () => {
  expect(compareText("", "").count).toBe(0);
  for (const [a, b] of [
    ["", "a"],
    ["a", ""],
    ["a", "a\n"],
    ["a\nb\nb\nc", "a\nb\nc"],
  ]) {
    const result = compareText(a, b);
    expect(result.count).toBe(1);
    expect(applyPatch(a, result.patch!)).toBe(b);
  }
});
test("rejects oversized line counts and binary, normalizes CRLF", () => {
  expect(() => compareText("\n".repeat(30000), "")).toThrow("30,000");
  expect(() => readText(new Uint8Array([0, 1]).buffer)).toThrow();
  expect(readText(new TextEncoder().encode("a\r\nb").buffer)).toBe("a\nb");
});
