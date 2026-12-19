import type { ParagraphGeneratorPreferences } from "./preferences";
const LOREM_WORDS = [
  "lorem",
  "ipsum",
  "dolor",
  "sit",
  "amet",
  "consectetur",
  "adipiscing",
  "elit",
  "sed",
  "do",
  "eiusmod",
  "tempor",
  "incididunt",
  "ut",
  "labore",
  "et",
  "dolore",
  "magna",
  "aliqua",
  "enim",
  "ad",
  "minim",
  "veniam",
  "quis",
  "nostrud",
  "exercitation",
  "ullamco",
  "laboris",
  "nisi",
  "aliquip",
  "ex",
  "ea",
  "commodo",
  "consequat",
  "duis",
  "aute",
  "irure",
  "reprehenderit",
  "voluptate",
  "velit",
  "esse",
  "cillum",
  "fugiat",
  "nulla",
  "pariatur",
  "excepteur",
  "sint",
  "occaecat",
  "cupidatat",
  "non",
  "proident",
  "sunt",
  "culpa",
  "qui",
  "officia",
  "deserunt",
  "mollit",
  "anim",
  "id",
  "est",
  "laborum",
];

function sentence(first: boolean) {
  const length = 8 + Math.floor(Math.random() * 11);
  const words = first ? LOREM_WORDS.slice(0, 5) : [];
  while (words.length < length) {
    const word = LOREM_WORDS[Math.floor(Math.random() * LOREM_WORDS.length)];
    if (word !== words.at(-1)) words.push(word);
  }
  const text = words.join(" ");
  return text.charAt(0).toUpperCase() + text.slice(1) + ".";
}
export function generateLoremParagraphs({
  paragraphCount,
  sentencesPerParagraph,
  includeHeadings,
}: ParagraphGeneratorPreferences) {
  return Array.from({ length: paragraphCount }, (_, index) => {
    const text = Array.from({ length: sentencesPerParagraph }, (_, i) =>
      sentence(index === 0 && i === 0),
    ).join(" ");
    return includeHeadings ? `Section ${index + 1}\n${text}` : text;
  });
}
