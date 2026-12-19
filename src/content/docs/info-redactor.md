---
title: "Info Redactor"
description: "Find sensitive details in PDF, text and Markdown files and review the matches before you share a copy."
tool: "info-redactor"
accent: "indigo"
icon: "ShieldCheck"
lastUpdated: 2026-03-10
order: 7
---

## Redact a file

1. Choose a PDF, plain text (`.txt`) or Markdown (`.md`) file.
2. Select what to look for. Options include names, email addresses, phone numbers, Social Security numbers, street addresses, URLs, organizations and locations.
3. Choose a detection engine. Start with Compromise.js if you want to avoid a large download.
4. For text and Markdown, choose a label such as `[NAME]` or a black bar. PDFs use black rectangles.
5. Run detection and review the matches alongside the preview. If you see a mistake, change the settings and run detection again.
6. Download the redacted copy and open it before sharing. Check for details the tool missed, especially in images or scanned pages.

Keep the original somewhere safe if you'll need it again. You can't undo redactions in the downloaded copy.

## How detection works

[Compromise](https://compromise.cool/) looks for names, organizations and places in English text. The optional Transformers.js engine downloads a quantized BERT model (about 109 MB) on first use. Both engines run in a browser worker. The tool also uses patterns to find structured details such as email addresses and phone numbers.

Your file stays on your device. The model download doesn't include your document.

### What can detection miss?

An uncommon name might go unmarked, and an ordinary word might be mistaken for a name. Results can vary by language and by the way addresses and phone numbers are written. The tool looks at extracted text, so check anything that appears only in an image by hand.

### Can I add my own patterns?

The interface offers preset categories. If you need to hide a project code or another detail outside those categories, check for it separately before sharing.

## Where to find the code

The page lives in `src/pages/tools/info-redactor.astro`. The file picker, settings and preview are in `src/components/info-redactor/InfoRedactorApp.tsx`. The worker in `src/workers/redact.worker.ts` runs the detection and export functions from `src/lib/redactor.ts`.
