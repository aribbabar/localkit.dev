import { it, expect } from "vitest";
import { defaults } from "../src/lib/image-to-svg";
import {
  loadImageToSvgPreferences as load,
  saveImageToSvgPreferences as save,
  sanitizeImageToSvgPreferences as sanitize,
} from "../src/components/image-to-svg/preferences";
it("migrates legacy black and white settings and clamps inputs", () => {
  expect(
    sanitize({
      potrace: { extractcolors: false },
      detail: 170,
      smoothness: -10,
      preset: "bad",
      colors: 19,
    }),
  ).toEqual({ ...defaults, mode: "mono", detail: 100, smoothness: 0 });
});
it("restores a palette and handles broken storage", () => {
  let value = "bad";
  const storage = {
    getItem: () => value,
    setItem: (_: string, v: string) => {
      value = v;
    },
  };
  expect(load(storage)).toEqual(defaults);
  const settings = { ...defaults, colors: 8, removeBackground: true };
  save(settings, storage);
  expect(load(storage)).toEqual(settings);
});
