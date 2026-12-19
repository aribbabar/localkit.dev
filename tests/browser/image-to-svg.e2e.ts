import { test, expect } from "@playwright/test";
import sharp from "sharp";
import JSZip from "jszip";
import { readFile } from "node:fs/promises";

async function sample() {
  const buffer = await sharp(
    Buffer.from(
      '<svg width="640" height="360" xmlns="http://www.w3.org/2000/svg"><rect width="640" height="360" fill="white"/><circle cx="210" cy="180" r="100" fill="navy"/><circle cx="430" cy="180" r="95" fill="red"/></svg>',
    ),
  )
    .png()
    .toBuffer();
  return { name: "sample.png", mimeType: "image/png", buffer };
}
test.beforeEach(async ({ page }) => {
  await page.goto("/tools/image-to-svg/");
  await page
    .locator("astro-island[ssr]")
    .first()
    .waitFor({ state: "detached" });
});
test("image-to-svg compares and downloads the finished trace with either engine", async ({
  page,
}) => {
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await page
    .locator("input[type=file]")
    .first()
    .setInputFiles(await sample());
  const save = button("Download SVG");
  await expect(save).toBeEnabled();
  await page.getByLabel("Remove background").check();
  await page.getByRole("combobox", { name: "Colors" }).selectOption("4");
  await page.getByRole("slider", { name: "Smoothness" }).press("ArrowRight");
  await expect(save).toBeEnabled();
  await button("Compare").click();
  const slider = page.getByLabel("Compare original and SVG");
  await slider.press("ArrowRight");
  await expect(slider).toHaveValue("51");
  await button("Zoom in").click();
  await button("Fit").click();
  for (const engine of ["VTracer", "Potrace"]) {
    if (engine === "Potrace") await button("Black & white").click();
    await expect(
      page.getByText("Powered by " + engine, { exact: true }),
    ).toBeVisible();
    await expect(save).toBeEnabled();
    const img = page.getByAltText("Traced SVG");
    await expect
      .poll(() => img.evaluate((i: HTMLImageElement) => i.naturalWidth))
      .toBeGreaterThan(0);
    const preview = await img.evaluate(async (i: HTMLImageElement) =>
      (await fetch(i.src)).text(),
    );
    const download = page.waitForEvent("download");
    await save.click();
    const data = await readFile(await (await download).path());
    expect(data.toString()).toBe(preview);
    const pixels = await sharp(data)
      .resize(640, 360)
      .ensureAlpha()
      .raw()
      .toBuffer();
    expect(pixels[3]).toBe(0);
    expect(pixels[(180 * 640 + 210) * 4 + 3]).toBe(255);
  }
});
test("image-to-svg keeps successful results in a mixed batch", async ({
  page,
}) => {
  const file = await sample();
  await page
    .locator("input[type=file]")
    .first()
    .setInputFiles([
      file,
      { ...file, name: "bad.png", buffer: Buffer.from("invalid") },
      file,
    ]);
  await page.getByLabel("Preset").selectOption("photo");
  await expect(page.getByText("2 of 3 ready")).toBeVisible();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download ZIP" }).click();
  const zip = await JSZip.loadAsync(
    await readFile(await (await download).path()),
  );
  expect(Object.keys(zip.files)).toEqual(["sample.svg", "sample (2).svg"]);
  await page.getByRole("button", { name: "Clear", exact: true }).click();
  await expect(
    page.getByText("Drop images here", { exact: false }),
  ).toBeVisible();
});
