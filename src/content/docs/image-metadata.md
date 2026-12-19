---
title: "Image Metadata"
description: "Check photos for GPS coordinates and camera details, then download copies without the original metadata."
tool: "image-metadata"
accent: "purple"
icon: "FileMagnifyingGlass"
lastUpdated: 2026-03-10
order: 2
---

## Check a photo before sharing it

Look for **GPS** beside each filename. Select an image to see available details such as location, camera, serial number, date and author. Choose **Location** for coordinates, or search the table by field name or value. You can copy any displayed value.

**Export original JSON** saves the metadata the tool read, including any coordinates. Keep this file private.

## Download clean copies

**Remove metadata** downloads a copy of the selected image. **Clean all & download ZIP** saves the batch and skips files that failed. The originals stay on your device.

- JPEG, PNG and WebP files normally keep their encoded image data and color profiles. The tool uses [metadata-remover](https://www.npmjs.com/package/metadata-remover) to remove standard metadata blocks such as EXIF and XMP.
- When a photo relies on EXIF orientation, the browser redraws it to preserve its appearance. JPEG is re-encoded at 95% quality. Other redrawn images are saved as PNG.
- For other formats, export depends on your browser's ability to decode the image. PNG export saves a single frame.

Review the copy before sharing. A street sign or address visible in the picture will still be visible.

## Which files can I inspect?

[exifr](https://github.com/MikeKovarik/exifr) reads JPEG, PNG, TIFF and HEIF metadata. [ExifReader](https://github.com/mattiasw/ExifReader) reads WebP. Some files can be inspected even when your browser cannot display them. An empty table means the reader found no readable fields. It cannot rule out data in unsupported tags.
