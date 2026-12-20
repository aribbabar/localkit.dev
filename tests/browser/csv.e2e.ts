import JSZip from "jszip";
import { utils, write } from "@e965/xlsx";
import { test, expect, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";

async function open(page: Page, tool: string) {
  await page.goto(
    tool === "profiler" ? "/tools/data-profiler/" : "/tools/csv-" + tool + "/",
  );
  await page.waitForFunction(
    () => !document.querySelector("astro-island[ssr]"),
  );
}
async function download(page: Page) {
  const pending = page.waitForEvent("download");
  await page.getByRole("button", { name: /Download/ }).click();
  return readFile(await (await pending).path(), "utf8");
}
test("data filter lists the eleven spreadsheet tools", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Data & Spreadsheets" }).click();
  await expect(page.locator("#tools-grid [data-category]:visible")).toHaveCount(
    11,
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
async function archive(page: Page) {
  const pending = page.waitForEvent("download");
  await page.getByText("Download all as ZIP").click();
  return JSZip.loadAsync(await readFile(await (await pending).path()));
}
test("merger stacks uploads, reorders and joins by key", async ({ page }) => {
  await open(page, "merger");
  await page.locator("input[type=file]").setInputFiles(
    ["id,name\n01,Ava\n02,Leo", "city,id\nParis,02\nRome,03"].map(
      (text, i) => ({
        name: i + ".csv",
        mimeType: "text/csv",
        buffer: Buffer.from(text),
      }),
    ),
  );
  await expect(page.locator("tbody tr")).toHaveCount(4);
  await page.getByLabel("Move 1.csv up").click();
  await expect(page.locator("tbody tr").first()).toContainText("Paris");
  await page.getByText("Join by key").click();
  await page.getByText("Matches only").click();
  expect(await download(page)).toBe("id,city,name\r\n02,Paris,Leo");
});
test("split by team produces a ZIP with complete groups and headers", async ({
  page,
}) => {
  await open(page, "splitter");
  await page.getByText("Try sample data").click();
  await page.getByRole("button", { name: "Column", exact: true }).click();
  await page.getByLabel("Group by").selectOption({ label: "Team" });
  const zip = await archive(page);
  expect(Object.keys(zip.files)).toHaveLength(5);
  const text = await zip.file("part-001-Design.csv")!.async("text");
  expect(text).toContain("001,Ava Chen");
  expect(text).toContain("005,Sofia Ruiz");
  expect(text.split("\r\n")).toHaveLength(3);
});
test("Excel opens a real workbook and exports the selected worksheet plus visible ZIP", async ({
  page,
}) => {
  const book = utils.book_new();
  for (const name of ["Team", "Sales", "Hidden"])
    utils.book_append_sheet(
      book,
      utils.aoa_to_sheet([
        ["id", "team"],
        ["001", name],
      ]),
      name,
    );
  utils.book_set_sheet_visibility(book, 2, 1);
  await page.goto("/tools/excel-to-csv/");
  await page.waitForFunction(
    () => !document.querySelector("astro-island[ssr]"),
  );
  await page.getByLabel("Workbook file").setInputFiles({
    name: "teams.xlsx",
    mimeType:
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    buffer: write(book, { type: "buffer", bookType: "xlsx" }),
  });
  await page.getByRole("button", { name: /Sales/ }).click();
  const pending = page.waitForEvent("download");
  await page.getByText("Download CSV", { exact: true }).click();
  expect(await readFile(await (await pending).path(), "utf8")).toBe(
    "id,team\r\n001,Sales",
  );
  expect(Object.keys((await archive(page)).files)).toEqual([
    "01-Team.csv",
    "02-Sales.csv",
  ]);
  await page.getByLabel("Include hidden sheets").check();
  expect(Object.keys((await archive(page)).files)).toHaveLength(3);
});
test("validator preserves malformed fields, filters results and exports full report", async ({
  page,
}) => {
  await open(page, "validator");
  await page.getByText("Paste data").click();
  await page
    .getByRole("main")
    .getByRole("textbox")
    .fill("id,city\n1,Seoul\n1,Seoul\n3");
  await page.getByText("Validate CSV").click();
  await page.getByLabel("Unique key").selectOption({ label: "id" });
  await page.getByRole("button", { name: "Errors", exact: true }).click();
  await expect(page.locator("tbody tr")).toHaveCount(2);
  const text = await download(page);
  expect(text).toContain("Expected 2 fields, found 1");
  expect(text).toContain("Duplicate of record 2");
});
test("anonymizer exports transformed values even when viewing originals", async ({
  page,
}) => {
  await open(page, "anonymizer");
  await page.getByText("Try sample data").click();
  await expect(page.getByText("Ava Chen")).toHaveCount(0);
  await page
    .getByRole("combobox", { name: "City", exact: true })
    .selectOption("Remove");
  await page
    .getByRole("combobox", { name: "Name", exact: true })
    .selectOption("Redact");
  await page.getByRole("button", { name: "Original" }).click();
  await expect(page.getByText("Ava Chen")).toBeVisible();
  const text = await download(page);
  expect(text).toContain("C1-001,[redacted],Design,Pro,12");
  expect(text).not.toMatch(/Ava|Toronto|City/);
});
test("SQL export follows dialect and table options", async ({ page }) => {
  await open(page, "to-sql");
  await page.getByText("Try sample data").click();
  await page.getByRole("button", { name: "MySQL" }).click();
  await page.getByLabel("Table name").fill("teams");
  await page.getByLabel("Include CREATE TABLE").uncheck();
  const text = await download(page);
  expect(text.startsWith("INSERT INTO `teams`")).toBeTruthy();
  expect(text).toContain("'001', 'Ava Chen'");
});
test("profiler shows frequencies and exports column summaries", async ({
  page,
}) => {
  await open(page, "profiler");
  await page.getByText("Try sample data").click();
  await page.getByLabel("Explore column").selectOption({ label: "Plan" });
  await expect(
    page.locator("aside").getByText("Pro", { exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: /^Numeric \(/ }).click();
  await expect(
    page.getByRole("group", { name: "Value distribution" }).getByRole("button"),
  ).toHaveCount(10);
  await page.getByLabel("Search columns").fill("seats");
  await expect(page.getByLabel("Explore column")).toHaveValue("4");
  await page.getByLabel("Search columns").fill("not-a-field");
  await page.getByText("Clear filters").click();
  await page.getByRole("button", { name: /^Repeated IDs/ }).click();
  await expect(page.getByText("24 repeated", { exact: true })).toBeVisible();
  const report = await download(page);
  expect(report).toContain("City,Text,");
  expect(report).toContain("P25,P75,P95");
});
test("open in editor receives only masked output, without persisting it", async ({
  page,
}) => {
  await open(page, "anonymizer");
  await page.getByText("Try sample data").click();
  await page.getByRole("button", { name: "Original" }).click();
  await page.getByLabel("Destination tool").selectOption("csv-viewer");
  const opened = page.waitForEvent("popup");
  await page.getByRole("button", { name: "Open in new tab" }).click();
  const tab = await opened;
  await expect(tab.getByLabel("Row 1, Name", { exact: true })).toHaveValue(
    "C2-001",
  );
  await expect(tab).toHaveURL(/\/tools\/csv-viewer\/$/);
  await expect(page.getByText("Ava Chen")).toBeVisible();
  await tab.reload();
  await expect(tab.getByText("Try sample data")).toBeVisible();
});
test("large profile transfers the original file to the editor", async ({
  page,
}) => {
  await open(page, "profiler");
  const rows = Array.from({ length: 50000 }, (_, i) => i + ",Sample " + i);
  await page.locator("input[type=file]").setInputFiles({
    name: "large.csv",
    mimeType: "text/csv",
    buffer: Buffer.from("id,name\n" + rows.join("\n")),
  });
  await page.getByText("Profile data", { exact: true }).click();
  await expect(page.getByText("50,000 × 2", { exact: true })).toBeVisible();
  await page.getByLabel("Destination tool").selectOption("csv-viewer");
  const opened = page.waitForEvent("popup");
  await page.getByRole("button", { name: "Open in new tab" }).click();
  const tab = await opened;
  await expect(tab.getByLabel("Row 1, name", { exact: true })).toHaveValue(
    "Sample 0",
  );
  await expect(tab.getByText("50,000 total rows")).toBeVisible();
});
test("mobile profiling keeps the selected column in view and supports keyboard inspection", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await open(page, "profiler");
  await page.getByText("Try sample data").click();
  await page.getByRole("button", { name: /^Seats Number/ }).click();
  const panel = page.getByRole("complementary", { name: "Column inspector" });
  await expect(panel).toBeInViewport();
  const bin = panel
    .getByRole("group", { name: "Value distribution" })
    .getByRole("button")
    .first();
  await bin.focus();
  await expect(
    panel.getByText((await bin.getAttribute("aria-label")) as string, {
      exact: true,
    }),
  ).toBeVisible();
  await panel.getByText("Back to columns").click();
  await expect(
    page.getByRole("button", { name: /^Seats Number/ }),
  ).toBeFocused();
});
