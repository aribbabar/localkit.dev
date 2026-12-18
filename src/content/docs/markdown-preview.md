---
title: "Markdown Preview"
description: "How the Markdown Preview tool works — real-time rendering with full GFM support."
tool: "markdown-preview"
accent: "cyan"
icon: "FileText"
lastUpdated: 2026-12-18
order: 6
---

## What It Does

The Markdown Preview tool provides a real-time side-by-side editor and renderer for Markdown. Write or paste Markdown on the left, see the rendered HTML on the right — updated live as you type. Full GitHub Flavored Markdown (GFM) support is included.

### Key Features

- **Live preview** — Rendered output updates as you type
- **GFM support** — Tables, task lists, strikethrough, autolinks, and fenced code blocks
- **Split view** — Side-by-side editor and preview panes
- **Private preview** — External images stay blocked until you choose to load them
- **Export options** — Copy rendered HTML or download as an HTML file

## Architecture

The tool uses [marked](https://marked.js.org/), a fast Markdown parser and compiler. No WASM is required — pure JavaScript handles all rendering.

### Processing Pipeline

1. **Input** — User types or pastes Markdown in the editor pane.
2. **Parsing** — The first edit loads the renderer. Marked converts the text to HTML, which is parsed into a JavaScript tree without loading resources.
3. **Sanitization** — A restricted HTML allowlist keeps formatting and removes active content.
4. **Rendering** — The preview, clipboard HTML and downloaded HTML use sanitized output.

### Code Structure

```
src/pages/tools/markdown-preview.astro   → Page with SEO
src/components/markdown-preview/
  MarkdownPreviewApp.tsx                → Main React component
src/lib/render-markdown.ts              → parsing and sanitization
src/lib/markdown.ts                     → sample, text statistics and HTML export
```

## Privacy & Security

Markdown is processed in your browser. External images appear as placeholders. If you enable HTTPS images, the browser contacts those image hosts, which can see your IP address and the requested URLs. Editing the document resets that permission. Copied and downloaded HTML retain placeholders. Embedded PNG, JPEG, GIF, WebP and AVIF data images can display locally.

Copy MD and the .md download preserve your original text, including any raw HTML.

## Technical Details

- **No WASM required** — Pure JavaScript rendering
- **Parser**: marked (~35KB gzipped) with GFM extension
- **Supported syntax**: CommonMark + GitHub Flavored Markdown (tables, task lists, strikethrough, autolinks)
- **Rendering**: Live updates as you type
- **Browser support**: All modern browsers

## FAQs

### What Markdown flavor is supported?

The tool supports CommonMark with GitHub Flavored Markdown (GFM) extensions. This includes tables, task lists with checkboxes, strikethrough text, autolinks, and fenced code blocks.

### Can I use this for README files?

Yes — you can check headings, tables, lists and code blocks before committing. Relative image paths appear as placeholders.

### Does it support LaTeX/math?

Not currently. LaTeX math rendering (KaTeX or MathJax) is planned for a future update.
