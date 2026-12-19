---
title: "QR Code Scanner"
description: "Scan a QR code from a screenshot, image or camera and inspect the result."
tool: "qr-code-scanner"
accent: "teal"
icon: "Scan"
lastUpdated: 2026-12-19
order: 18
---

## Scan an image

Drop a PNG, JPEG, WebP or BMP file onto the scanner, choose **Browse images**, or paste a screenshot. The scanner reads one code at a time. If it misses a code, crop the image around it and leave a clear margin on all four sides.

## Use your camera

Choose **Camera**, then **Start camera** and grant browser access. Center the code in the frame. Use **Switch camera** if another camera is available. The camera stops after a successful scan, when you leave the scanner or when you hide the tab.

Camera access requires HTTPS or localhost. If access is blocked, check your site permissions or use an image instead.

## Inspect the result

Check the full address before opening a link. When the original QR text differs from the displayed value, it appears under **Raw text**. For Wi-Fi codes, **Reveal password** shows the password in both places. **Copy password** copies just the password. **Copy raw text** copies the original code, including the password even when masked.

Images and camera frames stay on your device. LocalKit keeps no scan history. Opening a link or map sends you to an external site.

To make a code, use the [QR Code Generator](/tools/qr-code-generator/).
