---
title: "HTML to Markdown"
description: "Convert HTML to Markdown and choose how to handle headings, links, styles and images."
tool: "html-to-markdown"
accent: "orange"
icon: "FileCode"
lastUpdated: 2026-03-29
order: 7
---

## Getting started

Open an `.html` or `.htm` file or paste a snippet. You can remove style tags, inline styles, scripts and images before conversion. Enable GitHub Flavored Markdown (GFM) for tables, strikethrough and task lists.

| Setting     | Options                                       |
| ----------- | --------------------------------------------- |
| Headings    | ATX (`# Heading`) or Setext (underlined)      |
| Bullets     | `-`, `*` or `+`                               |
| Code blocks | Fenced or indented                            |
| Links       | Inline `[text](url)` or reference `[text][1]` |

Copy the result or save it as a `.md` file.

## How it works

The tool uses [Turndown](https://github.com/mixmark-io/turndown), a lightweight HTML-to-Markdown converter (~14KB gzipped), along with [turndown-plugin-gfm](https://github.com/mixmark-io/turndown-plugin-gfm) for GitHub Flavored Markdown extensions. Both run in JavaScript.

The browser's `DOMParser` reads the HTML. The converter removes the elements you selected and strips inline `style` attributes if you chose to remove styles. It then passes the result to `TurndownService`, which applies your formatting and line break preferences. The output pane shows the Markdown you can copy or download.

### Source files

```
src/pages/tools/html-to-markdown.astro    → Page with SEO
src/components/html-to-markdown/
  HtmlToMarkdownApp.tsx                   → Main React component
src/lib/html-to-markdown.ts               → Turndown configuration and conversion
```

## Conversion Options

| Option               | Default | Description                                                    |
| -------------------- | ------- | -------------------------------------------------------------- |
| Strip Styles         | On      | Removes `<style>` tags and inline `style` attributes           |
| Strip Scripts        | On      | Removes all `<script>` tags                                    |
| Strip Images         | Off     | Removes all `<img>` elements (useful for text-only extraction) |
| GFM Support          | On      | Enables tables, strikethrough, and task list conversion        |
| Preserve Line Breaks | Off     | Converts `<br>` tags to Markdown line breaks                   |
| Heading Style        | ATX     | `# Heading` (ATX) vs underlined (Setext)                       |
| Bullet Marker        | `-`     | Unordered list marker: `-`, `*`, or `+`                        |
| Code Blocks          | Fenced  | Triple backtick (fenced) vs 4-space indent                     |
| Link Style           | Inline  | `[text](url)` (inline) vs `[text][1]` (referenced)             |

Your browser saves these options in `localStorage` for your next visit.

## Privacy

Your browser parses the HTML locally with `DOMParser` and produces plain Markdown. Review links and image URLs before publishing the result.

## Technical details

- **Parser**: Turndown (~14KB gzipped) + GFM plugin
- **Preprocessing**: Browser-native `DOMParser` for robust HTML sanitization
- **Supported output**: CommonMark + GitHub Flavored Markdown (tables, strikethrough, task lists)
- **Browser support**: All modern browsers

## FAQs

### What HTML input works best?

You can convert a snippet or a full document with `<html>`, `<head>` and `<body>` tags. Headings and lists convert more reliably when the HTML uses the corresponding elements.

### How does it handle complex tables?

With GFM support enabled, HTML `<table>` elements are converted to Markdown pipe tables. Simple tables with headers convert cleanly. Nested tables or tables with complex colspan/rowspan attributes may produce simplified output.

### Can I convert a full webpage?

Paste the page source. Leave "Strip Styles" and "Strip Scripts" enabled to remove CSS and JavaScript. Turn on "Strip Images" to omit images too.

### How is this different from Markdown Preview?

They are complementary tools. **Markdown Preview** converts Markdown to HTML (for previewing). **HTML to Markdown** converts HTML to Markdown (for content extraction and migration). Together they cover both directions of the HTML/Markdown conversion.
