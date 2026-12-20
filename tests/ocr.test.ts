import { it, expect } from "vitest";
import { adjustPixels, geometry, defaults } from "../src/lib/ocr-preprocessing";
import {
  exportText,
  inputs,
  output,
  trackEdit,
  needsReview,
} from "../src/lib/ocr";

it("crops before rotation, doubles small print and caps large canvases", () => {
  expect(
    geometry(400, 200, {
      ...defaults,
      rotation: 90,
      left: 25,
      bottom: 10,
      upscale: true,
    }),
  ).toMatchObject({ x: 100, width: 360, height: 600 });
  expect(geometry(8000, 6000, defaults)).toMatchObject({
    width: 3200,
    height: 2400,
  });
  expect(() => geometry(20, 20, { ...defaults, right: 100 })).toThrow();
});
it("applies optional filters without touching alpha", () => {
  const pixels = new Uint8ClampedArray([255, 0, 0, 255, 255, 255, 255, 255]);
  adjustPixels(pixels, {
    ...defaults,
    grayscale: true,
    contrast: true,
    invert: true,
  });
  expect([...pixels]).toEqual([210, 210, 210, 255, 0, 0, 0, 255]);
});
it("preserves user edits including blank strings and removes paths from downloads", async () => {
  const [item] = await inputs(new File([], "folder/cover.png"));
  item.result = { text: "original", boxes: [], confidence: 87 };
  item.edited = "corrected\ntext";
  expect(exportText(item).name).toBe("folder_cover.txt");
  expect(await exportText(item).blob.text()).toBe(item.edited);
  item.edited = "";
  expect(output(item)).toBe("");
  await expect(inputs(new File([], "bad.txt"))).rejects.toThrow();
});
it("tracks repeated uncertain words through edits and verification", () => {
  const word = {
    word: "tea",
    confidence: 55,
    start: 0,
    verified: false,
    x: 0,
    y: 0,
    w: 0.1,
    h: 0.1,
  };
  const pair = [word, { ...word, start: 4 }];
  const corrected = trackEdit(pair, "tea tea", "coffee tea");
  expect(corrected.map((box) => box.start)).toEqual([7]);
  expect(needsReview(corrected[0])).toBe(true);
  expect(needsReview({ ...corrected[0], verified: true })).toBe(false);
  expect(trackEdit(corrected, "coffee tea", "tea")[0].start).toBe(0);
  expect(trackEdit(pair, "tea tea", "tea ")).toEqual([word]);
});
