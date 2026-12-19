---
title: "QR Code Generator"
description: "Style a QR code, add a logo and download a PNG, SVG, WebP or JPEG."
tool: "qr-code-generator"
accent: "teal"
icon: "QrCode"
lastUpdated: 2026-05-03
order: 17
---

## Getting started

Enter a link or text and adjust the design. Scan the preview to check the result before you print or share it.

- Adjust the dots, corners, colors, shape, size and margin. You can also change the error correction level.
- Choose a local image or enter a logo URL. A remote logo requires a request to the image host.
- Pick PNG, SVG, WebP or JPEG for the download.

Your browser remembers the style and export settings. Reset restores the sample content and default settings.

## How it works

The tool checks your saved style preferences and uses `qr-code-styling` to draw an SVG preview. When you download the code, the library exports it in the format you selected.

### Source files

```
src/pages/tools/qr-code-generator.astro          -> Page with SEO metadata
src/components/qr-code-generator/
  QrCodeGeneratorApp.tsx                         -> Main React component
  preferences.ts                                 -> Local storage defaults and sanitization
tests/qr-code-generator-preferences.test.ts      -> Preference behavior tests
```

## Privacy

The QR content stays in your browser and is left out of saved preferences. The browser can remember a remote logo URL along with your style and export settings. Local logo files last only for the current session.

## Technical details

- **Dependency**: `qr-code-styling`
- **Persistence**: `localStorage`
- **Preview type**: SVG
- **Export formats**: PNG, SVG, WebP, JPEG
- **Browser support**: Modern browsers with dynamic imports, Blob URLs, and standard DOM APIs
