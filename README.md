# <img src="public/favicon.svg" height="36" alt=""> LocalKit

LocalKit runs file conversions, transcription, redaction and other everyday tasks in your browser. Your files and text stay on your device.

[Browse all tools](https://localkit.dev/#tools) · [Read the docs](https://localkit.dev/docs/)

## What you can do

- **Images and SVG** — Convert HEIC photos to JPEG, remove backgrounds, extract text, redact faces or turn an image into an SVG.
- **PDFs** — Merge, split or compress PDFs, assemble images into a PDF or export a document to Word.
- **Audio and video** — Transcribe recordings with Whisper, export subtitles or convert and compress videos.
- **Spreadsheets and data** — Clean, validate, compare and anonymize CSV files, convert Excel to CSV or export rows as JSON or SQL.
- **Text and code** — Format code, compare JSON, preview Markdown, convert HTML to Markdown or redact personal information.
- **Everyday tools** — Generate passwords, scan and create QR codes or calculate pay.

The [tool catalog](src/data/tools.ts) lists every tool and its route.

## Local processing and network access

Astro builds static pages. React powers the interactive tools, and web workers run heavier tasks in the background. WebAssembly lets libraries such as ImageMagick, MuPDF and FFmpeg process files locally.

Some tools need a connection to download code or models. For example, the video tools fetch FFmpeg from jsDelivr, and Info Redactor can download an optional detection model. If you enable remote images in Markdown Preview, your browser contacts the image hosts. Offline availability depends on which assets your browser has cached.

## Run locally

Use the latest **Node.js 24 LTS** patch and npm to match [CI](.github/workflows/checks.yml). From the repository root, run

```bash
npm ci
npm run dev
```

Open [localhost:4321](http://localhost:4321) or the address printed by Astro.

The first dev server start or production build downloads three Whisper models and the ORMBG background removal model from Hugging Face (about 400 MiB total). The [download script](scripts/whisper.mjs) pins the revisions and reuses existing files in `public/whisper/` and `public/models/`. Astro also copies OCR and vision assets from npm packages into `public/ocr/` and `public/vision/`. Git ignores these generated directories.

## Build and test

```bash
npm run check
npm test
npm run build
npx playwright install chromium
npm run test:e2e
npm run screenshots
```

- Playwright starts a preview of the current build on port 4388. Set `CHROMIUM_PATH` to use an existing Chromium executable. The tests cover hydration, mobile layouts, worker processing and initial JavaScript size.
- To include the optional BERT browser test, run `npm run test:model` before `npm run test:e2e`. The first run downloads about 109 MB from Hugging Face.
- Open `review/final/index.html` to review screenshots of both themes at four viewport widths.

Use `npm run preview` to inspect the production build locally. Deploy the entire `dist/` directory. The [build script](scripts/split-assets.mjs) splits large model and WebAssembly files into numbered parts for static hosting. The browser needs both the manifests and the parts.

## License

LocalKit's code and documentation are available under the [MIT License](LICENSE).
You can use, modify, share, and sell the software, including in commercial projects.
Keep the copyright and permission notices in all copies or substantial portions of the software.

Third-party dependencies retain their own licenses. See [TRADEMARK.md](TRADEMARK.md) for rules on using the LocalKit name and logo.
