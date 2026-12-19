import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
import * as mupdf from "mupdf";

test("creates a local PDF matching the ordered and rotated previews", async ({
  page,
}) => {
  await page.goto("/tools/images-to-pdf/");
  await page.locator("astro-island:not([ssr])").first().waitFor();
  const urls = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 160;
    canvas.height = 80;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "red";
    ctx.fillRect(0, 0, 80, 80);
    return ["image/png", "image/webp"].map(
      (type) => canvas.toDataURL(type).split(",")[1],
    );
  });
  await page.getByLabel("Choose images").setInputFiles([
    {
      name: "first.png",
      mimeType: "image/png",
      buffer: Buffer.from(urls[0], "base64"),
    },
    { name: "bad.jpg", mimeType: "image/jpeg", buffer: Buffer.from("invalid") },
  ]);
  await expect(page.getByRole("alert")).toContainText("bad.jpg");
  await page.getByLabel("Add images").setInputFiles({
    name: "second.webp",
    mimeType: "image/webp",
    buffer: Buffer.from(urls[1], "base64"),
  });
  const pages = page.locator("main li[draggable]");
  await expect(pages).toHaveCount(2);
  await pages.last().dragTo(pages.first());
  await expect(pages.first()).toContainText("second.webp");
  await page.getByLabel("Rotate page 2 clockwise").click();
  await page.getByLabel("Filename").fill("scans");
  await page.getByRole("button", { name: "Create PDF" }).click();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  const pdf = await download;
  expect(pdf.suggestedFilename()).toBe("scans.pdf");
  const doc = mupdf.Document.openDocument(
    readFileSync(await pdf.path()),
    "application/pdf",
  );
  try {
    expect(doc.countPages()).toBe(2);
    const first = doc.loadPage(0);
    expect(first.getBounds()).toEqual([0, 0, 120, 60]);
    first.destroy();
    const second = doc.loadPage(1);
    expect(second.getBounds()).toEqual([0, 0, 60, 120]);
    const pix = second.toPixmap(
      mupdf.Matrix.identity,
      mupdf.ColorSpace.DeviceRGB,
      false,
    );
    const pixels = pix.getPixels();
    expect([...pixels.slice(0, 3)]).toEqual([255, 0, 0]);
    expect([...pixels.slice(-3)]).toEqual([255, 255, 255]);
    pix.destroy();
    second.destroy();
  } finally {
    doc.destroy();
  }
  await page.getByLabel("Remove page 1").click();
  await expect(page.getByText("Complete", { exact: true })).toHaveCount(0);
});

test("PDF Tools accepts photos and fits the mobile viewport", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 850 });
  await page.goto("/tools/pdf-tools/");
  await page.locator("astro-island:not([ssr])").first().waitFor();
  await page.getByRole("button", { name: "Images to PDF" }).click();
  await page
    .getByLabel("Choose images")
    .setInputFiles(["tests/images/JPG.jpg", "tests/images/PNG.png"]);
  await page.getByLabel("Page size").selectOption("A4");
  await page.getByLabel("Margins").selectOption("Medium");
  await page.getByLabel("Image fit").selectOption("Fill");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    375,
  );
  await page.getByRole("button", { name: "Create PDF" }).click();
  await expect(page.getByText("Complete", { exact: true })).toBeVisible();
});

test("singular image to PDF search opens the converter for a BMP", async ({
  page,
}) => {
  await page.goto("/");
  await page.locator("#search-input").fill("image to pdf");
  await page.locator('a[href="/tools/images-to-pdf/"]').first().click();
  await page.locator("astro-island:not([ssr])").first().waitFor();
  // One red pixel in an uncompressed, 24-bit Windows bitmap.
  const bmp = Buffer.alloc(58);
  bmp.write("BM");
  bmp.writeUInt32LE(bmp.length, 2);
  bmp.writeUInt32LE(54, 10);
  bmp.writeUInt32LE(40, 14);
  bmp.writeInt32LE(1, 18);
  bmp.writeInt32LE(1, 22);
  bmp.writeUInt16LE(1, 26);
  bmp.writeUInt16LE(24, 28);
  bmp[56] = 255;
  await page
    .getByLabel("Choose images")
    .setInputFiles({ name: "sample.bmp", mimeType: "image/bmp", buffer: bmp });
  await page.getByRole("button", { name: "Create PDF" }).click();
  await expect(page.getByText("Complete", { exact: true })).toBeVisible();
});
