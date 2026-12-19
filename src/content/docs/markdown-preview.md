---
title: "Markdown Preview"
description: "Preview Markdown as you type and export the rendered HTML."
tool: "markdown-preview"
accent: "cyan"
icon: "BookOpen"
lastUpdated: 2026-12-18
order: 6
---

## Getting started

Type or paste Markdown in the editor. The preview beside it updates as you type.

Try a table, a task list or a fenced code block to check how GitHub Flavored Markdown (GFM) renders. External images stay blocked until you choose to load them. You can copy the rendered HTML or download an HTML file.

## How it works

On the first edit, [Marked](https://marked.js.org/) converts your text to HTML. The parser builds a tree without fetching images or other resources. An allowlist removes active content. The preview, copied HTML and downloaded file all use the same sanitized result.

### Source files

```
src/pages/tools/markdown-preview.astro   → Page with SEO
src/components/markdown-preview/
  MarkdownPreviewApp.tsx                → Main React component
src/lib/render-markdown.ts              → parsing and sanitization
src/lib/markdown.ts                     → sample, text statistics and HTML export
```

## Privacy

Markdown is processed in your browser. External images appear as placeholders. If you enable HTTPS images, the browser contacts those image hosts, which can see your IP address and the requested URLs. Editing the document resets that permission. Copied and downloaded HTML retain placeholders. Embedded PNG, JPEG, GIF, WebP and AVIF data images can display locally.

Copy MD and the .md download preserve your original text, including any raw HTML.

## Technical details

- **Parser**: marked (~35KB gzipped) with GFM extension
- **Supported syntax**: CommonMark + GitHub Flavored Markdown (tables, task lists, strikethrough, autolinks)
- **Rendering**: Live updates as you type
- **Browser support**: All modern browsers

## FAQs

### What Markdown flavor is supported?

The tool supports CommonMark with GitHub Flavored Markdown (GFM) extensions. This includes tables, task lists with checkboxes, strikethrough text, autolinks, and fenced code blocks.

### Can I use this for README files?

Yes. Check headings, tables, lists and code blocks before committing. Relative image paths appear as placeholders.

### Does it support LaTeX/math?

Not currently. LaTeX math rendering (KaTeX or MathJax) is planned for a future update.
