import { faker } from "@faker-js/faker/locale/en";
import { it, expect, beforeEach, afterEach } from "vitest";
import { generateRealParagraphs } from "../src/components/paragraph-generator/realParagraphs";
import { generateLoremParagraphs } from "../src/components/paragraph-generator/loremParagraphs";
import {
  DEFAULT_PARAGRAPH_GENERATOR_PREFERENCES as defaults,
  MAX_PARAGRAPHS,
  MAX_SENTENCES,
} from "../src/components/paragraph-generator/preferences";

beforeEach(() => {
  faker.seed(42);
});
afterEach(() => {
  faker.seed();
});
it("starts lorem ipsum with the familiar opening and respects counts", () => {
  const output = generateLoremParagraphs({
    ...defaults,
    paragraphCount: 2,
    includeHeadings: true,
    sentencesPerParagraph: 3,
  });
  expect(output).toHaveLength(2);
  expect(output[0]).toMatch(/^Section 1\nLorem ipsum dolor sit amet /);
  expect(output[1]).toMatch(/^Section 2\n/);
  for (const p of output) expect(p.match(/\./g)).toHaveLength(3);
});

for (const tone of ["business", "product", "technical", "everyday"] as const) {
  it("generates distinct sentences in the default " + tone + " passage", () => {
    const paragraphs = generateRealParagraphs({
      ...defaults,
      source: "faker",
      tone,
    });
    const sentences = paragraphs.flatMap((text) => text.split(/(?<=\.) /));
    expect(paragraphs).toHaveLength(4);
    expect(new Set(sentences).size).toBe(16);
  });
  it("respects maximum counts and unique headings for " + tone, () => {
    const paragraphs = generateRealParagraphs({
      ...defaults,
      source: "faker",
      tone,
      paragraphCount: MAX_PARAGRAPHS,
      sentencesPerParagraph: MAX_SENTENCES,
      includeHeadings: true,
    });
    expect(paragraphs).toHaveLength(MAX_PARAGRAPHS);
    expect(new Set(paragraphs.map((p) => p.split("\n")[0])).size).toBe(
      MAX_PARAGRAPHS,
    );
    for (const paragraph of paragraphs) {
      expect(paragraph).not.toContain("undefined");
      if (paragraph.startsWith("API gateway"))
        expect(paragraph.split("\n")[1]).toContain("API gateway");
      expect(paragraph.split("\n")[1].split(/(?<=\.) /)).toHaveLength(
        MAX_SENTENCES,
      );
    }
  });
}
