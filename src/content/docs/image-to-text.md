---
title: "Image to Text"
description: "Copy printed text from screenshots, photos and scanned PDFs using local OCR."
tool: "image-to-text"
accent: "purple"
icon: "Scan"
lastUpdated: 2026-12-19
order: 4
---

Choose the language printed on your page, then paste a screenshot or drop PNG, JPEG, WebP or BMP images or an unlocked PDF. Text extraction starts automatically. You can review the first page while the rest run. Select another page in the strip below the controls to switch between results. On smaller screens, use **Text** and **Image** to compare the two views.

Cancel to stop processing. **Extract remaining** resumes the unfinished pages. **Extract again** reads just the selected page with your current settings. If you edited that page, the tool asks before replacing your changes.

## Improve recognition

Use **Document** for printed pages, **Text block** for a paragraph or receipt and **Sparse text** for scattered labels. Rotate sideways pages before reading them. Use **Crop edges (%)** to trim a percentage from each original edge. Try grayscale or extra contrast for uneven lighting, inversion for light text on dark backgrounds and upscaling for small type. Run extraction again after changing settings.

## Review and save

Orange highlights link uncertain words in the source and extracted text. **Review words** selects the first one. Type a correction, choose **Verify** to keep the word, or skip to the next one. **Show all words** adds boxes to the other recognized words. Confidence is an estimate. Check amounts, names and dates even when confidence is high. Handwriting, glare and complex tables can produce incorrect or empty results.

Edit the text before copying or saving it. Combined text separates completed items with a blank line. ZIP downloads contain a text file per completed image or page. Save your work before clearing files or leaving the page.

## Local processing

Your browser downloads Tesseract.js and the chosen language from LocalKit on demand. It can cache language data for reuse. Files and results stay on your device. Large files can still use substantial memory during decoding. On a phone, try smaller batches or lower-resolution images.
