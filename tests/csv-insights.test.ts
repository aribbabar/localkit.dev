import { test, expect } from "vitest";
import { parseSheet } from "../src/lib/csv";
import { profile, anonymize, suggestedAction } from "../src/lib/csv-insights";
import { toSql } from "../src/lib/csv-sql";

test("suggests rules for common identifiers and removes secrets", () => {
  expect(
    ["customerId", "first_name", "E-mail", "Password", "Team"].map(
      suggestedAction,
    ),
  ).toEqual(["Tokenize", "Tokenize", "Tokenize", "Remove", "Keep"]);
});
test("tokens are column scoped and preserve blanks and repeated values", () => {
  const sheet = parseSheet("a,b,c,d\nx,x,p,q\nx,y,,s");
  expect(
    anonymize(sheet, ["Tokenize", "Tokenize", "Redact", "Remove"]),
  ).toEqual({
    headers: ["a", "b", "c"],
    rows: [
      ["C1-001", "C2-001", "[redacted]"],
      ["C1-001", "C2-002", ""],
    ],
  });
  expect(() =>
    anonymize(
      sheet,
      sheet.headers.map(() => "Remove"),
    ),
  ).toThrow();
  expect(sheet.rows[0][0]).toBe("x");
});
const options = {
  dialect: "PostgreSQL" as const,
  table: 'a"b',
  create: true,
  nulls: true,
  infer: true,
};
test("SQL escapes identifiers and strings while preserving leading zeros", () => {
  const sql = toSql(
    parseSheet("code,price,note,other\n007,9.5,O'Brien,\n008,3,a\\b,2"),
    options,
  );
  expect(sql).toContain('"a""b"');
  expect(sql).toContain('"price" NUMERIC');
  expect(sql).toContain("('007', 9.5, 'O''Brien', NULL)");
  expect(sql).toContain("E'a\\\\b'");
});
test("MySQL handles backslashes independently of escape mode", () => {
  expect(
    toSql(parseSheet("a,b\n\\',"), {
      ...options,
      dialect: "MySQL",
      nulls: false,
      table: "a" + String.fromCharCode(96),
    }),
  ).toContain("CONVERT(X'5c27' USING utf8mb4), ''");
});
test("SQL rejects malformed inputs and splits batches", () => {
  expect(() =>
    toSql(parseSheet("X,x\n1,2"), { ...options, dialect: "SQLite" }),
  ).toThrow();
  expect(() => toSql(parseSheet("a\nx\0"), options)).toThrow();
  expect(
    toSql(parseSheet("a\n" + "1\n".repeat(101)), options).match(/INSERT INTO/g),
  ).toHaveLength(2);
});
test("profile excludes blanks, counts exact duplicates and computes numeric stats", () => {
  const sheet = parseSheet(
    "amount,date,flag,blank\n1,2024-02-29,true,\n3,,false, \n3,,false, \n5,2023-02-28,true,",
  );
  const result = profile(sheet);
  expect(result.duplicates).toBe(1);
  expect(result.columns.map((c) => c.type)).toEqual([
    "Number",
    "Date",
    "Boolean",
    "Empty",
  ]);
  expect(result.columns[0].stats.slice(0, 4)).toEqual([1, 5, 3, 3]);
  expect(result.columns[0].top[0]).toEqual(["3", 2]);
  expect(result.report.rows[3].slice(2, 5)).toEqual(["0", "4", "0"]);
});
test("profile ranks frequent values with stable ties and limits the list", () => {
  const values = ["a", "b", "c", "d", "e", "f", "g", "g", "f", "g", " "];
  expect(
    profile({ headers: ["item"], rows: values.map((v) => [v]) }).columns[0].top,
  ).toEqual([
    ["g", 3],
    ["f", 2],
    ["a", 1],
    ["b", 1],
    ["c", 1],
  ]);
});
test("profile uses inclusive percentiles and assigns exact bin boundaries once", () => {
  const result = profile({
    headers: ["x"],
    rows: Array.from({ length: 11 }, (_, i) => [String(i)]),
  });
  const x = result.columns[0];
  expect(x.stats.slice(4, 7)).toEqual([2.5, 7.5, 9.5]);
  expect(x.stats[7]).toBeCloseTo(Math.sqrt(10));
  expect(x.bins.map((b) => b.count)).toEqual([1, 1, 1, 1, 1, 1, 1, 1, 1, 2]);
  expect(result.report.rows[0]).toHaveLength(result.report.headers.length);
});
test("constant and empty columns keep valid histogram ranges", () => {
  const { columns } = profile(parseSheet("value,blank\n-2,\n-2,"));
  expect(columns[0].bins).toEqual([{ lower: -2, upper: -2, count: 2 }]);
  expect(columns[0].stats[7]).toBe(0);
  expect(columns[1].bins).toEqual([]);
  expect(columns[1].repeated).toBe(0);
});
