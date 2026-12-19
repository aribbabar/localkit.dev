---
title: "Title Formatter"
description: "Switch between title case, sentence case and other capitalization styles."
tool: "title-formatter"
accent: "teal"
icon: "TextT"
lastUpdated: 2026-05-02
order: 12
---

## Getting started

Paste a heading and choose a style. The result updates as you type. Choose **Copy** or press **Ctrl + Enter** (**Cmd + Enter** on Mac). **Clear** resets both fields and keeps the selected format.

| Style                  | What changes                                                                         |
| ---------------------- | ------------------------------------------------------------------------------------ |
| Title case             | Capitalizes major words and keeps short connecting words lowercase where appropriate |
| Sentence case          | Capitalizes sentence starts and lowercases ordinary words                            |
| Uppercase or lowercase | Changes every letter to the chosen case                                              |
| Capitalize Each Word   | Capitalizes every word, including short words such as “and”                          |
| Alternate Case         | Alternates case, starting with uppercase                                             |
| Toggle case            | Inverts the case of each letter, so `Hello WORLD` becomes `hELLO world`              |

Title and sentence case preserve mixed spellings like `GitHub` and `iOS` and acronyms such as `NASA` in mixed-case text. Entirely uppercase lines are treated as unformatted, so check acronyms in those lines.

## How it works

The formatter reads your last choice from local storage and applies it to the text as you type. Switching styles updates the result and saves your new choice.

### Source files

```
src/pages/tools/title-formatter.astro             -> Page with SEO
src/components/title-formatter/
  TitleFormatterApp.tsx                           -> Main React component
  preferences.ts                                  -> Local storage defaults and sanitization
src/lib/title-formatting.ts                       -> Case conversion utilities
```

## Privacy

Your browser saves the format you chose. The text you paste stays in the current tab.

## Technical details

- **Persistence**: `localStorage`
- **Dependencies**: `title-case` for title and sentence capitalization
- **Browser support**: Modern browsers with Unicode regular expression support
