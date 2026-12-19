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

Type, paste, or drop a single `.md`, `.markdown`, or `.txt` file into the editor. You can also choose **Open file** or **Load example**.

Use **Split** to see your edits alongside the preview. On small screens, switch between **Editor** and **Preview**. The icons in each pane copy or download Markdown and HTML respectively. Downloads use the imported file's base name.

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

Copy Markdown and the .md download preserve your original text, including any raw HTML.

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
