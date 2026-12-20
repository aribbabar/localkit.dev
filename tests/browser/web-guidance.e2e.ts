import { expect, test } from "@playwright/test";

test("Markdown requires fresh image consent after edits", async ({ page }) => {
  const requests: string[] = [];
  await page.route("https://image.invalid/**", (route) => {
    requests.push(route.request().url());
    return route.fulfill({ status: 204 });
  });
  await page.goto("/tools/markdown-preview/");
  const editor = page.locator("astro-island:not([ssr]) textarea");
  const source =
    '![Photo](https://image.invalid/photo.png)\n\n<img srcset="https://image.invalid/other.png" alt="Other">';
  await editor.fill(source);
  const consent = page.getByLabel(/Load HTTPS images/);
  await expect(consent).toBeVisible();
  await expect(page.locator("[data-markdown-preview]")).toContainText(
    "[Image: Photo]",
  );
  expect(requests).toEqual([]);
  await consent.check();
  await expect
    .poll(() => requests)
    .toEqual(["https://image.invalid/photo.png"]);
  await editor.fill(source.replace("photo.png", "second.png"));
  await expect(consent).not.toBeChecked();
  await expect(page.locator("[data-markdown-preview] img")).toHaveCount(0);
  expect(requests).toHaveLength(1);
});

test("color scheme follows the OS until overridden", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/");
  const meta = page.locator('meta[name="color-scheme"]');
  await expect(meta).toHaveAttribute("content", "light");
  await page.emulateMedia({ colorScheme: "dark" });
  await expect(meta).toHaveAttribute("content", "dark");
  await page.locator("#theme-toggle").click();
  await page.reload();
  await expect(meta).toHaveAttribute("content", "light");
  await expect(page.locator("html")).toHaveCSS("color-scheme", "light");
});

test("changing QR content replaces the existing preview", async ({ page }) => {
  await page.goto("/tools/qr-code-generator/");
  const preview = page.locator('[aria-label="QR preview"] [aria-live] > *');
  await expect(preview).toHaveCount(1);
  const first = await preview.elementHandle();
  await page.locator("textarea").first().fill("LocalKit test");
  await first.waitForElementState("hidden");
  await expect(preview).toHaveCount(1);
});

test("QR styles and downloads keep the same content across views", async ({
  page,
}) => {
  await page.goto("/tools/qr-code-generator/");
  const download = page.getByRole("button", { name: "Download", exact: true });
  await expect(download).toBeEnabled();
  const content = page.getByLabel("Link or text", { exact: true });
  await content.fill("");
  await expect(download).toBeDisabled();
  await content.fill("LocalKit test");
  await page.getByRole("button", { name: "Customize" }).click();
  const dots = page
    .getByRole("group", { name: "Dots" })
    .getByRole("button", { name: "Dots", exact: true });
  await dots.click();
  await page.locator("input[type=file]").setInputFiles("public/favicon.svg");
  const logo = page.locator('[aria-label="QR preview"] svg image');
  await expect(logo).toHaveCount(1);
  await page.getByRole("button", { name: "Quick", exact: true }).click();
  await expect(content).toHaveValue("LocalKit test");
  await expect(logo).toHaveCount(1);
  for (const extension of ["png", "svg", "webp", "jpeg"]) {
    await page.getByLabel("File type").selectOption(extension);
    await expect(download).toBeEnabled();
    const pending = page.waitForEvent("download");
    await download.click();
    const file = await pending;
    expect(file.suggestedFilename()).toBe("localkit-qr-code." + extension);
    expect(await file.failure()).toBeNull();
  }
  await page.reload();
  await expect(download).toBeEnabled();
  await expect(content).not.toHaveValue("LocalKit test");
  await expect(logo).toHaveCount(0);
  await expect(page.getByLabel("File type")).toHaveValue("jpeg");
  await page.getByRole("button", { name: "Customize" }).click();
  await expect(dots).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Reset", exact: true }).click();
  await expect(page.getByLabel("File type")).toHaveValue("png");
});

test("QR logo URLs load only on apply and recover from invalid images", async ({
  page,
}) => {
  let requests = 0;
  await page.route("https://image.invalid/**", (route) => {
    requests++;
    return route.fulfill({
      path: "public/favicon.svg",
      contentType: "image/svg+xml",
      headers: { "Access-Control-Allow-Origin": "*" },
    });
  });
  await page.goto("/tools/qr-code-generator/");
  const download = page.getByRole("button", { name: "Download", exact: true });
  await expect(download).toBeEnabled();
  await page.getByRole("button", { name: "Customize" }).click();
  await page
    .getByLabel("Logo URL", { exact: true })
    .fill("https://image.invalid/icon.svg");
  expect(requests).toBe(0);
  await page.getByRole("button", { name: "Apply logo URL" }).click();
  await expect(page.locator('[aria-label="QR preview"] svg image')).toHaveCount(
    1,
  );
  await page.getByLabel("Logo size", { exact: true }).press("ArrowRight");
  await expect(download).toBeEnabled();
  expect(requests).toBe(1);
  await page.locator("input[type=file]").setInputFiles({
    name: "broken.png",
    mimeType: "image/png",
    buffer: Buffer.from("invalid"),
  });
  await expect(page.getByText(/Could not load the logo/)).toBeVisible();
  await expect(download).toBeDisabled();
  await page.getByRole("button", { name: "Remove", exact: true }).click();
  await expect(download).toBeEnabled();
});

test("catalog keeps the active category while searching", async ({ page }) => {
  await page.goto("/");
  const images = page.getByRole("button", { name: "Image", exact: true });
  const all = page.getByRole("button", { name: "All Tools", exact: true });
  const video = page.locator(
    '#tools-grid [data-tool="video-converter"] a[href="/tools/video-converter/"]',
  );
  await expect(all).toHaveAttribute("aria-pressed", "true");
  await images.click();
  await expect(images).toHaveAttribute("aria-pressed", "true");
  await expect(all).toHaveAttribute("aria-pressed", "false");
  await expect(video).toBeHidden();
  await page.locator("#search-input").fill("converter");
  await expect(
    page.locator('#tools-grid a[href="/tools/image-converter/"]'),
  ).toBeVisible();
  await expect(video).toBeHidden();
  await all.click();
  await expect(video).toBeVisible();
});
