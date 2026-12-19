import { test, expect, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import sharp from "sharp";
import JSZip from "jszip";
import { listMetadata } from "metadata-remover";

const tags = {
  IFD0: { Artist: "Avery Sample", Model: "Studio X" },
  IFD2: { BodySerialNumber: "TEST-491" },
  IFD3: {
    GPSLatitudeRef: "N",
    GPSLatitude: "40/1 1/1 0/1",
    GPSLongitudeRef: "W",
    GPSLongitude: "74/1 0/1 0/1",
  },
};
function fixture() {
  return sharp({
    create: { width: 48, height: 32, channels: 3, background: "#527689" },
  });
}
async function download(page: Page, name: string) {
  const pending = page.waitForEvent("download");
  await page.getByRole("button", { name, exact: true }).click();
  return readFileSync(await (await pending).path());
}
test.beforeEach(async ({ page }) => {
  await page.goto("/tools/image-metadata/");
  await page.locator("astro-island:not([ssr])").first().waitFor();
});
for (const format of ["jpeg", "png", "webp"] as const) {
  test("image-metadata inspects and cleans " + format, async ({ page }) => {
    const buffer = await fixture()[format]().withExif(tags).toBuffer();
    await page
      .locator("input[type=file]")
      .setInputFiles({
        name: "sample." + format,
        mimeType: "image/" + format,
        buffer,
      });
    await expect(page.getByText("40.016667, -74.000000")).toBeVisible();
    await expect(page.locator("dd").getByText("TEST-491")).toBeVisible();
    await page.getByRole("button", { name: "Location", exact: true }).click();
    await page.getByRole("searchbox").fill("GPSLatitude");
    await expect(
      page.getByRole("rowheader", { name: "GPS latitude", exact: true }),
    ).toBeVisible();
    await expect(page.getByRole("rowheader", { name: "Artist" })).toHaveCount(
      0,
    );
    const json = JSON.parse(
      (await download(page, "Export original JSON")).toString(),
    );
    expect(json.Artist).toBe("Avery Sample");
    expect(json.latitude).toBeCloseTo(40.01666667, 7);
    const cleaned = await download(page, "Remove metadata");
    expect(listMetadata(cleaned)).toEqual([]);
    expect((await sharp(cleaned).metadata()).format).toBe(format);
    expect(await sharp(cleaned).raw().toBuffer()).toEqual(
      await sharp(buffer).raw().toBuffer(),
    );
  });
}
test("image-metadata distinguishes empty and broken files and exports the rest", async ({
  page,
}) => {
  const image = { name: "sample.jpg", mimeType: "image/jpeg" };
  await page.locator("input[type=file]").setInputFiles([
    { ...image, buffer: await fixture().jpeg().toBuffer() },
    {
      ...image,
      buffer: await fixture()
        .jpeg()
        .withExif(tags)
        .withMetadata({ orientation: 6 })
        .toBuffer(),
    },
    { ...image, name: "broken.jpg", buffer: Buffer.from("broken") },
  ]);
  await expect(page.getByText("No readable metadata found.")).toBeVisible();
  await expect(page.getByText("Cannot open this image.")).toBeVisible();
  const zip = await JSZip.loadAsync(
    await download(page, "Clean all & download ZIP"),
  );
  expect(Object.keys(zip.files)).toEqual([
    "sample_clean.jpg",
    "sample_clean (2).jpg",
  ]);
  const rotated = await zip.file("sample_clean (2).jpg")!.async("nodebuffer");
  expect(await sharp(rotated).metadata()).toMatchObject({
    width: 32,
    height: 48,
  });
  expect((await sharp(rotated).metadata()).exif).toBeUndefined();
  await expect(page.getByText(/ZIP contains 2 of 3/)).toBeVisible();
});
