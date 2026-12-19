---
title: "Image Compressor"
description: "Shrink JPEG, PNG and WebP files individually or in batches."
tool: "image-compressor"
accent: "purple"
icon: "Image"
lastUpdated: 2026-12-19
order: 2
---

## Compress images

Select still images and choose **By quality** or **By file size**. A size limit applies to each file separately. For a 200 KB upload limit, enter 200 and select KB. The compressor uses 1,000 bytes per KB and 1,000,000 per MB.

JPEG and lossy WebP use quality settings. PNG keeps its colors unless you enable palette reduction. Images keep their original dimensions unless you select **Allow smaller dimensions to meet the limit** in file size mode.

## Check the result

Compare the original on the left with the compressed version on the right. Zoom in to inspect details. Download individual results or save the smaller outputs together as a ZIP. If the output grew, keep the original unless you need the new format or metadata changes.

Processing happens in a local ImageMagick worker. Metadata removal is on by default. Use [Image Converter](/tools/image-converter/) for other formats.
