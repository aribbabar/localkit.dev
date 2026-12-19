---
title: "QR Code Generator"
description: "Style a QR code, add a logo and download a PNG, SVG, WebP or JPEG."
tool: "qr-code-generator"
accent: "teal"
icon: "QrCode"
lastUpdated: 2026-12-19
order: 17
---

## Getting started

Enter a link or text and adjust the design. Scan the preview to check the result before you print or share it.

- In **Quick**, set the size, margin, error correction and shape. Changing the foreground color applies it to the dots and both parts of the corners.
- In **Customize**, choose shapes and colors separately for dots, corner frames and centers. You can upload a logo or enter a logo URL and select the arrow to load it from the image host.
- Choose PNG, SVG, WebP or JPEG beside the preview and select **Download**.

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
