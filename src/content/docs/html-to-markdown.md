---
title: "HTML to Markdown"
description: "Convert HTML to Markdown and choose how to format headings, lists and images."
tool: "html-to-markdown"
accent: "orange"
icon: "FileCode"
lastUpdated: 2026-03-29
order: 7
---

## Convert HTML

Paste a snippet, drop an `.html` or `.htm` file, or choose **Open file**. Markdown updates as you type. Choose **Load example** to try a table and a task list.

Use **Split** to compare the two panes. On small screens, switch between **HTML** and **Markdown**. The Markdown pane has controls for copying the text and downloading a `.md` file. Opening `notes.html` gives you `notes.md`.

## Formatting

- **Headings** defaults to `# Heading`. Underlined headings apply to the first two levels.
- **Bullet style** offers `-`, `*` and `+`.
- **Include images** keeps image references by default. Turn it off to omit images.

The converter uses inline links, fenced code blocks and GitHub Flavored Markdown for tables, task lists and strikethrough. A table without headers gets an empty header row so its first row stays in the body. Merged cells and complex layouts may lose formatting.

## Privacy

[Rehype and Remark](https://github.com/rehypejs/rehype-remark) convert the HTML in a browser worker. The converter removes scripts and styles and displays Markdown as plain text. It does not fetch images or open links. A separate Markdown viewer may load remote images when you render the result.

Your browser remembers the three formatting preferences. The converter does not save the source or result.
