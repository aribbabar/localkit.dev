import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
test("paragraph-generator edits, exports and restores settings", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/tools/paragraph-generator/");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  const output = page.getByRole("textbox", { name: "Generated text" });
  await expect(output).toHaveValue(/^Lorem ipsum dolor sit amet /);
  await expect(page.getByLabel("Tone")).toHaveCount(0);
  const count = page.getByRole("spinbutton", { name: "Paragraphs" });
  await count.fill("12");
  await expect(button("Increase paragraphs")).toBeDisabled();
  await button("Decrease paragraphs").click();
  await expect(count).toHaveValue("11");
  await count.fill("2");
  await page.getByLabel("Sentences each", { exact: true }).fill("3");
  await page.getByLabel("Spacing").selectOption("line-break");
  await page.getByLabel("Headings").check();
  await expect(output).toHaveValue(/^Section 1\n[^\n]+\nSection 2\n[^\n]+$/);
  const before = await output.inputValue();
  await button("Regenerate").click();
  await expect(output).not.toHaveValue(before);
  await output.fill("Revised sample");
  await expect(page.getByText("2 words · 14 characters")).toBeVisible();
  await button("Copy").click();
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toBe("Revised sample");
  const pending = page.waitForEvent("download");
  await button("Download text").click();
  const file = await pending;
  expect(file.suggestedFilename()).toBe("paragraphs.txt");
  expect(readFileSync(await file.path(), "utf8")).toBe("Revised sample");
  await button("Real paragraphs").click();
  await page.getByLabel("Tone").selectOption("technical");
  await expect(output).not.toHaveValue("");
  await page.reload();
  await expect(page.getByLabel("Tone")).toHaveValue("technical");
  await expect(count).toHaveValue("2");
  await expect(page.getByLabel("Headings")).toBeChecked();
  await expect(output).not.toHaveValue("");
  await button("Reset").click();
  await expect(count).toHaveValue("4");
  await expect(output).toHaveValue(/^Lorem ipsum dolor sit amet /);
});
