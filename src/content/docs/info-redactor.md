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

1. Choose a PDF, TXT or Markdown file. Select categories and add any custom keywords, separated by commas.
2. Choose **Scan document**. To work by hand, clear all categories and choose **Review manually**.
3. Click a highlight to include or exclude that occurrence. Use **Find text** and **Redact all** to cover repeated words or phrases. Search ignores case and respects word boundaries.
4. For a missed detail, select text and choose **Redact selection**. In a PDF, switch to **Text view** or use **Draw mask** on the page. Zoom in to check the edges. Click a drawn mask outside drawing mode to remove it.
5. Switch to **Redacted** and check every page. Download the copy, then open it and check it again before sharing.

## Detection

Linkify.js finds email addresses and URLs. Braintree’s card-validator checks possible payment card numbers. The phone parser uses US and UK formats for local numbers. Include country codes for other regions.

Street address matching covers common street formats and PO boxes. Check city names, postal codes and international addresses manually. A nine-digit number without separators needs an SSN label. Numbers labelled as order IDs are skipped by the SSN detector.

Compromise.js looks for names, organizations and places in English. **Enhanced AI detection** adds an optional Transformers.js scan for these categories using a BERT model (~109 MB on first use). Processing stays in your browser. Both methods can miss information or select unrelated words.

## What the copy contains

Text and Markdown use labels such as `[NAME]` or black bars, chosen under **Replace with**. Check Markdown link destinations as well as visible text.

PDFs are rebuilt from masked page images. The copy loses text search, selection, interactive forms and links. Original metadata and attachments are discarded. The tool reopens the copy and checks the masked pixels before download. These checks cannot identify details you missed. Review the filename too.

There is no OCR. Check photos, signatures and scanned pages manually, including on pages that also have selectable text. Use **Draw mask** to cover these details.

## Where to find the code

The interface lives in `src/components/info-redactor/`. The worker uses `src/lib/redactor.ts` for detection, `src/lib/redaction-ranges.ts` for selections and `src/lib/redaction-pdf.ts` for PDF processing.

For screenshots and photos, use [Image Redactor](/tools/image-redactor/).
