---
title: "Code Formatter"
description: "Format code with Prettier or Clang-format and export a highlighted snippet as a PNG."
tool: "code-formatter"
accent: "teal"
icon: "Code"
lastUpdated: 2026-12-19
order: 9
---

## Getting started

Open or drop a source file, or choose a language and paste your code. Select **Format Code** or press Ctrl + Enter (Command + Enter on Mac). Changing the input or formatting settings clears the previous result.

Choose **Code** to copy or download the formatted text. Choose **Image** to adjust the theme, background, padding and line numbers before downloading a PNG.

Adjust the tab size, line width and quote style where the selected formatter supports them. Use **Formatting settings** for other options, including Prettier’s semicolons or Clang-format’s base style.

## How it works

- [Prettier](https://prettier.io/) formats JavaScript, TypeScript, HTML, CSS, JSON, Markdown, YAML, GraphQL and other web formats.
- [Clang-format](https://clang.llvm.org/docs/ClangFormat.html) runs in WebAssembly and formats C, C++, Java, C# and Objective-C.

Your language choice determines which formatter loads. [Shiki](https://shiki.style/) highlights the result, and the preview adds line numbers.

### Source files

```
src/pages/tools/code-formatter.astro   → Page with SEO
src/components/code-formatter/
  CodeFormatterApp.tsx                → Main React component
src/lib/formatter.ts                  → Formatting engines and parser selection
src/lib/formatter-highlighter.ts      → Shiki grammar and theme loaders
```

The `formatCode` function loads the selected engine on first use. Prettier loads plugins for the selected language and detects embedded code such as TypeScript in Vue or fenced code in Markdown. Shiki loads the selected grammar, its dependencies and the current theme. The browser reuses these modules on subsequent runs.

## Privacy

Prettier and Clang-format run in your browser. Your code stays on your device.

## Technical details

- **Prettier**: JavaScript modules loaded on demand for 15+ languages
- **Clang-format WASM**: ~3MB (loaded on demand for C-family languages)
- **Syntax highlighting**: Shiki with VS Code themes
- **Image export**: html-to-image library for PNG screenshots
- **Browser support**: All modern browsers

## FAQs

### Why are there two formatting engines?

Prettier handles web languages such as HTML and CSS. Clang-format covers languages that Prettier does not format, including C and C++.

### Can I customize the formatting style?

Yes. You can change the tab size, print width and quote style. The available settings depend on the formatter.

### Does it auto-detect the language?

Opening a file selects a language by extension. JavaScript and JSON default to Prettier. For pasted text or unrecognized extensions, search **Language** by name or abbreviation, such as `js`, `ts`, `cpp`, `cs` or `md`. In **Image**, search **Theme** by name or type `dark` or `light`. Use the arrow keys and Enter to choose a result, or Escape to keep your selection.

### How does the image export work?

The html-to-image library draws the highlighted snippet on a canvas and saves it as a PNG.
