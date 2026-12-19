import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
test.beforeEach(async ({ page }) => {
  await page.goto("/tools/html-to-markdown/");
  await page.locator("astro-island:not([ssr]) textarea").waitFor();
});
test("html-to-markdown updates live without loading external resources", async ({
  page,
  context,
}) => {
  const resources: string[] = [];
  await context.route("https://assets.invalid/**", (route) => {
    resources.push(route.request().url());
    return route.abort();
  });
  const input = page.getByRole("textbox", { name: "HTML" });
  const output = page.locator("[data-markdown-output]");
  await input.fill(
    '<h1>Test</h1><img alt="Map" src="https://assets.invalid/map.jpg"><link rel="stylesheet" href="https://assets.invalid/style.css"><style>@import "https://assets.invalid/import.css";</style><iframe src="https://assets.invalid/frame"></iframe><script src="https://assets.invalid/run"></script><ul><li>One</li></ul>',
  );
  await expect(output).toContainText("![Map](https://assets.invalid/map.jpg)");
  await page.getByLabel("Include images").uncheck();
  await page.getByLabel("Bullet style").selectOption("*");
  await page.getByLabel("Headings").selectOption("setext");
  await expect(output).toHaveText("Test\n====\n\n* One");
  await input.fill("<h1>Updated</h1>");
  await expect(output).toHaveText("Updated\n=======");
  await page.reload();
  await expect(page.getByLabel("Include images")).not.toBeChecked();
  await expect(page.getByLabel("Headings")).toHaveValue("setext");
  await expect(page.getByLabel("Bullet style")).toHaveValue("*");
  await expect(input).toHaveValue("");
  expect(resources).toEqual([]);
});
test("html-to-markdown handles local files, copying, downloads and mobile views", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  const output = page.locator("[data-markdown-output]");
  await button("Load example").click();
  await expect(output).toContainText("- [x] Book the hotel");
  await button("Clear").click();
  await expect(button("Copy Markdown")).toBeDisabled();
  const file = await page.evaluateHandle(() => {
    const transfer = new DataTransfer();
    transfer.items.add(new File(["<p>First</p>"], "one.htm"));
    return transfer;
  });
  await page.locator("textarea").dispatchEvent("drop", { dataTransfer: file });
  await expect(output).toHaveText("First");
  await page.locator("input[type=file]").setInputFiles({
    name: "site.notes.html",
    mimeType: "text/html",
    buffer: Buffer.from("<h2>Notes</h2>"),
  });
  await expect(output).toHaveText("## Notes");
  await page.locator("input[type=file]").setInputFiles({
    name: "second.html",
    mimeType: "text/html",
    buffer: Buffer.from("<h2>Notes</h2>"),
  });
  await expect(page.getByText("second.html", { exact: true })).toBeVisible();
  await expect(output).toHaveText("## Notes");
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(button("Split")).toBeHidden();
  await button("Markdown").click();
  await expect(output).toBeVisible();
  await button("Copy Markdown").click();
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toBe("## Notes");
  const pending = page.waitForEvent("download");
  await button("Download Markdown").click();
  const download = await pending;
  expect(download.suggestedFilename()).toBe("second.md");
  expect(readFileSync(await download.path(), "utf8")).toBe("## Notes");
  await button("Clear").click();
  await expect(page.locator("textarea")).toBeVisible();
});
