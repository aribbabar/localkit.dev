---
title: "Image to SVG"
description: "Trace a raster image with Potrace to create an SVG in your browser."
tool: "image-to-svg"
accent: "purple"
icon: "Sparkle"
lastUpdated: 2026-04-18
order: 3
---

## Getting started

Start with a PNG, JPG, GIF, BMP, WebP or TIFF file. Logos and illustrations with clear edges usually trace well. A photo can produce thousands of small paths and a much larger file.

Choose a preset for a logo, illustration or photo. Adjust noise filtering, corner smoothness and curve optimization while comparing the preview with the original. For a black and white result, turn off color extraction.

Use the light, dark or checkerboard background to check the edges. The side-by-side view makes it easier to spot details that disappeared during tracing.

## How it works

Your browser loads Potrace through `esm-potrace-wasm` when you start tracing.

1. The browser decodes each file with `createImageBitmap()` and draws it on a canvas to read its pixels.
2. Large images are scaled down to fit within 1024 pixels on the longest side. A smaller preview lets you try settings without retracing the full image each time.
3. Potrace turns the bitmap into paths. The browser previews the SVG using a Blob.
4. When you save, `svgtidy` removes redundant markup. Download one SVG or save multiple results in a ZIP built with `jszip`.

### Source files

```
src/pages/tools/image-to-svg.astro      → Page with SEO
src/components/image-to-svg/
  ImageToSvgTool.tsx                    → Main React component
  ImageToSvgTool.module.css             → Slider styling
  preferences.ts                        → Saved Potrace settings
src/lib/image-to-svg.ts                 → Potrace loader, image extraction, batch conversion
src/lib/svg-optimizer.ts                → Shared svgtidy download cleanup
```

The `image-to-svg.ts` library exposes the Potrace loader and the batch conversion pipeline. The WASM module is initialized once per session and then reused for later conversions. Final downloads are post-processed by the shared `svg-optimizer.ts` helper so exported SVG markup is cleaner than the raw Potrace output.

## Privacy

Your browser reads the images from disk and traces them in memory. The files stay on your device.

## Technical details

- **Tracing engine**: Potrace via WebAssembly
- **Download post-processing**: svgtidy via WebAssembly
- **Input formats**: PNG, JPG, GIF, BMP, WebP, TIFF
- **Output format**: SVG
- **Large image handling**: Final conversions may be resized to a maximum dimension of 1024px before tracing, while live preview uses a smaller bitmap for responsiveness
- **Preference storage**: Potrace settings are saved in `localStorage`
- **Batch downloads**: Powered by `jszip`
- **Browser support**: Modern browsers with WebAssembly support

## FAQs

### Does it keep the original colors?

Yes. Leave **Extract colors** enabled if you want the tool to preserve color regions from the original image. You can then use **Color Levels** and **Color Algorithm** to decide how much color detail to keep.

If you want a simpler black and white result, turn **Extract colors** off.

### Why does my SVG look simpler than the source image?

SVG vectorization is not a pixel perfect copy. The tracing step tries to rebuild the image as shapes and curves, which means tiny details, texture, and noise may be simplified or removed. That is usually what you want, but it can make photographic images look different from the original.

### Why is my SVG file so large?

This usually happens when the source image has too much detail, too many colors, or a noisy background. Photos are the most common example. Lowering **Color Levels**, increasing **Noise Filter**, or disabling **Extract colors** can produce a much cleaner file.

### What kinds of images work best?

Simple artwork usually gives the best results. Logos, flat illustrations, icons, and drawings with strong edges tend to convert cleanly. Photos can still work, but they often create dense SVGs with lots of paths.

### Why does the tool resize large images before tracing?

That is a practical limit to keep the browser-side Potrace runtime stable. Extremely large bitmaps can use a lot of memory, so the tool scales them down before tracing. This keeps conversions more reliable, especially on lower-memory devices.
