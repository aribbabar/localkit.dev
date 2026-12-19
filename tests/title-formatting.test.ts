import { describe, expect, it } from "vitest";
import { formatTitle } from "../src/lib/title-formatting";

describe("title formatting", () => {
  it("formats title case with short connector words", () => {
    expect(formatTitle("a guide to working with local tools", "title")).toBe(
      "A Guide to Working with Local Tools",
    );
  });

  it("formats sentence case", () => {
    expect(
      formatTitle("BUILD LOCAL TOOLS. KEEP PRIVATE DATA LOCAL!", "sentence"),
    ).toBe("Build local tools. Keep private data local!");
    expect(formatTitle("FIRST LINE\nSECOND LINE", "sentence")).toBe(
      "First line\nSecond line",
    );
  });

  it("formats uppercase and lowercase", () => {
    expect(formatTitle("LocalKit Title", "uppercase")).toBe("LOCALKIT TITLE");
    expect(formatTitle("LocalKit Title", "lowercase")).toBe("localkit title");
  });

  it("capitalizes the first letter of each word", () => {
    expect(formatTitle("make every word start clean", "first-letter")).toBe(
      "Make Every Word Start Clean",
    );
  });

  it("formats alternating case", () => {
    expect(formatTitle("the quick brown fox", "alt")).toBe(
      "ThE qUiCk BrOwN fOx",
    );
  });

  it("inverts existing letter case without changing spacing or punctuation", () => {
    expect(formatTitle("Hello WORLD", "toggle")).toBe("hELLO world");
    expect(formatTitle("LocalKit TITLE 2026", "toggle")).toBe(
      "lOCALkIT title 2026",
    );
    expect(formatTitle("Été!\nÅβ", "toggle")).toBe("éTÉ!\nåΒ");
  });
  it.each([
    [
      "using GitHub and the NASA API with iOS",
      "Using GitHub and the NASA API with iOS",
    ],
    ["iOS: a guide to GitHub APIs", "iOS: A Guide to GitHub APIs"],
    ["design systems: a guide for teams", "Design Systems: A Guide for Teams"],
    ["the state-of-the-art guide", "The State-of-the-Art Guide"],
    ["building apps for iOS", "Building Apps for iOS"],
    [
      "  A GUIDE TO TOOLS\r\n\r\nNode.js and GitHub  ",
      "  A Guide to Tools\r\n\r\nNode.js and GitHub  ",
    ],
    ["a way in  ", "A Way In  "],
  ])("formats %s", (input, expected) =>
    expect(formatTitle(input, "title")).toBe(expected),
  );
  it("handles quotes and list markers in sentence case", () => {
    expect(
      formatTitle(
        '"HELLO WORLD." NEXT STEP!\n- SECOND ITEM\n2. THIRD ITEM',
        "sentence",
      ),
    ).toBe('"Hello world." Next step!\n- Second item\n2. Third item');
    expect(formatTitle("iOS and the NASA API", "sentence")).toBe(
      "iOS and the NASA API",
    );
  });
});
