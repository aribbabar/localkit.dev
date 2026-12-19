import { test, expect, type Page } from "@playwright/test";
import { stat } from "node:fs/promises";
async function open(page: Page, kind: string, file: string) {
  await page.goto("/tools/" + kind + "-compressor/");
  await page
    .locator("astro-island[ssr]")
    .first()
    .waitFor({ state: "detached" });
  await page.getByLabel("Choose " + kind + "s to compress").setInputFiles(file);
}
async function download(page: Page, limit: number) {
  const button = page.getByRole("button", { name: /^Download/ }).first();
  await expect(button).toBeVisible({ timeout: 45000 });
  const pending = page.waitForEvent("download");
  await button.click();
  const file = await pending;
  const bytes = (await stat(await file.path())).size;
  expect(bytes).toBeGreaterThan(100);
  expect(bytes).toBeLessThanOrEqual(limit);
  return file.suggestedFilename();
}
test("image limit, WebP and comparison", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 840 });
  await open(page, "image", "tests/images/JPG.jpg");
  await page.getByText("By file size").click();
  await page.getByLabel("Convert to WebP").check();
  await expect(page.getByLabel("Remove metadata")).toBeVisible();
  await expect(page.getByPlaceholder("Original dimensions")).toHaveCount(0);
  await page.getByLabel("Allow smaller dimensions").check();
  await page.getByRole("button", { name: "Compress 1 image" }).click();
  expect(await download(page, 200000)).toMatch(/\.webp$/);
  await page.getByRole("button", { name: "Compare" }).click();
  await expect(page.getByLabel("Zoom")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    375,
  );
});
test("batch compression creates a ZIP", async ({ page }) => {
  await open(page, "image", "tests/images/JPG.jpg");
  await page.getByLabel("Add files").setInputFiles("tests/images/PNG.png");
  await page.getByText("Maximum compression").click();
  await page.getByLabel("Convert to WebP").check();
  await page.getByRole("button", { name: "Compress 2 images" }).click();
  await expect(
    page.getByRole("button", { name: "Download ZIP (2)" }),
  ).toBeVisible();
  expect(await download(page, 4700000)).toMatch(/\.zip$/);
});
async function localFFmpeg(page: Page) {
  await page.route("https://cdn.jsdelivr.net/npm/@ffmpeg/**", async (route) => {
    const url = route.request().url();
    const pkg = url.includes("core-mt") ? "core-mt" : "core";
    await route.fulfill({
      path: "node_modules/@ffmpeg/" + pkg + "/dist/esm/" + url.split("/").pop(),
      headers: { "Access-Control-Allow-Origin": "*" },
    });
  });
}
test("video size limit and cancellation", async ({ page }) => {
  await localFFmpeg(page);
  await open(page, "video", "tests/videos/MP4.mp4");
  await page.getByText("By file size").click();
  await page.getByLabel("Maximum per file").fill("1");
  await page.getByLabel("Resolution limit").selectOption("360");
  await expect(
    page.getByRole("combobox", { name: "Frame rate" }),
  ).toBeVisible();
  await expect(page.getByRole("combobox", { name: "Audio" })).toBeVisible();
  const start = page.getByRole("button", { name: "Compress 1 video" });
  await start.click();
  await page.getByRole("button", { name: "Cancel" }).click();
  await start.click();
  expect(await download(page, 1000000)).toMatch(/\.mp4$/);
});
test("quality mode exports WebM", async ({ page }) => {
  await localFFmpeg(page);
  await open(page, "video", "tests/videos/AVI.avi");
  await page.getByRole("combobox", { name: "Output" }).selectOption("webm");
  await page.getByLabel("Resolution limit").selectOption("360");
  await page.getByRole("button", { name: "Compress 1 video" }).click();
  expect(await download(page, 5000000)).toMatch(/-vp[89]\.webm$/);
});
