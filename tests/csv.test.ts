import { expect, test } from "vitest";
import {
  clean,
  editColumns,
  transformColumns,
  compare,
  csv,
  defaults,
  differences,
  fromJson,
  parseSheet,
  toJson,
} from "../src/lib/csv";

test("explicit formats preserve invalid dates and leading zeroes", () => {
  const sheet = parseSheet("id,date\n001,2/29/2024\n002,2/29/2023");
  expect(
    clean(sheet, { ...defaults, format: "mdy", target: 1 }).result.rows,
  ).toEqual([
    ["001", "2024-02-29"],
    ["002", "2/29/2023"],
  ]);
});
test("column edits keep split rows rectangular and can merge them again", () => {
  const sheet = parseSheet("name,id\nA B,1\nC,2");
  const split = editColumns(sheet, [{ action: "Split", index: 0, text: " " }]);
  expect(split.rows[1]).toEqual(["C", "", "2"]);
  expect(
    editColumns(split, [
      { action: "Merge with next", index: 0, text: " " },
      { action: "Move right", index: 0, text: "" },
    ]).rows[0],
  ).toEqual(["1", "A B"]);
});

test("preserves quoted delimiters, multiline fields and zeroes", () => {
  const sheet = parseSheet('\uFEFFid;comment\r\n001;"a;""b""\r\nc"\r\n');
  expect(sheet.rows).toEqual([["001", 'a;"b"\r\nc']]);
  expect(parseSheet(csv(sheet))).toEqual(sheet);
  expect(() => parseSheet('id,value\n1,"oops')).toThrow();
});
test("pasted rows without headers retain the first row and ragged cells", () => {
  const sheet = parseSheet("001\tTokyo\n002\tLondon\n003", "\t", false);
  expect(sheet.rows[2]).toEqual(["003", ""]);
  expect(csv(sheet, ",", false)).toBe("001,Tokyo\r\n002,London\r\n003,");
});
test("cleanup can deduplicate by column without merging missing IDs", () => {
  const sheet = parseSheet(
    "id,name,extra\n1, Ada ,\n1,Alan,\n,,\n,Dan,\n,Lin,",
  );
  const result = clean(sheet, { ...defaults, key: 0, columns: true });
  expect(result.result.rows).toEqual([
    ["1", "Ada"],
    ["", "Dan"],
    ["", "Lin"],
  ]);
  expect(result).toMatchObject({
    changed: 1,
    repeated: 1,
    blank: 1,
    removed: 1,
  });
  expect(sheet.rows[0][1]).toBe(" Ada ");
});
test("key comparison aligns both axes, filters ignored fields and exports before/after", () => {
  const a = parseSheet("ID,City,Team\n1,Bath,A\n2,Leeds,B\n3,Rome,C");
  const b = parseSheet("City,Team,ID\n LEEDS ,C,2\nYork,A,1\nParis,C,4");
  const { headers, changes } = compare(a, b, "ID", true, true, ["Team"]);
  expect(changes.map((c) => c.status)).toEqual([
    "Modified",
    "Unchanged",
    "Removed",
    "Added",
  ]);
  expect(differences(headers, changes).rows[0]).toEqual([
    "Modified",
    "1",
    "1",
    "Bath",
    "York",
  ]);
  expect(() =>
    compare(a, parseSheet("ID\n1\n1"), "ID", false, false, []),
  ).toThrow(/unique/);
});
test("JSON conversion keeps strings, protects special keys and rejects lossy headers", () => {
  const sheet = parseSheet("__proto__,id\nvalue,007");
  expect(fromJson(toJson(sheet))).toEqual(sheet);
  expect(() => toJson(parseSheet("a,a\n1,2"))).toThrow(/unique/);
  expect(fromJson('[{"a":true},{"b":[1,2]}]').rows).toEqual([
    ["true", ""],
    ["", "[1,2]"],
  ]);
});
test("paired preview tracks row and column positions through cleanup", () => {
  const sheet = parseSheet("id,unused,name\n001,, Ava\n\n001,,Ava\n002,,Eli");
  const data = clean(sheet, { ...defaults, columns: true });
  expect(data.alignment).toEqual([0, "Empty row", "Duplicate", 1]);
  const { origins } = transformColumns(
    data.result,
    [{ action: "Move right", index: 0, text: "" }],
    data.indices,
  );
  expect(origins).toEqual([2, 0]);
});
test("JSON formatting can omit blanks without changing array positions", () => {
  const sheet = parseSheet("id,city\n001,");
  expect(toJson(sheet, true, false, 2, true)).toBe('[{"id":"001"}]');
  expect(fromJson(toJson(sheet, false, true, 4, true)).rows).toEqual(
    sheet.rows,
  );
});
