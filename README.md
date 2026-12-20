# localkit.dev

A suite of powerful, privacy-first developer and utility tools that run entirely in your browser.

## Overview

localkit.dev is a collection of essential tools built with Astro and React. What makes localkit.dev special is that **all processing happens locally on your device**. By leveraging WebAssembly (WASM) and in-browser machine learning, powerful utilities like video conversion, image manipulation, and PDF processing run directly in your browser without ever uploading your sensitive data to a remote server.

## Features

- **Privacy First**: Zero server uploads. Your files never leave your device.
- **Offline Capable**: Once loaded, tools can function without an active internet connection.
- **Lightning Fast**: Utilizing WebAssembly for near-native performance directly in your browser.
- **Comprehensive Toolset**: A wide range of utilities for developers, designers, and everyday users.

## Available Tools

- **Audio to Text** transcribes recordings with Whisper and exports edited text, JSON or timed subtitles.
- **Code Formatter**: Format your code quickly and securely using Prettier and Clang-Format (via WASM).
- **Image Converter**: Convert between various image formats utilizing ImageMagick WASM.
- **Info Redactor**: Redact sensitive information from text and documents using in-browser NLP and Transformers.js.
- **Markdown Preview**: Real-time markdown rendering and preview.
- **Path Converter**: Easily convert file paths between different operating system formats (e.g., Windows to Unix).
- **PDF Tools**: A comprehensive suite of PDF utilities powered by MuPDF WASM:
  - Compress PDF
  - Extract Pages
  - Merge PDFs
  - Convert PDF to Images
  - Extract Text from PDF
  - Split PDF
- **SVG Viewer**: View, inspect, and interact with SVG files.
- **Video Converter**: Convert and process videos directly in the browser using FFmpeg WASM.

## Tech Stack

- **Framework**: [Astro](https://astro.build/)
- **UI Library**: [React](https://react.dev/)
- **Styling**: CSS Modules and CSS custom properties
- **WASM & Processing Libraries**:
  - `@ffmpeg/ffmpeg` (Video Processing)
  - `@imagemagick/magick-wasm` (Image Processing)
  - `mupdf` (PDF Processing)
  - `@wasm-fmt/clang-format` & `prettier` (Code Formatting)
- **Machine Learning**: `@huggingface/transformers` & `compromise` (In-browser ML & NLP)

## Getting Started

### Prerequisites

- Node.js (version 18 or higher recommended).

### Installation

1. Clone the repository and navigate to the project directory.
2. Install dependencies:
   ```bash
   npm install
   ```

### Running Locally

The first `npm run dev` or `npm run build` downloads three pinned Whisper models from Hugging Face (about 380 MB total) into the ignored `public/whisper/` folder. Subsequent runs reuse those files. Browsers only fetch the selected model from LocalKit. The production build splits large binaries for static hosting, so deploy the complete `dist/` directory.

Start the Astro development server:

```bash
npm run dev
```

Open your browser and navigate to `http://localhost:4321` (or the port provided in your terminal).

## Testing

Run the checks with Node 24 after installing dependencies.

```bash
npm run check
npm test
npm run build
npx playwright install chromium
npm run test:e2e
```

The browser tests start Astro preview on port 4388 and use the current production build. They check hydration, mobile layout, worker processing and an initial JavaScript budget of 110 KiB per tool (gzip). Set `CHROMIUM_PATH` to use an existing Chromium executable.

Run `npm run test:model` before the browser tests to include the optional BERT integration. The first run downloads the quantized model (about 109 MB) from Hugging Face. The browser test streams it from the local cache. The FFmpeg test uses the matching installed core files in place of the CDN.

## License

LocalKit's code and documentation are available under the [MIT License](LICENSE).
You can use, modify, share, and sell the software, including in commercial projects.
Keep the copyright and permission notices in all copies or substantial portions of the software.

Third-party dependencies retain their own licenses. See [TRADEMARK.md](TRADEMARK.md) for rules on using the LocalKit name and logo.
