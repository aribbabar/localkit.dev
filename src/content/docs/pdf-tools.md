---
title: "PDF Tools"
description: "Merge, split or compress PDFs, extract pages and export to images, text or Word."
tool: "pdf-tools"
accent: "red"
icon: "FilePdf"
lastUpdated: 2026-12-20
order: 5
---

## Getting started

Choose the operation you need. All eight run in your browser.

| Tool          | Result                                         |
| ------------- | ---------------------------------------------- |
| Merge         | One PDF with the files in the order you choose |
| Split         | One PDF per page, per group or for a selection |
| Extract       | A PDF containing selected pages                |
| To Images     | PNG or JPEG files                              |
| Images to PDF | One PDF with one image per page                |
| To Text       | Plain text or HTML                             |
| To Word       | An editable Word document (`.docx`)            |
| Compress      | A PDF optimized for file size                  |

Switch tools to keep working with the same PDF. If you added several files in Merge, use the filename menu to choose the active PDF.

In Merge, drag files or use the arrows to reorder them. In Split and Extract, select page previews or type a range such as `1-3, 5`.

## Create a PDF from images

Open [Images to PDF](/tools/images-to-pdf/) or choose it in PDF Tools. Add JPG, PNG, WebP or BMP files. Drag the previews or use the arrows to change the order. Each rotation turns a page 90° clockwise.

**Original** sizes each page at 96 pixels per inch and adds the selected margins. Choose **A4** or **US Letter** for printing. Automatic orientation follows each rotated image. Small, medium and large margins are ¼, ½ and 1 inch.

**Fit** shows the whole image. **Fill** crops from the center to cover the printable area. Transparent areas appear white. Check the previews, enter a filename, select **Create PDF**, then download the result.

## Compress a PDF

Open [Compress PDF](/tools/compress-pdf/), choose your document and select **Compress PDF**. Compare the result with the original before saving. A PDF that already contains compressed scans may shrink very little or even grow.

## Convert PDF to Word

Open [PDF to Word](/tools/pdf-to-word/) and choose a file. Leave the page range empty for the full document, or enter `2-4, 7` to export four pages. Check the downloaded DOCX for changes in spacing and line breaks.

If you cannot select text in a scanned PDF, try [Image to Text](/tools/image-to-text/) to recognize the words on the page.

## How it works

[MuPDF](https://mupdf.com/) runs in WebAssembly to read and process PDFs. The Word exporter uses [docx](https://docx.js.org/) to build the document.

When you add a file, the browser reads it as a `Uint8Array` and loads MuPDF (about 12 MB) on demand. MuPDF opens the document in memory with `mupdf.Document.openDocument()`. PDF exports use `saveToBuffer()`, while image exports use a canvas. Your browser creates a temporary download link for each result.

### Source files

```
src/pages/tools/pdf-tools.astro         → Page with SEO
src/components/pdf-tools/
  PdfToolsApp.tsx                       → Main app with tab switching
  shared.tsx                            → Shared components and utilities
  tools/
    MergePdf.tsx                        → Merge tool
    SplitPdf.tsx                        → Split tool
    ExtractPages.tsx                    → Page extraction tool
    PdfToImages.tsx                     → PDF to image converter
    PdfToText.tsx                       → Text extraction tool
    PdfToWord.tsx                       → Word conversion tool
    CompressPdf.tsx                     → Compression tool
src/lib/mupdf.ts                        → MuPDF WASM singleton
```

### Switching tools

Choose a tool in the sidebar to switch operations. `PdfToolsApp.tsx` renders the selected component. All eight tools share the MuPDF instance from `mupdf.ts`.

## Privacy

Your browser processes the PDF in memory. LocalKit never uploads it.

## Technical details

- **WASM module size**: ~12MB (loaded on demand, cached by browser)
- **PDF engine**: MuPDF (the same engine behind SumatraPDF)
- **In-memory processing**: Uses `saveToBuffer()` to avoid filesystem access
- **Image output**: PNG or JPEG at configurable DPI/quality
- **Text output**: Plain text or structured HTML
- **Word output**: .docx with preserved text formatting and embedded images via the `docx` library
- **Browser support**: All modern browsers with WebAssembly support

## FAQs

### Can I merge PDFs with different page sizes?

Yes. MuPDF preserves each page's original dimensions when merging. The resulting PDF will contain pages of varying sizes, exactly as they were in the source files.

### How does PDF compression work?

MuPDF can reduce redundant data and optimize how the PDF stores its contents. If the original is already compressed, the file size may barely change.

### Is there a page limit?

There's no hard limit on page count, but very large PDFs (1000+ pages) may be slow to process due to memory constraints. For best results, work with PDFs under 200 pages.

### Can I password-protect a PDF?

Not currently. Password protection and encryption are planned for a future update.

### Does the text extraction preserve formatting?

The HTML output mode preserves basic formatting (paragraphs, headings, font styles). Plain text mode extracts raw text without formatting. Neither mode perfectly reproduces the original layout, as PDF text extraction is inherently approximate.

### How accurate is the PDF to Word conversion?

Reports and letters usually convert better than multi-column layouts. PDF fixes each item in place, while Word reflows text. The converter maps fonts to Arial, Times New Roman or Courier New and uses font size to identify headings. It also carries over embedded images, font sizes, bold and italic text. Check the layout in Word before sharing.
