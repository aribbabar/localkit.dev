import { test, expect } from "vitest";
import { utils, write } from "@e965/xlsx";
import { readWorkbook, worksheet } from "../src/lib/excel";
import { merge, split } from "../src/lib/csv-batch";
import { parseRecords, parseSheet, csv } from "../src/lib/csv";
import { checks, validateRecords } from "../src/lib/csv-validation";

const a = { name: "a.csv", ...parseSheet("id,name\n001,Ava\n002,Dan") };
const b = { name: "b.csv", ...parseSheet("city,id\nTokyo,002\nParis,003") };
test("stacks by header with missing cells and provenance", () => {
  expect(merge([a, b], "", "All keys", true)).toEqual({
    headers: ["id", "name", "city", "Source file"],
    rows: [
      ["001", "Ava", "", "a.csv"],
      ["002", "Dan", "", "a.csv"],
      ["002", "", "Tokyo", "b.csv"],
      ["003", "", "Paris", "b.csv"],
    ],
  });
});
test("joins without overwriting repeated headers or ambiguous records", () => {
  expect(merge([a, b], "id", "All keys", false).rows).toEqual([
    ["001", "Ava", ""],
    ["002", "Dan", "Tokyo"],
    ["003", "", "Paris"],
  ]);
  expect(merge([a, b], "id", "First file", false).rows).toHaveLength(2);
  expect(merge([a, b], "id", "Matches only", false).rows).toEqual([
    ["002", "Dan", "Tokyo"],
  ]);
  expect(merge([a, a], "id", "Matches only", false).headers).toEqual([
    "id",
    "name",
    "name (2)",
  ]);
  expect(() =>
    merge([a, { ...b, rows: [...b.rows, b.rows[0]] }], "id", "All keys", false),
  ).toThrow(/unique/);
});
test("split preserves multiline values, quoting and repeated headers within UTF-8 byte limit", async () => {
  const sheet = parseSheet('id,note\n1,"é,\nβ"\n2,"é,\nβ"\n3,OK');
  const bytes = new Blob([csv({ ...sheet, rows: sheet.rows.slice(0, 1) })])
    .size;
  const parts = split(sheet, "File size", bytes, 0, true, ",");
  expect(parts.length).toBe(3);
  expect(parts.every((p) => p.blob.size <= bytes)).toBe(true);
  expect(parseSheet(await parts[0].blob.text()).rows).toEqual([sheet.rows[0]]);
  expect(() => split(sheet, "File size", bytes - 1, 0, true, ",")).toThrow(
    /Row 1/,
  );
  expect(await split(sheet, "Rows", 2, 0, false, ",")[1].blob.text()).toBe(
    "3,OK",
  );
});
test("split by column keeps safe, distinct file names", () => {
  const parts = split(
    { headers: ["key"], rows: [["../a"], ["..\\a"], [""], ["../a"]] },
    "Column",
    1,
    0,
    true,
    ",",
  );
  expect(parts.map((p) => p.rows.length)).toEqual([2, 1, 1]);
  expect(new Set(parts.map((p) => p.name)).size).toBe(3);
  expect(parts.every((p) => !/[\\/]/.test(p.name))).toBe(true);
});
test("validator reports unpadded widths, malformed quotes and header problems", () => {
  const rows = parseRecords('id,id,\n1,2\n2,"oops', ",");
  const issues = validateRecords(rows, true, checks);
  expect(issues.map((i) => i.problem)).toEqual(
    expect.arrayContaining([
      "Missing header",
      "Duplicate header",
      "Expected 3 fields, found 2",
      expect.stringMatching(/quote/i),
    ]),
  );
});
test("validator checks keys and flags inconsistent data without altering records", () => {
  const rows = parseRecords("id,count\n001,1\n002,2\n001,x\n002,2");
  const issues = validateRecords(rows, true, { ...checks, key: 0 });
  expect(issues.map((i) => i.problem)).toContain("Duplicate key from record 2");
  expect(issues.map((i) => i.problem)).toContain("Expected number");
  expect(issues.map((i) => i.problem)).toContain("Duplicate of record 3");
  expect(
    validateRecords(parseRecords("id,name\n001,Ava"), true, checks),
  ).toEqual([]);
});
test.each(["xlsx", "xls"] as const)(
  "reads formatted and raw %s cells",
  (bookType) => {
    const book = utils.book_new();
    const sheet = utils.aoa_to_sheet([
      ["id", "name"],
      [7, "Ava"],
    ]);
    sheet.A2.z = "000";
    utils.book_append_sheet(book, sheet, "Team");
    const parsed = readWorkbook(write(book, { type: "array", bookType }));
    expect(worksheet(parsed, "Team", true).rows[0]).toEqual(["007", "Ava"]);
    expect(worksheet(parsed, "Team", false).rows[0]).toEqual(["7", "Ava"]);
  },
);
test("detects tabs even when a short record is missing a field", () => {
  const parsed = parseRecords("id\tname\n001");
  expect(parsed.separator).toBe("\t");
  expect(validateRecords(parsed, true, checks)[0].problem).toBe(
    "Expected 2 fields, found 1",
  );
});
