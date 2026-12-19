---
title: "Image to SVG"
description: "Trace an image with VTracer or Potrace to create an SVG in your browser."
tool: "image-to-svg"
accent: "purple"
icon: "Sparkle"
lastUpdated: 2026-12-19
order: 3
---

Drop one image or a batch. Tracing starts in your browser. Choose **Color** for VTracer or **Black & white** for Potrace. PNG, JPEG, WebP, AVIF, BMP, GIF and TIFF support depends on your browser's image decoder. Animated images produce a still SVG.

## Adjust the trace

- **Logo** works well for flat shapes and lettering. Try **Illustration** for artwork or **Photo** for a stylized photograph. Changing presets resets detail, smoothness and the color target.
- Raise **Detail** to retain smaller shapes. Raise **Smoothness** to soften corners.
- Leave **Colors** on Auto or choose a target palette size. The final count can vary.
- **Remove background** clears similar pixels connected to the edges when at least three corners share a solid color. It keeps enclosed areas. Gradients and partially transparent pixels may become solid shapes.

## Review and download

Use **Compare** to drag between the original and the SVG. Zoom and background controls affect only the preview. A draft may appear while the full trace finishes. **Download SVG** saves the finished preview. **Download ZIP** includes all successful results with the same settings.

Drafts use up to 512 pixels on the long edge. Final traces use up to 1024 pixels, or 1536 for Logo and Illustration above 80 detail. SVGs up to 1 MiB get a brief optimization pass. The tool keeps the smaller result.

Your browser remembers settings locally. **Reset** restores the defaults.
