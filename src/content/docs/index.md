---
title: "Architecture Overview"
description: "Why I built LocalKit, how the tools run in your browser and what they save on your device."
icon: "Lightning"
accent: "indigo"
lastUpdated: 2026-03-10
order: 0
---

## Why I built LocalKit

At work, I often need to attach photos to our CRM. It won't accept `.heic` files, so I have to convert them to `.jpg` or `.png` first. I wasn't comfortable uploading work photos to a website just to change the file format.

I built LocalKit so I could do the conversion in my browser. WebAssembly (WASM) made that practical. It lets libraries like ImageMagick, FFmpeg and MuPDF run on your device.

## How the site works

[Astro](https://astro.build) generates static HTML at build time. You can read the docs without loading a tool. Small scripts handle features like the theme switcher and catalog search.

On a tool page, Astro's `client:load` directive starts the interactive React component. Larger dependencies load when the tool needs them. For example, selecting images in the Image Converter starts a worker that loads ImageMagick and checks which output formats are available.

### Where to find the code

| Location            | What it contains                                     |
| ------------------- | ---------------------------------------------------- |
| `src/pages/tools/`  | Page content, metadata and routes                    |
| `src/components/`   | React controls and shared Astro components           |
| `src/lib/`          | File handling, formatting and other processing logic |
| `src/workers/`      | Work that runs off the main browser thread           |
| `src/content/docs/` | The Markdown files for these guides                  |

### Design

I used Claude to help design LocalKit. You can switch between dark and light themes. The tool cards use the same Phosphor icons you'll see in the documentation.

CSS Modules handle component styles. The shared colors, spacing and typography live in `src/styles/tokens.css`. LocalKit uses DM Sans for body text, Space Grotesk for headings and JetBrains Mono for code.

## What stays on your device

LocalKit processes your files in your browser. You don't need an account, and LocalKit doesn't use analytics or tracking cookies.

Some settings survive a reload. For example, your browser can remember your theme and formatting preferences in local storage. The LLM Cost Calculator can also save comparisons in this browser.

Local processing still involves some downloads. The Video Converter fetches FFmpeg, and the optional detection model in Info Redactor downloads the first time you use it. If you choose to load a remote image, your browser contacts the site that hosts it.

## Common questions

### Can I work offline?

An open tool may keep working offline once it has everything it needs. A new page, format or model may still need a connection. If you're about to go offline, try the operation first.

### How large are the downloads?

ImageMagick is about 16 MB, MuPDF about 12 MB and FFmpeg about 30 MB. Your browser may cache these downloads.

### Which browser should I use?

Use a recent version of Chrome, Edge, Firefox or Safari with WebAssembly enabled. The Video Converter can run on a single thread if the browser can't use `SharedArrayBuffer`.

### Is LocalKit open source?

Yes. The source code is available on GitHub under the AGPL-3.0 license.
