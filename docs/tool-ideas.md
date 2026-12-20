# LocalKit tool ideas

Research notes from December 2026. The checklists group ideas by suggested development order. The links show specific user needs. Demand estimates are qualitative, and monthly search volumes are unverified.

## Top three picks

1. **Image Size Compressor** reuses the image converter to solve a common upload problem.
2. **Image to Text** brings scanned documents and screenshots into the existing Info Redactor workflow.
3. **CSV Diff** expands LocalKit into spreadsheet work where people may be reluctant to upload company data.

## Phase 1. Build on existing tools

- [ ] **Image Size Compressor** (`/tools/image-compressor`, low effort). Accept a maximum size in KB and optional pixel dimensions. Find the highest quality that fits, verify the result and support batches. See [application photo upload problems](https://www.reddit.com/r/JEENEETards/comments/17uec4f) and [a form with minimum and maximum sizes](https://udhdonline.bihar.gov.in/user/register).
- [ ] **QR Code Scanner** (`/tools/qr-code-scanner`, low effort). Decode pasted screenshots, uploaded images or camera input. Preview links, Wi-Fi details and contacts before taking action. See [scanning from a gallery](https://www.reddit.com/r/AndroidQuestions/comments/1rcm7cq/how_to_scan_qr_code_from_image_in_gallery/) and [reading a code on the same phone](https://www.reddit.com/r/NoStupidQuestions/comments/1b9t42v).
- [ ] **Image to PDF** (low effort). Reorder photos, receipts and scans and combine them into one PDF.
- [x] **JSON Diff & Viewer** (`/tools/json-diff-viewer`). Compare API responses while ignoring whitespace and object key order. See [finding differences between JSON files](https://stackoverflow.com/questions/32630692/json-file-comparison-shell-find-differences).
- [x] **Text Diff** (`/tools/text-diff`). Highlight changes in documents, configuration files and code.
- [ ] **Video Size Compressor** (`/tools/video-compressor`, medium effort). Use FFmpeg to calculate bitrate from a target size, adjust resolution or audio and verify the output. Warn when quality or memory limits make the target impractical. See [fitting a clip under 10 MB](https://www.reddit.com/r/discordapp/comments/1haujp2/plz_help_me_find_a_good_video_compressor/) and [a DIY FFmpeg workflow](https://www.reddit.com/r/discordapp/comments/1l9q4wq).

## Phase 2. Work with sensitive files locally

- [ ] **Image to Text / OCR** (`/tools/image-to-text`, medium effort). Extract text from pasted screenshots, selected regions, photos and rendered PDF pages. Evaluate Tesseract.js and offer copy, download and handoff to Info Redactor. See [free OCR requests](https://www.reddit.com/r/software/comments/1ws85h6/looking_for_the_best_free_ocr_tool/) and [local OCR for photographed pages](https://www.reddit.com/r/software/comments/1yc9582/looking_for_local_opensource_ocr_software_for/).
- [ ] **PDF Redactor** (`/tools/pdf-redactor`, high effort). Combine manual selections with suggested matches for review. Before release, test exported copies for recoverable text, embedded content and metadata. See [why covering text can fail](https://www.reddit.com/r/Acrobat/comments/1srjqa4/free_pdf_editor_that_actually_redacts_text_free/) and [sharing sensitive documents by email](https://www.reddit.com/r/ITSupport/comments/1x8srzw/what_program_to_blur_out_sensitive_information_in/).
- [ ] **CSV & Spreadsheet Diff** (`/tools/csv-diff`, medium effort). Match rows by a chosen ID even when order changes. Highlight added, removed and modified records and export differences. Start with CSV and consider Excel later. See [exporting differences](https://www.reddit.com/r/PowerShell/comments/yl5nsx), [comparing prices by ID](https://www.reddit.com/r/excel/comments/1dp87jn) and [highlighting changed cells](https://www.reddit.com/r/excel/comments/1cnf710).
- [ ] **Screenshot Redactor** (medium effort). Use OCR to suggest sensitive regions, let users adjust selections and export an image with those pixels removed.
- [ ] **CSV Cleaner**. Remove duplicates, trim whitespace, normalize dates and flag malformed rows.

## Phase 3. Local AI and document processing

Evaluate model download size, memory use and device compatibility before committing to these features.

- [ ] **Audio Transcriber** (high effort). Transcribe recordings or audio extracted from video on the user's device.
- [ ] **Background Remover**. Isolate subjects and export transparent images.
- [ ] **Document Scanner**. Crop, straighten, enhance and combine photographed pages.
- [ ] **Searchable PDF Generator**. Add a selectable OCR text layer to scanned pages. See [making a scanned PDF searchable](https://superuser.com/questions/1676052/how-to-make-a-scanned-pdf-text-selectable-using-ghostscript-and-gsview).

## Other ideas to validate

- [ ] **PDF Page Organizer**. Reorder, rotate, insert and delete pages visually.
- [ ] **File Hash Checker**. Calculate and verify SHA-256 checksums.
- [ ] **JWT Decoder**. Inspect headers, payloads and expiration dates locally.
- [ ] **Audio Converter**. Convert, trim and extract audio with FFmpeg.
- [ ] **Synthetic Test Data Generator**. Generate fictional names, addresses and structured datasets.
- [ ] **Base64 Encoder & Decoder**. Convert text, images and files.
- [ ] **Local Screen Recorder**. Record a tab or screen and export locally.

## Discovery and connections

Reuse shared processing code. Consider dedicated pages for image resizing, HEIC to JPG, PNG to WebP and passport photo resizing where tailored defaults and instructions help users.

Keep transfers between tools on the device. Useful connections include:

- Image to Text → Info Redactor
- PDF to Images → Image Size Compressor
- Screenshot Redactor → Image Converter
- Video Converter → Audio Transcriber
- CSV Cleaner → CSV Diff
