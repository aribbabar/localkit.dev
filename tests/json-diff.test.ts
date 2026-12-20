import { describe, it, expect } from "vitest";
import { compareJson, jsonPatch } from "../src/lib/json-diff";
import { parseJson } from "../src/lib/json-utils";
import original from "../src/components/json-diff-viewer/original.json";
import modified from "../src/components/json-diff-viewer/modified.json";
import reordered from "./json/reordered.json";

describe("JSON viewer", () => {
  it("distinguishes null, invalid and empty input", () => {
    expect(parseJson("null")).toEqual({ value: null });
    expect(parseJson(" ")).toEqual({});
    expect(parseJson('{\n"bad": }').error).toMatch(/line 2.*column 8/i);
  });
  it("limits deep, large and unsafe inputs", () => {
    for (const source of [
      "[".repeat(101) + "0" + "]".repeat(101),
      JSON.stringify(Array(30001).fill(false)),
      "1e500",
      "9007199254740993",
      JSON.stringify("é".repeat(1100000)),
    ])
      expect(parseJson(source).error).toBeTruthy();
  });
});
describe("JSON Patch", () => {
  it("ignores object order and whitespace", () => {
    expect(jsonPatch(compareJson(original, reordered))).toEqual([]);
  });
  it("compares nested properties and array entries", () => {
    expect(jsonPatch(compareJson(original, modified))).toEqual([
      { op: "replace", path: "/version", value: "1.3.0" },
      { op: "replace", path: "/owner/team", value: "Engineering" },
      { op: "add", path: "/regions/2", value: "Paris" },
      { op: "replace", path: "/limits/requests", value: 1000 },
      { op: "remove", path: "/trial" },
      { op: "add", path: "/verified", value: true },
    ]);
  });
  it("preserves order and safely shortens arrays", () => {
    expect(jsonPatch(compareJson([1, 2, 3, 4], [2, 1]))).toEqual([
      { op: "replace", path: "/0", value: 2 },
      { op: "replace", path: "/1", value: 1 },
      { op: "remove", path: "/3" },
      { op: "remove", path: "/2" },
    ]);
  });
  it("escapes pointers and handles inherited names, type changes and missing keys", () => {
    expect(
      jsonPatch(compareJson({}, JSON.parse('{"__proto__":null,"~/":false}'))),
    ).toEqual([
      { op: "add", path: "/__proto__", value: null },
      { op: "add", path: "/~0~1", value: false },
    ]);
    expect(jsonPatch(compareJson([], {}))).toEqual([
      { op: "replace", path: "", value: {} },
    ]);
    expect(jsonPatch(compareJson({ "": null }, { "": "null" }))).toEqual([
      { op: "replace", path: "/", value: "null" },
    ]);
  });
});
