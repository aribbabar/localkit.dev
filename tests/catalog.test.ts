import { expect, test } from "vitest";
import { tools } from "../src/data/tools";
import { families, tasks, choicesFor, searchTools } from "../src/lib/catalog";
test("both browsing modes cover the catalog without stale tools", () => {
  for (const groups of [families, tasks]) {
    expect(new Set(groups.flatMap((g) => g.slugs))).toEqual(
      new Set(tools.map((t) => t.slug)),
    );
    for (const group of groups)
      expect(new Set(group.slugs).size).toBe(group.slugs.length);
  }
});
test("search understands tasks, aliases and typos", () => {
  for (const [query, slug] of [
    ["remove bg", "background-remover"],
    ["picture to words", "image-to-text"],
    ["compare spreadsheets", "csv-diff"],
    ["image convreter", "image-converter"],
    ["image to pdf", "images-to-pdf"],
  ])
    expect(searchTools(query)[0]?.slug).toBe(slug);
  expect(searchTools("make file smaller")).toHaveLength(4);
  expect(searchTools("hide sensitive data").map((t) => t.slug)).toContain(
    "csv-anonymizer",
  );
});
test("file choices only include relevant tools", () => {
  expect(choicesFor("notes.final.CSV")).toHaveLength(10);
  expect(choicesFor("notes.csv.exe")).toEqual([]);
  expect(choicesFor("clip.mp4")).toContain("audio-to-text");
  expect(choicesFor("book.pdf")).toContain("pdf-to-word");
});
