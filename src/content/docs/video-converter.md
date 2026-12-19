---
title: "Video Converter"
description: "Convert videos with FFmpeg in your browser and choose the format, codecs and quality."
tool: "video-converter"
accent: "blue"
icon: "VideoCamera"
lastUpdated: 2026-03-10
order: 4
---

## Getting started

To meet an upload limit, try the [Video Compressor](/tools/video-compressor/).

Choose a video and an output format. [FFmpeg](https://ffmpeg.org/) runs in your browser, so the first conversion can take longer while the browser downloads WebAssembly.

You can queue several videos and follow each file's progress. Choose an output such as MP4, WebM, AVI, MKV, MOV or OGV, then select the video and audio codecs. **Fast mode** uses faster encoder settings and still transcodes every file.

## How it works

The browser downloads the [FFmpeg WebAssembly build](https://github.com/ffmpegwasm/ffmpeg.wasm) separately because the core is about 30 MB.

1. Selecting a valid file starts the FFmpeg download from a fixed CDN version. The converter uses multiple threads when cross-origin isolation is available and a single thread otherwise.
2. The worker mounts files with `WORKERFS` where possible. Otherwise, it copies them into `MEMFS`.
3. FFmpeg transcodes each file with your format, codec, quality and audio settings. This also applies in Fast mode.
4. The worker reads the result from FFmpeg's file system and creates a temporary download link.

### Source files

```
src/pages/tools/video-converter.astro   → Page with SEO
src/components/video-converter/
  VideoConverterTool.tsx                → Main React component
src/lib/ffmpeg.ts                       → FFmpeg WASM singleton & conversion logic
```

### When FFmpeg can use multiple threads

FFmpeg WASM uses multi-threading for performance, which requires `SharedArrayBuffer`. This API is only available in [secure contexts](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/SharedArrayBuffer#security_requirements) with the proper cross-origin isolation headers (`Cross-Origin-Embedder-Policy` and `Cross-Origin-Opener-Policy`).

## Privacy

Your browser downloads FFmpeg and processes the videos in memory. The CDN receives a request for the software. Your video files stay on your device.

## Technical details

- **WASM module size**: ~30MB (loaded on demand, cached by browser)
- **Threading**: Multi-threaded via SharedArrayBuffer when cross-origin isolation is available; single-thread fallback otherwise
- **Fast mode**: always transcodes, using faster encoder settings by default
- **Supported formats**: MP4, WebM, AVI, MKV, MOV, OGV, FLV, and more
- **Video codecs**: H.264, VP8, VP9, and others
- **Audio codecs**: AAC, Opus, Vorbis, MP3
- Browsers without cross-origin isolation use the single-threaded version of FFmpeg.

## FAQs

### Why is the first conversion slow?

The FFmpeg WASM module (~30MB) needs to be downloaded and compiled on first use. Subsequent conversions in the same session are much faster since the module is already in memory. The browser also caches the runtime download.

### Why does the video converter need special browser headers?

FFmpeg uses multi-threading for performance, which requires `SharedArrayBuffer`. For security, browsers only enable this API when the page is cross-origin isolated. LocalKit sets the required headers automatically.

### Is there a file size limit?

There's no hard limit, but video processing is memory-intensive. Files over 500MB may cause issues on devices with limited RAM. For very large files, a native FFmpeg installation is recommended.

### Can I extract audio from a video?

Choose an audio output such as MP3 or OGG to save just the soundtrack.
