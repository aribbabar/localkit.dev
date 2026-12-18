---
title: "Image Converter"
description: "How the Image Converter works — batch convert images between formats using ImageMagick WASM."
tool: "image-converter"
accent: "purple"
icon: "Image"
lastUpdated: 2026-03-12
order: 1
---

## What It Does

The Image Converter lets you batch convert images between formats — PNG, JPG, GIF, BMP, TIFF, ICO, PSD, and more. Drop multiple files at once, pick a target format, and download all converted images individually or as a ZIP.

### Key Features

- **Batch processing** — Convert dozens of images at once
- **14 formats** — PNG, JPG, GIF, BMP, TIFF, ICO, TGA, PSD, PPM, PGM, HDR, PCX, HEIC, HEIF
- **Quality control** — Adjust output quality for lossy formats (JPG, PSD, HEIC, HEIF)

- **Size comparison** — After conversion, see original vs output size with percentage change for each file
- **Resize** — Optionally resize images during conversion (e.g. `800x600` or `50%`)
- **Strip metadata** — Remove EXIF and other metadata for privacy
- **ZIP download** — Download all converted files in a single archive

## Architecture

The converter is powered by [ImageMagick](https://imagemagick.org/), compiled to WebAssembly via [@imagemagick/magick-wasm](https://github.com/nicolo-ribaudo/magick-wasm).

### Processing Pipeline

1. **Select files** — Adding images starts a browser worker and loads ImageMagick (about 16 MB) to check the available output formats.
2. **Convert** — The worker reads and converts one image at a time. You can cancel a batch and start again.
3. **Download** — Save individual results or download a ZIP. Each result shows the original and output sizes.

### Code Structure

```
src/pages/tools/image-converter.astro   → Page with SEO
src/components/image-converter/
  ImageConverterTool.tsx                → Main React component (state and UI)
  ImageConverterTool.module.css         → Quality slider styling
src/workers/image.worker.ts            → Background conversion
src/lib/imagemagick.ts                  → WASM singleton, conversion, getImageInfo, estimateOutputSize
```

The `imagemagick.ts` library exposes a singleton loader — the WASM binary is fetched and compiled once, then reused for all subsequent operations within the session.

## Privacy & Security

All image processing happens entirely in your browser. Your images are never uploaded to any server. Files are read into memory, processed by ImageMagick WASM, and the results are generated as downloadable Blob URLs. No data leaves your device.

## Technical Details

- **WASM module size**: ~16 MB (loaded on demand, cached by browser)
- **Supported input formats**: PNG, JPG, GIF, BMP, TIFF, ICO, PSD, TGA, HEIC, HEIF, XCF, and more
- **Supported output formats**: PNG, JPG, GIF, BMP, TIFF, ICO, TGA, PSD, PPM, PGM, HDR, PCX, HEIC, HEIF
- **Batch downloads**: Powered by jszip for client-side ZIP generation
- **Browser support**: All modern browsers with WebAssembly support

## FAQs

### Is there a file size limit?

There's no hard limit, but very large images (50MB+) may cause the browser to run out of memory depending on your device. For best results, keep individual files under 30MB.

### Does conversion preserve EXIF metadata?

By default, metadata is preserved. Enable the **Strip metadata** checkbox to remove EXIF, color profiles, and all embedded metadata. If you need to inspect metadata, use the [Image Metadata](/tools/image-metadata/) tool.

### What's the difference between lossy and lossless formats?

Lossy formats (JPG, HEIC, HEIF) reduce file size by discarding some image data. Lossless formats (PNG, BMP, TIFF) preserve all data exactly. Use the quality slider to control the tradeoff for lossy formats.

### When can I see the output size?

Each result shows the actual file size after conversion. To compare settings, convert a single image first, then use the same settings on the rest of your batch.
