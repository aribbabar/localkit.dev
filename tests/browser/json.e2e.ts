import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";
test("explore and compare local JSON files", async ({ page }) => {
  await page.goto("/tools/json-diff-viewer/");
  await page.waitForSelector("astro-island:not([ssr])");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await page
    .getByLabel("Load JSON input", { exact: true })
    .setInputFiles("src/components/json-diff-viewer/original.json");
  await expect(page.getByText("Valid JSON")).toBeVisible();
  await button("Collapse owner").click();
  await expect(button("Copy value /owner/name")).toHaveCount(0);
  await page.getByRole("searchbox").fill("maya");
  await expect(page.getByText("/owner/name")).toBeVisible();
  await button("Minify").click();
  await expect(
    page.getByRole("textbox", { name: "JSON input" }),
  ).not.toHaveValue(/\n/);
  await button("Format").click();
  await button("Diff").click();
  const load = page.getByLabel("Load Modified", { exact: true });
  await load.setInputFiles("tests/json/invalid.txt");
  await expect(page.getByRole("alert")).toContainText("line 3");
  await load.setInputFiles("tests/json/reordered.json");
  await expect(page.getByText("No differences")).toBeVisible();
  await load.setInputFiles("src/components/json-diff-viewer/modified.json");
  await expect(page.getByText("6 changes")).toBeVisible();
  await button("Next change").click();
  await expect(page.locator('[aria-current="true"]')).toContainText("/version");
  await page.getByLabel("Show unchanged").check();
  await expect(page.getByText("/project")).toBeVisible();
  const event = page.waitForEvent("download");
  await button("Export patch").click();
  const download = await event;
  expect(
    JSON.parse(await readFile(await download.path(), "utf8")),
  ).toHaveLength(6);
});

test("inline changes, synchronized scrolling and keyboard navigation", async ({
  page,
}) => {
  await page.goto("/tools/json-diff-viewer/");
  await page.waitForSelector("astro-island:not([ssr])");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await button("Diff").click();
  await button("Load example").click();
  const marks = page.locator("mark[data-change]");
  await expect(marks).toHaveCount(9);
  await expect(page.locator('mark[data-change="remove"]')).toHaveText("null");
  await page.getByText("/owner/team", { exact: true }).click();
  const active = page.locator('mark[data-active="true"]');
  await expect(active).toHaveText(['"Design"', '"Engineering"']);
  await button("Previous change").click();
  await expect(active).toHaveText(['"1.2.0"', '"1.3.0"']);
  const toggle = page.getByLabel("Highlight changes");
  await toggle.uncheck();
  await expect(marks).toHaveCount(0);
  await toggle.check();
  await expect(marks).toHaveCount(9);
  const left = page.getByRole("textbox", { name: "Original", exact: true });
  const right = page.getByRole("textbox", { name: "Modified", exact: true });
  const data = Object.fromEntries(
    Array.from({ length: 90 }, (_, i) => ["key" + i, i]),
  );
  await left.fill(JSON.stringify(data, null, 2));
  await right.fill(
    JSON.stringify({ extra: true, ...data, key55: 100 }, null, 2),
  );
  await page.getByRole("button", { name: /Changed \/key55 / }).press("Enter");
  await expect(active).toHaveText(["55", "100"]);
  const scroll = async () =>
    Promise.all([left, right].map((el) => el.evaluate((e) => e.scrollTop)));
  await expect.poll(async () => (await scroll())[0]).toBeGreaterThan(900);
  await left.evaluate((e) => (e.scrollTop = 240));
  await expect.poll(scroll).toEqual([240, 264]);
  await right.evaluate((e) => (e.scrollTop = 480));
  await expect.poll(scroll).toEqual([456, 480]);
  await right.fill("invalid");
  await expect(marks).toHaveCount(0);
});
