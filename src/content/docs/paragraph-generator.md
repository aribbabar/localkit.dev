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

Select **Copy** to use the text immediately. Choose **Real paragraphs** to switch from lorem ipsum to business, product, technical or everyday writing.

Type a count or use the plus and minus buttons. Changes to counts, tone, spacing or headings replace the text automatically. **Regenerate** gives you a new passage with the current settings.

You can edit the result before copying or downloading it as a `.txt` file. Save your edits before changing settings. Your browser remembers the settings.

## How it works

Lorem ipsum comes from a local word list. The realistic option loads `@faker-js/faker` to generate sample sentences.

The generator checks your saved settings when you open the page. It applies the counts, tone, headings and spacing, then shows the result with word and character counts. Changes to the settings go into local storage.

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
- **Browser support**: All modern browsers with standard clipboard, Blob, and local storage APIs

## FAQs

### Why use `@faker-js/faker` instead of `faker`?

`@faker-js/faker` is the maintained community fork. The old `faker` package is not the right dependency for modern Faker usage.

### Are the realistic paragraphs real data?

No. The generator combines sample sentences with fictional names, places and numbers from Faker. Long passages may reuse sentence patterns.

### Can I restore the original settings?

**Reset** restores four paragraphs of lorem ipsum with four sentences each, blank lines between paragraphs and no headings.
