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

test("pricing dialogs keep keyboard focus and restore it on dismissal", async ({
  page,
}) => {
  await page.goto("/tools/llm-cost-calculator/");
  await page
    .locator("astro-island:not([ssr])")
    .first()
    .waitFor({ state: "attached" });
  await page.getByRole("combobox").focus();
  await page.getByRole("combobox").press("Enter");
  await expect(page.getByRole("button", { name: "Edit model" })).toBeEnabled();
  for (const name of ["Add model", "Edit model"]) {
    const opener = page.getByRole("button", { name, exact: true }).first();
    await opener.click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.locator("input").first()).toBeFocused();
    for (const key of ["Tab", "Shift+Tab"]) {
      for (let i = 0; i < 10; i++) {
        await page.keyboard.press(key);
        await expect(
          page.locator("body :focus:not(dialog,dialog *)"),
        ).toHaveCount(0);
      }
    }
    if (name === "Add model") await page.keyboard.press("Escape");
    else await page.mouse.click(5, 5);
    await expect(dialog).toBeHidden();
    await expect(opener).toBeFocused();
  }
});

test("IME confirmation keeps the model list open", async ({ page }) => {
  await page.goto("/tools/llm-cost-calculator/");
  const input = page
    .locator('astro-island:not([ssr]) input[role="combobox"]')
    .first();
  await input.focus();
  await expect(input).toHaveAttribute("aria-expanded", "true");
  for (const init of [{ isComposing: true }, { keyCode: 229 }]) {
    await input.dispatchEvent("keydown", { key: "Enter", ...init });
    await expect(input).toHaveAttribute("aria-expanded", "true");
  }
  await input.press("Enter");
  await expect(input).toHaveAttribute("aria-expanded", "false");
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

test("catalog keeps the active category while searching", async ({ page }) => {
  await page.goto("/");
  const images = page.getByRole("button", { name: "Image", exact: true });
  const all = page.getByRole("button", { name: "All Tools" });
  const video = page.locator('#tools-grid [data-category="video"]').first();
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
