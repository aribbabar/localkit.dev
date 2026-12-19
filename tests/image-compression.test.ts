import { expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import sharp from "sharp";
import { compressImage } from "../src/lib/image-compression";
import { getImageInfo } from "../src/lib/imagemagick";
vi.stubGlobal(
  "fetch",
  async (url: string) => new Response(readFileSync(url.replace(/^\//, ""))),
);
const options = {
  quality: 75,
  webp: false,
  lossless: false,
  palette: false,
  strip: true,
  shrink: false,
};
async function fixture(name: string) {
  const bytes = await sharp("tests/images/" + name)
    .resize(400, 400, { fit: "inside" })
    .toBuffer();
  return new File([bytes], name);
}

it("preserves alpha and colors when exporting lossless WebP", async () => {
  const pixels = Buffer.from([12, 74, 158, 128, 232, 178, 52, 255]);
  const input = await sharp(pixels, {
    raw: { width: 2, height: 1, channels: 4 },
  })
    .png()
    .toBuffer();
  const { blob } = await compressImage(new File([input], "alpha.png"), {
    ...options,
    webp: true,
    lossless: true,
  });
  const decoded = await sharp(Buffer.from(await blob.arrayBuffer()))
    .raw()
    .toBuffer();
  expect(decoded).toEqual(pixels);
});

it("fits a JPEG under a hard limit", async () => {
  const { blob } = await compressImage(
    await fixture("JPG.jpg"),
    options,
    15000,
  );
  expect(blob.size).toBeGreaterThan(100);
  expect(blob.size).toBeLessThanOrEqual(15000);
  expect(blob.type).toBe("image/jpeg");
});
it.each([{ webp: true, lossless: true }, { palette: true }, {}])(
  "preserves PNG dimensions by default %o",
  async (change) => {
    const { blob, name } = await compressImage(await fixture("PNG.png"), {
      ...options,
      ...change,
    });
    const info = await getImageInfo(new File([blob], name));
    expect(Math.max(info.width, info.height)).toBe(400);
    expect(blob.type).toBe(change.webp ? "image/webp" : "image/png");
  },
);
it("only reduces dimensions with permission", async () => {
  const file = await fixture("PNG.png");
  await expect(compressImage(file, options, 5000)).rejects.toThrow("limit");
  expect(
    (await compressImage(file, { ...options, shrink: true }, 5000)).blob.size,
  ).toBeLessThanOrEqual(5000);
});
