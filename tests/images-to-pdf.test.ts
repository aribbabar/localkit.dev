import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { imageLayout, defaultSettings } from "../src/lib/pdf-image-layout";
import { imagesToPdf, getPdfInfo } from "../src/lib/mupdf";

describe("Images to PDF", () => {
  it("uses original dimensions with added margins and limits large pages", () => {
    expect(
      imageLayout(960, 480, { ...defaultSettings, margin: "Small" }),
    ).toMatchObject({ width: 756, height: 396, x: 18, y: 18 });
    expect(imageLayout(40000, 20000, defaultSettings)).toMatchObject({
      width: 14400,
      height: 7200,
    });
  });
  it("centers Fit and clips Fill inside portrait Letter margins", () => {
    const settings = {
      ...defaultSettings,
      size: "US Letter",
      orientation: "Portrait",
      margin: "Medium",
    } as const;
    expect(imageLayout(200, 100, settings)).toMatchObject({
      x: 36,
      y: 261,
      drawWidth: 540,
      drawHeight: 270,
    });
    expect(imageLayout(200, 100, { ...settings, fit: "Fill" })).toMatchObject({
      x: -414,
      y: 36,
      drawWidth: 1440,
      drawHeight: 720,
    });
  });
  it("exports a single JPEG and normalizes the filename", async () => {
    const file = new File(
      [readFileSync(new URL("./images/JPG.jpg", import.meta.url))],
      "photo.jpg",
    );
    const output = await imagesToPdf(
      [{ file, rotation: 0 }],
      { ...defaultSettings, size: "A4", orientation: "Landscape" },
      " album.PDF ",
    );
    expect(output.name).toBe("album.pdf");
    const { pages: info } = await getPdfInfo(
      new File([output.blob], output.name),
    );
    expect(info).toHaveLength(1);
    expect(info[0].width).toBeCloseTo(841.89);
    expect(info[0].height).toBeCloseTo(595.28);
  });
  it("rejects empty input", async () => {
    await expect(imagesToPdf([], defaultSettings, "")).rejects.toThrow(
      "at least one",
    );
  });
});
