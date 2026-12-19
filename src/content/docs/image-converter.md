---
title: "Image Converter"
description: "Convert and resize a batch of images, then save the results individually or as a ZIP."
tool: "image-converter"
accent: "purple"
icon: "Image"
lastUpdated: 2026-03-12
order: 1
---

## Getting started

To meet an upload limit, try the [Image Compressor](/tools/image-compressor/).

Drop your images into the converter and choose an output format. You can save individual files or download the whole batch as a ZIP.

- Check the format menu after adding files. Options depend on the browser build of ImageMagick and can include PNG, JPG, GIF, BMP, TIFF, ICO, TGA, PSD, PPM, PGM, HDR, PCX, HEIC and HEIF.
- Set a size such as `800x600` or `50%`. For lossy output, you can also adjust the quality.
- Select **Strip metadata** to remove details such as EXIF tags.
- Compare the original and converted sizes for each file before downloading.

## How it works

The converter is powered by [ImageMagick](https://imagemagick.org/), compiled to WebAssembly via [@imagemagick/magick-wasm](https://github.com/dlemstra/magick-wasm).

A browser worker checks the available output formats and converts one image at a time. You can cancel a batch and start again.

### Source files

```
src/pages/tools/image-converter.astro   → Page with SEO
src/components/image-converter/
  ImageConverterTool.tsx                → Main React component (state and UI)
  ImageConverterTool.module.css         → Quality slider styling
src/workers/image.worker.ts            → Background conversion
src/lib/imagemagick.ts                  → WASM singleton, conversion, getImageInfo, estimateOutputSize
```

The loader in `imagemagick.ts` reuses the compiled WASM module for later conversions in the same session.

## Privacy

ImageMagick processes the files in your browser. The download links point to temporary copies in memory.

## Technical details

- **WASM module size**: ~16 MB (loaded on demand, cached by browser)
- **Supported input formats**: PNG, JPG, GIF, BMP, TIFF, ICO, PSD, TGA, HEIC, HEIF, XCF, and more
- **Supported output formats**: PNG, JPG, GIF, BMP, TIFF, ICO, TGA, PSD, PPM, PGM, HDR, PCX, HEIC, HEIF
- **Batch downloads**: Powered by jszip for client-side ZIP generation
- **Browser support**: All modern browsers with WebAssembly support

## FAQs

### Is there a file size limit?

There's no hard limit, but very large images (50MB+) may cause the browser to run out of memory depending on your device. For best results, keep individual files under 30MB.

### Does conversion preserve EXIF metadata?

Check **Strip metadata** before converting. Turn it on to remove EXIF tags and color profiles. If you leave it off, the output format determines which fields can carry over. You can check the result with [Image Metadata](/tools/image-metadata/).

### What's the difference between lossy and lossless formats?

Lossy formats (JPG, HEIC, HEIF) reduce file size by discarding some image data. Lossless formats (PNG, BMP, TIFF) preserve all data exactly. Use the quality slider to control the tradeoff for lossy formats.

### When can I see the output size?

Each result shows the actual file size after conversion. To compare settings, convert a single image first, then use the same settings on the rest of your batch.
