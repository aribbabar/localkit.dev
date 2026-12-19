---
title: "Video Compressor"
description: "Shrink videos by quality or set a maximum size per file."
tool: "video-compressor"
accent: "blue"
icon: "VideoCamera"
lastUpdated: 2026-12-19
order: 5
---

## Compress a video

Choose **Balanced** for everyday use or **By file size** for an upload limit. MP4 uses H.264 and AAC. WebM uses VP9 and Opus, with a VP8 fallback if the browser encoder runs into a memory error. Check the WebM filename for the codec used.

The first video and optional first audio track are included. Lower the resolution limit or remove audio to save more space. The resolution limit caps the shorter side and never enlarges the source.

## Size limits

Enter a limit for each file in decimal KB or MB. The estimate assumes the selected audio bitrate. FFmpeg checks duration and audio tracks, reserves space for the container and tries a lower bitrate once if necessary. A file above the limit won't be offered for download.

By quality uses a constant rate factor (CRF). Lower values retain more detail. If the new file is larger, keep your original or try stronger compression.

## Browser processing

Your browser downloads FFmpeg from jsDelivr. Files stay on your device and run one at a time. Large videos can exhaust browser memory. Cancel to stop the current job. Preview playback depends on browser codec support.

For more output formats, use [Video Converter](/tools/video-converter/).
