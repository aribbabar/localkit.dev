import { test, expect } from "@playwright/test";
import { storageKey } from "../../src/components/password-generator/preferences";
test("password-generator copies while hidden and restores only settings", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/tools/password-generator/");
  const output = page.locator("[data-password-output]");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  const length = page.getByRole("spinbutton");
  await expect(output).toHaveText(/^.{16}$/);
  await page.getByLabel("Symbols").check();
  await page.getByLabel("Exclude similar characters").check();
  await length.fill("24");
  const first = await output.innerText();
  expect(first).toHaveLength(24);
  expect(first).not.toMatch(/[Il1O0o|]/);
  await button("Hide password").click();
  await expect(output).toHaveText("•".repeat(24));
  await button("Copy").click();
  await expect(button("Copied")).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toEqual(
    first,
  );
  await button("Show password").click();
  await expect(output).toHaveText(first);
  await button("Regenerate").click();
  await expect(output).not.toHaveText(first);
  await button("Hide password").click();
  const saved = await page.evaluate(
    (key) => JSON.parse(localStorage.getItem(key)!),
    storageKey,
  );
  expect(saved).toEqual({
    length: 24,
    uppercase: true,
    lowercase: true,
    numbers: true,
    symbols: true,
    excludeSimilar: true,
    hidden: true,
  });
  await page.reload();
  await expect(output).toHaveText("•".repeat(24));
  await expect(length).toHaveValue("24");
  await expect(page.getByLabel("Symbols")).toBeChecked();
  await button("Show password").click();
  await expect(output).not.toHaveText(first);
});
test("password-generator handles length limits and the last enabled group", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 844 });
  await page.goto("/tools/password-generator/");
  const output = page.locator("[data-password-output]");
  await expect(output).toHaveText(/^.{16}$/);
  const length = page.getByRole("spinbutton");
  await length.fill("1");
  await length.press("Enter");
  await expect(length).toHaveValue("4");
  await page.getByLabel("Symbols").check();
  await expect(output).toHaveText(
    /^(?=.*[A-Z])(?=.*[a-z])(?=.*[0-9])(?=.*[^a-zA-Z0-9]).{4}$/,
  );
  for (const name of ["Uppercase", "Lowercase", "Symbols"])
    await page.getByLabel(name).uncheck();
  await expect(page.getByLabel("Numbers")).toBeDisabled();
  await page.getByRole("slider").press("End");
  await expect(length).toHaveValue("128");
  await expect(output).toHaveText(/^\d{128}$/);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320,
  );
});
