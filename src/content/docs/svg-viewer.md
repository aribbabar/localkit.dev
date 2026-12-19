---
title: "SVG Viewer"
description: "Learn how to preview SVG markup, check a viewBox, troubleshoot missing artwork and save your edits."
tool: "svg-viewer"
accent: "cyan"
icon: "Eye"
lastUpdated: 2026-12-19
order: 3
---

## Preview an SVG file

Drop an SVG onto the [viewer](/tools/svg-viewer/), select **Open file**, or paste markup into the editor. **Paste SVG** reads the clipboard when your browser allows it. If you want to try the controls first, load the animated sample or paste this circle.

```xml
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="96" height="96">
  <circle cx="12" cy="12" r="10" fill="#0d9488" />
</svg>
```

Change the radius (`r`) from 10 to 6. The circle shrinks, but the image still occupies the same 96 by 96 pixels. The `viewBox` sets the drawing coordinates, while `width` and `height` set the image dimensions.

## Inspect the drawing

- Switch between light, dark and checkerboard backgrounds to distinguish a white fill from transparency.
- Use **Fit** to see the whole drawing or select the zoom percentage to return to 100%. Zoom in and drag to pan, or open the preview in fullscreen. These controls leave the SVG unchanged.
- Check the declared dimensions, `viewBox` and current file size below the preview.
- Look for the **Animated** badge when the markup contains animation elements or CSS animation rules. The browser handles playback.

## Fix common preview problems

### Invalid SVG markup

Check for an unclosed element, a missing quote around an attribute or a literal ampersand that should be written as `&amp;`. Paste just the SVG document, without Markdown code fences or surrounding HTML.

### Missing or clipped shapes

Check the drawing bounds. In the example above, changing `cx` to 24 moves the center of the circle to the right edge. Move it back to 12 to see the complete circle.

### Different colors or text

The preview displays a standalone image. Styles inherited from a surrounding web page may be absent. Try specifying the fill, stroke and font directly in the SVG.

## Copy or download

Copy the edited markup or download it with the original filename. Pasted markup and the sample download as `image.svg`. **Clear** removes the current code and preview. The viewer checks XML syntax with DOMParser and displays a local Blob URL in an image element. Downloading preserves your source markup, including any scripts or references it contains. The viewer does not sanitize it.

To reduce file size, run the saved file through the [SVG Optimizer](/tools/svg-optimizer/) and compare the result with the original.
