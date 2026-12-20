import { it, expect } from "vitest";
import {
  move,
  rect,
  textMasks,
  type Mask,
} from "../src/lib/image-redactor/geometry";
import { history, initial } from "../src/lib/image-redactor/history";
import { span } from "../src/lib/redaction-ranges";
it("normalizes reverse drags and clamps moves", () => {
  expect(rect(1.2, 1, -1, 0)).toEqual({ x: 0, y: 0, w: 1, h: 1 });
  expect(move(rect(0, 0, 0.5, 0.5), 1, -1)).toEqual({
    x: 0.5,
    y: 0,
    w: 0.5,
    h: 0.5,
  });
});
it("maps repeated terms independently and splits lines", () => {
  const text = "A A\nB";
  const boxes = [0, 2, 4].map((start) => ({
    start,
    word: text[start],
    x: start / 10,
    y: start === 4 ? 0.5 : 0,
    w: 0.1,
    h: 0.1,
    confidence: start === 4 ? 50 : 99,
    verified: false,
  }));
  const { masks, warning } = textMasks({ text, boxes, confidence: 90 }, [
    span(text, 2, 5),
  ]);
  expect(masks).toHaveLength(2);
  expect(masks[0].x).toBeGreaterThan(0.15);
  expect(masks[1].uncertain).toBe(true);
  expect(warning).toBe(true);
});
it("warns about unmatched text instead of masking the wrong region", () => {
  expect(
    textMasks({ text: "term", boxes: [], confidence: 100 }, [
      span("term", 0, 4),
    ]),
  ).toEqual({ masks: [], warning: true });
});
it("discards stale redo after new edits", () => {
  const mask: Mask = {
    ...rect(0, 0, 1, 1),
    id: 1,
    kind: "Solid",
    color: "#000000",
    strength: 10,
    enabled: true,
    category: "Manual",
  };
  const first = history(initial, () => [mask]);
  const undo = history(first, "undo");
  expect(history(undo, "redo")).toEqual(first);
  expect(history(undo, () => [{ ...mask, id: 2 }]).future).toHaveLength(0);
});
