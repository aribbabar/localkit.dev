import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { applyPatch } from "diff";

test.beforeEach(async ({ page }) => {
  await page.goto("/tools/text-diff/");
  await page.waitForSelector("astro-island:not([ssr])");
});
test("loads local text, aligns lines and exports a reversible comparison", async ({
  page,
}) => {
  for (const label of ["Original", "Modified"])
    await page
      .getByLabel("Load " + label, { exact: true })
      .setInputFiles(
        "src/components/text-diff/" + label.toLowerCase() + ".txt",
      );
  await expect(page.getByText("4 changes")).toBeVisible();
  await expect(page.locator('[data-kind="spacer"]')).toHaveCount(2);

  await expect(page.locator("mark").filter({ hasText: "north" })).toHaveCount(
    1,
  );
  await page.getByRole("button", { name: "Next change" }).click();
  await expect(page.locator('[data-selected="true"]')).toContainText("north");
  await page.getByText("Unified", { exact: true }).click();
  await expect(page.locator('[data-kind="spacer"]')).toHaveCount(0);
  await page.getByText("Swap", { exact: true }).click();
  await expect(
    page.locator('[data-kind="added"]').filter({ hasText: "north" }),
  ).toHaveCount(1);
  const event = page.waitForEvent("download");
  await page.getByText("Export patch").click();
  const patch = await readFile(await (await event).path(), "utf8");
  expect(
    applyPatch(
      await page.getByRole("textbox", { name: "Original" }).inputValue(),
      patch,
    ),
  ).toBe(await page.getByRole("textbox", { name: "Modified" }).inputValue());
  await page.getByText("Clear", { exact: true }).click();
  await expect(page.locator("[data-scroll]")).toHaveCount(0);
});

test("updates filters, folding, scrolling and character highlights", async ({
  page,
}) => {
  await page.getByRole("textbox", { name: "Original" }).fill("Hi\nsame\ncat");
  await page.getByRole("textbox", { name: "Modified" }).fill("HI\nsame\ncut");
  await expect(page.getByText("2 changes")).toBeVisible();
  await page.getByText("Settings", { exact: true }).click();
  await page.getByText("Ignore case", { exact: true }).click();
  await page.getByLabel("Synchronize scrolling").uncheck();
  await expect(page.locator("[data-scroll]")).toHaveCount(2);
  await page.keyboard.press("Escape");
  await page.getByLabel("Highlight detail").selectOption("Characters");
  await page.getByLabel("Unchanged lines").selectOption("Differences only");
  await expect(page.locator("mark")).toHaveText(["a", "u"]);
  await page.getByText("Show 2 unchanged lines").first().click();
  await expect(page.locator("code").filter({ hasText: "same" })).toHaveCount(2);
  await page.getByText("Hide inputs").click();
  await expect(page.getByRole("textbox")).toHaveCount(0);
});
