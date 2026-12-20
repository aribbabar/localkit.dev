import { test, expect, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";

async function open(page: Page, tool: string) {
  await page.goto("/tools/csv-" + tool + "/");
  await page.waitForFunction(
    () => !document.querySelector("astro-island[ssr]"),
  );
}
async function download(page: Page) {
  const pending = page.waitForEvent("download");
  await page.getByRole("button", { name: /Download/ }).click();
  return readFile(await (await pending).path(), "utf8");
}
test("data filter lists the four spreadsheets", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Data & Spreadsheets" }).click();
  await expect(page.locator("#tools-grid [data-category]:visible")).toHaveCount(
    4,
  );
});
test("cleaner previews and exports uploaded TSV", async ({ page }) => {
  await open(page, "cleaner");
  await page.locator("input[type=file]").setInputFiles({
    name: "input.tsv",
    mimeType: "text/tab-separated-values",
    buffer: Buffer.from("id\tname\n001\t Sam \n001\tSam\n"),
  });
  await page.getByText("Preview cleanup").click();
  await expect(page.getByLabel("Letter case")).toBeVisible();
  await expect(page.getByLabel("Column action")).toBeVisible();
  await expect(page.getByText("Duplicate removed")).toBeVisible();
  await expect(
    page
      .getByRole("table", { name: "Cleaned preview" })
      .locator("tbody tr:not([data-removed])"),
  ).toHaveCount(1);
  await page.getByRole("button", { name: "Original" }).click();
  await expect(
    page.getByRole("table", { name: "Original preview" }).locator("tbody tr"),
  ).toHaveCount(2);
  await expect(download(page)).resolves.toBe("id,name\r\n001,Sam");
});
test("diff filters modified cells and exports all differences", async ({
  page,
}) => {
  await open(page, "diff");
  await page.getByText("Try sample data").click();
  await expect(page.getByRole("checkbox", { name: "Team" })).toBeVisible();
  await page.getByText("Modified 2").click();
  await expect(page.locator("tbody tr")).toHaveCount(2);
  await expect(page.locator("ins")).toHaveCount(3);
  await page.getByRole("button", { name: "Show changes only" }).click();
  await expect(page.locator("tbody tr")).toHaveCount(4);
  await page.getByPlaceholder("Search both files…").fill("London");
  await expect(page.locator("tbody tr")).toHaveCount(1);
  await expect(page.locator("ins")).toHaveText("Berlin");
  const text = await download(page);
  expect(text).toContain("Removed,004");
  expect(text).not.toContain("Unchanged");
});
test("viewer saves edits and filtered CSV", async ({ page }) => {
  await open(page, "viewer");
  await page.getByText("Try sample data").click();
  const cell = page.getByLabel("Row 1, Name", { exact: true });
  await cell.focus();
  await cell.press("ArrowDown");
  await expect(page.getByLabel("Row 2, Name", { exact: true })).toBeFocused();
  await cell.fill("Sage");
  await cell.press("Enter");
  await page.getByPlaceholder("Search rows…").fill("sage");
  expect((await download(page)).split("\r\n")).toEqual([
    "ID,Name,Team,City,Plan,Seats",
    "001,Sage,Design,Toronto,Pro,12",
  ]);
  await page.getByText("Back to input").click();
  await page.getByText("Open spreadsheet").click();
  await expect(cell).toHaveValue("Sage");
  await page.getByText("+ Column").click();
  await page.getByLabel("Sort by Column 7").click();
  await page.getByText("Undo (1)", { exact: true }).click();
  await expect(cell).toHaveValue("Sage");
});
test("pasted spreadsheet to JSON and JSON to CSV", async ({ page }) => {
  await open(page, "to-json");
  await page.getByText("Paste data").click();
  await page.getByLabel("Spreadsheet data").fill("id\tcity\n002\tAustin");
  await page.getByRole("button", { name: "Convert", exact: true }).click();
  const json = await download(page);
  expect(JSON.parse(json)).toEqual([{ id: "002", city: "Austin" }]);
  await page.getByLabel("Source data").fill("id,city\n003,");
  await page.getByLabel("Omit empty fields").check();
  expect(JSON.parse(await download(page))).toEqual([{ id: "003" }]);
  await page.getByText("Back to input").click();
  await page.getByRole("button", { name: "JSON to CSV" }).click();
  await page.getByText("Paste data").click();
  await page.getByLabel("JSON input data").fill(json);
  await page.getByRole("button", { name: "Convert", exact: true }).click();
  await expect(download(page)).resolves.toBe("id,city\r\n002,Austin");
});
test("cleaner keeps corresponding records aligned across scrolling and pages", async ({
  page,
}) => {
  await open(page, "cleaner");
  await page.getByText("Paste data").click();
  const lines = Array.from({ length: 80 }, (_, i) =>
    i === 4 ? "" : i + ", Name " + i,
  );
  await page
    .getByLabel("Spreadsheet data")
    .fill(["id,name", ...lines].join("\n"));
  await page.getByText("Preview cleanup").click();
  const left = page.getByRole("table", { name: "Original preview" });
  const right = page.getByRole("table", { name: "Cleaned preview" });
  await left.evaluate((t) => {
    t.parentElement!.scrollTop = 300;
  });
  await expect
    .poll(() => right.evaluate((t) => t.parentElement!.scrollTop))
    .toBe(300);
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await expect(right.locator("tbody tr").first()).toContainText("Name 50");
  await expect(right.locator("tbody tr").first().locator("th")).toHaveText(
    "50",
  );
});
