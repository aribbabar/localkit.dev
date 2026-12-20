import { test, expect } from "vitest";
import { compareJson } from "../src/lib/json-diff";
import {
  indexJson,
  getMarks,
  locate,
  scrollAnchors,
  correspondingLine,
} from "../src/lib/json-locations";

test("maps escaped keys and nested ranges to the exact user text", () => {
  const source = '{\n "a/b~": [\n  "x\\ny",\n  {"n":true}\n ]\n}';
  const locations = indexJson(source);
  expect(locations.get("/a~1b~0")).toMatchObject({ line: 1, last: 4 });
  const node = locations.get("/a~1b~0/0")!;
  expect(source.slice(node.start, node.end)).toBe('"x\\ny"');
  expect(locate(locations, "/a~1b~0/1/missing")).toBe(
    locations.get("/a~1b~0/1"),
  );
});

test("skips reordered properties and highlights only the changed values on each side", () => {
  const a = '{"k":1,"r":false,"a":2,"b":3}';
  const b = '{\n"b": 7,\n"a": 2,\n"k": 8,\n"new":[1,2]}';
  const rows = compareJson(JSON.parse(a), JSON.parse(b));
  function values(source: string) {
    return getMarks(rows, indexJson(source)).map((m) =>
      source.slice(m.start, m.end),
    );
  }
  expect(values(a)).toEqual(["1", "false", "3"]);
  expect(values(b)).toEqual(["7", "8", "[1,2]"]);
  expect(
    getMarks(compareJson({ b: 1, a: 2 }, { a: 2, b: 1 }), indexJson(a)),
  ).toEqual([]);
});

test("scroll follows matching paths across insertions", () => {
  const left = indexJson('{\n"a":1,\n"b":2\n}');
  const right = indexJson('{\n"a":1,\n"extra":3,\n"b":2\n}');
  expect(correspondingLine(scrollAnchors(left, right), 2)).toBe(3);
  expect(correspondingLine(scrollAnchors(right, left), 3)).toBe(2);
});
