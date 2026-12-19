import { titleCase, SMALL_WORDS } from "title-case";

export const TITLE_FORMAT_MODES = [
  "title",
  "sentence",
  "uppercase",
  "lowercase",
  "first-letter",
  "alt",
  "toggle",
] as const;

export type TitleFormatMode = (typeof TITLE_FORMAT_MODES)[number];

const WORD_PATTERN = /[\p{L}\p{N}]+(?:['\u2019][\p{L}\p{N}]+)*/gu;
const LETTER_PATTERN = /\p{L}/u;

const smallWords = new Set([...SMALL_WORDS, "into"]);

function isLetter(character: string) {
  return LETTER_PATTERN.test(character);
}

function capitalizeWord(word: string) {
  return word.replace(LETTER_PATTERN, (letter) => letter.toLocaleUpperCase());
}

function formatLine(line: string, sentenceCase: boolean) {
  // Treat an all-caps heading as unformatted. In mixed text preserve intentional
  // casing such as GitHub, iOS and NASA, even at the start of a subtitle.
  const allCaps = !/\p{Ll}/u.test(line);
  const prefix = line.match(/^\s*(?:(?:[-*•]|\d+[.)])\s+)?/u)?.[0] ?? "";
  const body = line.slice(prefix.length).trimEnd();
  if (!body) return line;
  const normalized = body.replace(/\S+/gu, (token) => {
    if (/(?:[.@]\p{L}|:\/\/)/u.test(token)) return token;
    return token.replace(WORD_PATTERN, (word) => {
      if (
        !allCaps &&
        (/\p{Ll}\p{Lu}/u.test(word) || /^\p{Lu}{2,}s?$/u.test(word))
      )
        return word;
      return word.toLocaleLowerCase();
    });
  });
  const formatted = titleCase(normalized, { sentenceCase, smallWords });
  // The library always capitalizes the first word. Restore lowercase initials
  // on deliberately mixed-case words such as iOS and eBay.
  const words = normalized.match(WORD_PATTERN) ?? [];
  let index = 0;
  const result = formatted.replace(WORD_PATTERN, (word) => {
    const source = words[index++];
    return source && /^\p{Ll}.*\p{Lu}/u.test(source) ? source : word;
  });
  return prefix + result + line.slice(prefix.length + body.length);
}

function toAlternatingCase(input: string) {
  let uppercaseNext = true;

  return Array.from(input)
    .map((character) => {
      if (!isLetter(character)) return character;
      const next = uppercaseNext
        ? character.toLocaleUpperCase()
        : character.toLocaleLowerCase();
      uppercaseNext = !uppercaseNext;
      return next;
    })
    .join("");
}

function toToggleCase(input: string) {
  return Array.from(input, (letter) =>
    letter === letter.toLocaleUpperCase()
      ? letter.toLocaleLowerCase()
      : letter.toLocaleUpperCase(),
  ).join("");
}

export function formatTitle(input: string, mode: TitleFormatMode) {
  switch (mode) {
    case "title":
    case "sentence":
      return input.replace(/[^\r\n\u2028\u2029]+/gu, (line) =>
        formatLine(line, mode === "sentence"),
      );
    case "uppercase":
      return input.toLocaleUpperCase();
    case "lowercase":
      return input.toLocaleLowerCase();
    case "first-letter":
      return input.toLocaleLowerCase().replace(WORD_PATTERN, capitalizeWord);
    case "alt":
      return toAlternatingCase(input);
    case "toggle":
      return toToggleCase(input);
  }
}
