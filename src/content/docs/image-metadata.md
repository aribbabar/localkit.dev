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

A photo can reveal where and when you took it. Open the image and look for **Contains GPS data**. Expand the location category to check the coordinates. You can also search the fields for a camera model, timestamp or author.

For a batch, select each file to see its details. You can download a clean copy of one image or save the batch as a ZIP. The original files stay on your device.

## What happens when I strip metadata?

The browser draws the decoded image on a canvas and saves a new file without copying the original metadata. A photo named `beach.jpg` becomes `beach_clean.jpg`.

- JPEG files are encoded again at a quality setting of 0.95. You may notice a small change in quality or file size.
- Other images that your browser can decode are saved as PNG. The output can be larger than the original.

Check the downloaded image before sharing it. Removing GPS coordinates won't hide a street sign or address visible in the photo.

### Can I edit individual fields?

You can change some values in the preview. **Export JSON** saves the original metadata, including any GPS coordinates. The clean image download strips the metadata. Neither download includes your preview edits.

### Which files can I inspect?

The tool uses [exifr](https://github.com/MikeKovarik/exifr) to read metadata such as EXIF, GPS, IPTC, XMP and ICC profiles from formats including JPEG, TIFF, PNG, HEIC and WebP. Reading metadata and decoding pixels are separate steps. You may be able to inspect a file even if your browser can't export a clean copy.

## Where to find the code

The page lives in `src/pages/tools/image-metadata.astro`. The table and batch controls are in `src/components/image-metadata/ImageMetadataTool.tsx`. The parsing and canvas export functions are in `src/lib/image-metadata.ts`.
