import { test, expect } from "@playwright/test";

test("removes a background locally and reuses the loaded model offline", async ({
  page,
  context,
  baseURL,
}) => {
  test.setTimeout(120000);
  const unexpected: string[] = [];
  context.on("request", (request) => {
    const url = new URL(request.url());
    if (
      url.protocol.startsWith("http") &&
      (url.origin !== baseURL || request.method() !== "GET")
    )
      unexpected.push(request.url());
  });
  await page.goto("/tools/background-remover/");
  await page.waitForSelector("astro-island[ssr]", { state: "detached" });
  const input = page.locator("input[type=file]");
  const link = page.getByRole("link", { name: "Download PNG" });
  await input.setInputFiles("tests/image-redactor/astronaut.png");
  await expect(link).toBeVisible({ timeout: 50000 });
  const pixels = await link.evaluate(async (el) => {
    const file = await (await fetch((el as HTMLAnchorElement).href)).blob();
    const image = await createImageBitmap(file);
    const canvas = new OffscreenCanvas(image.width, image.height);
    const ctx = canvas.getContext("2d")!;
    ctx.drawImage(image, 0, 0);
    return [
      file.type,
      image.width,
      image.height,
      ctx.getImageData(10, 10, 1, 1).data[3],
      ctx.getImageData(220, 100, 1, 1).data[3],
    ];
  });
  expect(pixels).toEqual([
    "image/png",
    512,
    512,
    expect.any(Number),
    expect.any(Number),
  ]);
  expect(pixels[3]).toBeLessThan(20);
  expect(pixels[4]).toBeGreaterThan(235);
  const download = page.waitForEvent("download");
  await link.click();
  expect((await download).suggestedFilename()).toBe("astronaut-cutout.png");
  await page.getByRole("button", { name: "New image" }).click();
  await context.setOffline(true);
  await input.setInputFiles(
    "tests/illustrations/cute-cartoon-puppy-dog-illustration-free-vector.jpg",
  );
  await expect(link).toBeVisible({ timeout: 50000 });
  expect(unexpected).toEqual([]);
});
