---
title: "Paragraph Generator"
description: "Generate sample paragraphs with lorem ipsum or realistic placeholder text."
tool: "paragraph-generator"
accent: "cyan"
icon: "Paragraph"
lastUpdated: 2026-04-24
order: 11
---

## Getting started

Choose lorem ipsum for layout tests or generate sample sentences to see how a draft might read.

Set the number of paragraphs and sentences, then choose headings and separators. The realistic text option offers business, product, technical and everyday writing styles.

To reproduce the same passage, reuse the seed and settings. You can edit the result, copy it or save it as a `.txt` file. Your browser remembers the settings.

## How it works

Lorem ipsum comes from a local word list. The realistic option loads `@faker-js/faker` to generate sample sentences.

The generator checks your saved settings when you open the page. It applies the counts, tone, headings, separator and optional seed, then shows the result with word and character counts. Changes to the settings go into local storage.

### Source files

```
src/pages/tools/paragraph-generator.astro        → Page with SEO
src/components/paragraph-generator/
  ParagraphGeneratorApp.tsx                      → Main React component
  preferences.ts                                 → Local storage defaults and sanitization
```

## Privacy

Everything runs in the browser. Generated paragraphs are never uploaded, and only the tool settings are stored in local storage. The generated text itself is kept in memory unless you copy or download it.

## Technical details

- **Generator package**: `@faker-js/faker`
- **Persistence**: `localStorage`
- **Output formats**: Editable text area, clipboard, and plain text download
- **Seed support**: Optional repeatable generation for stable mockups and tests
- **Browser support**: All modern browsers with standard clipboard, Blob, and local storage APIs

## FAQs

### Why use `@faker-js/faker` instead of `faker`?

`@faker-js/faker` is the maintained community fork. The old `faker` package is not the right dependency for modern Faker usage.

### Are the realistic paragraphs real data?

No. They are synthetic paragraphs assembled from faker-generated names, companies, products, places, and technical terms. They may look plausible, but they are fake.

### Can I restore the original settings?

Yes. Use **Reset** to return to the default lorem ipsum setup: four paragraphs, four sentences each, blank-line separators, no headings, and no repeatable seed.
