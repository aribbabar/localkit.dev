---
title: "Image Redactor"
description: "Cover faces and private details in photos and screenshots before sharing a copy."
tool: "image-redactor"
accent: "indigo"
icon: "Eye"
lastUpdated: 2026-12-20
order: 24
---

## Cover private details

1. Open a PNG, JPEG or WebP image, or paste a screenshot. The editor accepts up to 32 megapixels and 16,384 pixels per side. Animated files become a still image.
2. Drag across a detail with **Draw**. Leave a margin around it. **Select** lets you move a mask or drag its corners. Zoom in and use **Pan** to check the edges.
3. On small screens, open **Settings, scan & download**. Choose a mask to change its color or effect. Choose **Draw** to set the style for new manual masks.
4. Hold **Hold for original** to compare. Check every enabled mask and download the copy. Open it and verify the result and filename before sharing.

Use solid fill for private details. Blur and pixelation may leave information recognizable. PNG preserves sharp edges and transparency. JPEG fills transparent areas with white. JPEG and WebP offer adjustable quality. The browser renders a new file at the original oriented dimensions without copying source metadata or editable layers.

## Scan an image

Select faces, personal information, or both. Add comma-separated keywords for exact words or phrases and choose the text language. **Scan image** adds black masks. Use the checkboxes to exclude individual results or whole groups. Scanning again keeps existing edits. Undo reverses a scan in one step.

Check for small, turned or partially hidden faces. OCR can misread text, especially handwriting and low-contrast labels. Personal information detection works best in English. Check names, phone numbers, addresses and account details manually even if the scan finds nothing.

## Keyboard controls

Use D for Draw, V for Select and H for Pan. **Add mask** places a rectangle in the center. Select a mask in the list, move it with arrow keys, resize with Shift and arrows, or press Delete. Use Ctrl or Command with Z to undo and Shift with Z to redo.

## Common questions

### Does the image leave my device?

The browser loads the face model and OCR files from LocalKit when needed. Images and recognized text stay in your browser. Remove the image to clear the editor.

### Can I redact a document?

Use [Info Redactor](/tools/info-redactor/) for PDFs, plain text and Markdown.
