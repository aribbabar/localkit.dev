import { test, expect, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";

test.beforeEach(async ({ page }) => {
  await page.goto("/tools/markdown-preview/");
  await page.locator("astro-island:not([ssr]) textarea").waitFor();
});
function button(page: Page, name: string) {
  return page.getByRole("button", { name, exact: true });
}
async function download(page: Page, format: string, name: string) {
  const pending = page.waitForEvent("download");
  await button(page, "Download " + format).click();
  const file = await pending;
  expect(file.suggestedFilename()).toBe(name);
  return readFileSync(await file.path(), "utf8");
}
test("markdown-preview starts blank and switches views on mobile", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const editor = page.locator("textarea");
  await expect(editor).toHaveValue("");
  await expect(button(page, "Download Markdown")).toBeDisabled();
  await expect(button(page, "Split")).toBeHidden();
  await expect(button(page, "Editor")).toHaveAttribute("aria-pressed", "true");
  await button(page, "Load example").click();
  await button(page, "Preview").click();
  await expect(editor).toBeHidden();
  await expect(page.locator("[data-markdown-preview] table")).toBeVisible();
  await button(page, "Clear").click();
  await expect(editor).toBeVisible();
  await expect(editor).toHaveValue("");
});
test("markdown-preview imports and exports source and sanitized HTML", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  const input = page.locator("input[type=file]");
  const text = "# Hello\n\n<script>bad()</script>\n\n**World**";
  for (const extension of ["md", "markdown", "txt"]) {
    const name = "travel.notes." + extension;
    await input.setInputFiles({
      name,
      mimeType: "text/plain",
      buffer: Buffer.from(text),
    });
    await expect(page.getByText(name, { exact: true })).toBeVisible();
    await expect(page.locator("[data-markdown-preview] strong")).toHaveText(
      "World",
    );
    expect(
      await download(
        page,
        "Markdown",
        extension === "txt" ? "travel.notes.md" : name,
      ),
    ).toEqual(text);
    const output = await download(page, "HTML", "travel.notes.html");
    expect(output).toContain("<h1>Hello</h1>");
    expect(output).not.toContain("bad()");
  }
  await button(page, "Copy Markdown").click();
  await expect
    .poll(() =>
      page.evaluate(async () =>
        (await navigator.clipboard.readText()).replace(/\r\n/g, "\n"),
      ),
    )
    .toBe(text);
  await button(page, "Copy HTML").click();
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toContain("<strong>World</strong>");
  await input.setInputFiles({
    name: "bad.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from("bad"),
  });
  await expect(page.getByRole("alert")).toContainText("Choose one");
  await expect(page.locator("textarea")).toHaveValue(text);
});
test("markdown-preview accepts dropped files and syncs both scroll directions", async ({
  page,
}) => {
  const editor = page.locator("textarea");
  const preview = page.locator("[data-markdown-preview]");
  const dataTransfer = await page.evaluateHandle(() => {
    const transfer = new DataTransfer();
    transfer.items.add(
      new File(["## Section\n\nParagraph\n\n".repeat(100)], "long.md"),
    );
    return transfer;
  });
  await editor.dispatchEvent("drop", { dataTransfer });
  await expect(preview.locator("h2")).toHaveCount(100);
  await editor.evaluate((el) => (el.scrollTop = el.scrollHeight));
  await expect
    .poll(() =>
      preview.evaluate(
        (el) => el.scrollHeight - el.clientHeight - el.scrollTop,
      ),
    )
    .toBeLessThan(2);
  await preview.evaluate((el) => (el.scrollTop = 0));
  await expect.poll(() => editor.evaluate((el) => el.scrollTop)).toBe(0);
});

test("a large document renders in a worker and edits supersede pending exports", async ({
  page,
}) => {
  const editor = page.locator("textarea");
  const preview = page.locator("[data-markdown-preview]");
  const started = page.waitForEvent("worker");
  await page.locator("input[type=file]").setInputFiles({
    name: "preview.md",
    mimeType: "text/markdown",
    buffer: Buffer.from(
      "## Section\n\nA **short** paragraph with a [link](https://example.org).\n\n".repeat(
        2000,
      ),
    ),
  });
  await started;
  await expect(preview.locator("h2")).toHaveCount(2000);
  await editor.fill("# Intermediate");
  await editor.fill("# Final");
  await expect(preview.locator("h1")).toHaveText("Final");
  const html = await download(page, "HTML", "preview.html");
  expect(html).toContain("<h1>Final</h1>");
  expect(html).not.toContain("Intermediate");
});
