interface Tool {
  slug: string;
  title: string;
  description: string;
  category: "image" | "video" | "document" | "security" | "tool" | "data";
  icon: string;
  accentColor: string;
  socialDescription?: string;
  socialTitle?: string;
  searchTitle?: string;
  socialCategory?: string;
  socialAccent?: string;
}
const catalog: Tool[] = [
  {
    slug: "compress-pdf",
    title: "Compress PDF",
    description: "Reduce PDF file size and compare the results before saving.",
    category: "document",
    icon: "ArrowsInSimple",
    accentColor: "red",
  },
  {
    slug: "pdf-to-word",
    title: "PDF to Word",
    description: "Turn a PDF or selected pages into an editable Word document.",
    category: "document",
    icon: "FileCode",
    accentColor: "blue",
  },
  {
    title: "Image to Text",
    description:
      "Extract editable text from screenshots, photos and scanned PDFs with local OCR.",
    icon: "Scan",
    accentColor: "purple",
    category: "image",
    slug: "image-to-text",
  },
  {
    title: "Image Collage Maker",
    description:
      "Auto-arrange multiple images into one balanced collage with divider edits and local export.",
    icon: "SquaresFour",
    accentColor: "purple",
    category: "image",
    slug: "image-collage-maker",
  },
  {
    title: "Image Converter",
    description:
      "Batch convert images between PNG, JPG, GIF, BMP, TIFF, and more formats.",
    icon: "Image",
    accentColor: "purple",
    category: "image",
    slug: "image-converter",
  },
  {
    title: "Background Remover",
    description:
      "Remove photo backgrounds with AI in your browser and save a transparent PNG.",
    icon: "Sparkle",
    accentColor: "purple",
    category: "image",
    slug: "background-remover",
  },
  {
    title: "Image Compressor",
    description:
      "Compress JPEG, PNG and WebP images by quality or file size in your browser.",
    icon: "Image",
    accentColor: "purple",
    category: "image",
    slug: "image-compressor",
  },
  {
    title: "Audio to Text",
    description:
      "Transcribe speech from audio and video, edit the transcript and download subtitles.",
    icon: "Waveform",
    accentColor: "blue",
    category: "video",
    slug: "audio-to-text",
  },
  {
    title: "Video Converter",
    description:
      "Batch convert videos between MP4, WebM, AVI, MKV, MOV, and more using FFmpeg.",
    icon: "VideoCamera",
    accentColor: "blue",
    category: "video",
    slug: "video-converter",
  },
  {
    title: "Video Compressor",
    description:
      "Compress videos to MP4 or WebM with a quality preset or a file size limit.",
    icon: "VideoCamera",
    accentColor: "blue",
    category: "video",
    slug: "video-compressor",
  },
  {
    title: "PDF Tools",
    description:
      "Merge, split, compress, extract pages, and convert PDFs to images or text.",
    icon: "FilePdf",
    accentColor: "red",
    category: "document",
    slug: "pdf-tools",
  },
  {
    title: "Images to PDF",
    description:
      "Convert an image to PDF or combine several JPG, PNG, WebP or BMP files into one document.",
    icon: "FilePdf",
    accentColor: "red",
    category: "document",
    slug: "images-to-pdf",
  },
  {
    title: "Info Redactor",
    description:
      "Find and redact sensitive details in PDFs, text and Markdown files.",
    icon: "ShieldCheck",
    accentColor: "indigo",
    category: "security",
    slug: "info-redactor",
  },
  {
    title: "Image Redactor",
    description:
      "Hide faces, personal details and custom text in photos and screenshots.",
    icon: "Eye",
    accentColor: "indigo",
    category: "image",
    slug: "image-redactor",
  },
  {
    title: "Path Converter",
    description:
      "Convert file paths between forward slashes and backslashes instantly.",
    icon: "ArrowsLeftRight",
    accentColor: "teal",
    category: "tool",
    slug: "path-converter",
  },
  {
    title: "Title Formatter",
    description:
      "Format titles as title case, sentence case, uppercase, lowercase, alt case, or toggle case.",
    icon: "TextT",
    accentColor: "teal",
    category: "tool",
    slug: "title-formatter",
    socialDescription: "Change title capitalization and format text locally.",
    socialCategory: "Text",
  },
  {
    title: "Pay Calculator",
    description:
      "Convert hourly and annual pay, compare two offers, and save your schedule assumptions locally.",
    icon: "Calculator",
    accentColor: "teal",
    category: "tool",
    slug: "pay-calculator",
    socialDescription:
      "Convert hourly and annual pay, compare two compensation scenarios, and save your schedule assumptions locally.",
  },
  {
    title: "QR Code Generator",
    description:
      "Create styled QR codes with colors, logos, saved preferences, and browser-only downloads.",
    icon: "QrCode",
    accentColor: "teal",
    category: "tool",
    slug: "qr-code-generator",
    socialDescription: "Create and customize QR codes in your browser.",
    socialCategory: "Tools",
  },
  {
    title: "QR Code Scanner",
    description:
      "Scan a QR code from an image, screenshot or camera and inspect its contents locally.",
    icon: "Scan",
    accentColor: "teal",
    category: "tool",
    slug: "qr-code-scanner",
    socialCategory: "Tools",
  },
  {
    title: "SVG Viewer",
    description:
      "Open an SVG file or paste code to preview, zoom, pan and edit it locally.",
    icon: "Eye",
    accentColor: "cyan",
    category: "image",
    slug: "svg-viewer",
  },
  {
    title: "SVG Optimizer",
    description:
      "Optimize SVG files with svgtidy to strip redundant markup, metadata, and hidden nodes.",
    icon: "ArrowsInSimple",
    accentColor: "cyan",
    category: "image",
    slug: "svg-optimizer",
  },
  {
    title: "Code Formatter",
    description:
      "Format JavaScript, TypeScript, HTML, CSS, C++, Java, C# and more.",
    icon: "Code",
    accentColor: "teal",
    category: "tool",
    slug: "code-formatter",
  },
  {
    title: "JSON Diff & Viewer",
    description:
      "Compare JSON files, explore nested data and export a JSON Patch.",
    icon: "BracketsCurly",
    accentColor: "teal",
    category: "tool",
    slug: "json-diff-viewer",
  },
  {
    title: "Text Diff",
    description:
      "Compare text and code, highlight changed words and export a unified patch.",
    icon: "GitDiff",
    accentColor: "teal",
    category: "tool",
    slug: "text-diff",
  },
  {
    title: "Image Metadata",
    description:
      "Check photos for GPS coordinates and remove metadata before sharing.",
    icon: "FileMagnifyingGlass",
    accentColor: "purple",
    category: "image",
    slug: "image-metadata",
  },
  {
    title: "Markdown Preview",
    description: "Real-time Markdown render and preview with full GFM support.",
    icon: "BookOpen",
    accentColor: "cyan",
    category: "document",
    slug: "markdown-preview",
  },
  {
    title: "Paragraph Generator",
    description:
      "Generate lorem ipsum or realistic fake paragraphs with saved local preferences.",
    icon: "Paragraph",
    accentColor: "cyan",
    category: "document",
    slug: "paragraph-generator",
    socialDescription:
      "Generate placeholder paragraphs for layouts and drafts.",
    socialCategory: "Text",
    socialAccent: "teal",
  },
  {
    title: "Password Generator",
    description:
      "Generate strong, random passwords with customizable length and character options.",
    icon: "Key",
    accentColor: "indigo",
    category: "security",
    slug: "password-generator",
  },
  {
    title: "HTML to Markdown",
    description: "Convert HTML to Markdown with tables, links and task lists.",
    icon: "FileCode",
    accentColor: "orange",
    category: "document",
    slug: "html-to-markdown",
    socialAccent: "cyan",
  },
  {
    title: "Image to SVG",
    description:
      "Trace logos, illustrations and photos into color or black and white SVGs.",
    icon: "Sparkle",
    accentColor: "purple",
    category: "image",
    slug: "image-to-svg",
  },
  {
    title: "CSV Cleaner",
    slug: "csv-cleaner",
    searchTitle: "CSV Cleaner – Remove Duplicates and Empty Rows",
    description:
      "Trim whitespace, remove duplicates and clean up empty rows and columns.",
    icon: "Broom",
    category: "data",
    accentColor: "teal",
  },
  {
    title: "CSV Diff",
    slug: "csv-diff",
    searchTitle: "CSV Diff – Compare Two Files by Key or Row",
    description:
      "Compare two spreadsheets by key or row and highlight changed cells.",
    icon: "GitDiff",
    category: "data",
    accentColor: "teal",
  },
  {
    title: "CSV Viewer & Editor",
    slug: "csv-viewer",
    searchTitle: "CSV Viewer & Editor – Search, Sort and Edit Cells",
    description: "Search, sort and edit spreadsheet cells, rows and headers.",
    icon: "Table",
    category: "data",
    accentColor: "teal",
  },
  {
    title: "CSV to JSON",
    slug: "csv-to-json",
    searchTitle: "CSV to JSON Converter – Convert JSON Back to CSV",
    description:
      "Convert CSV or TSV to JSON and turn JSON records back into CSV.",
    icon: "BracketsCurly",
    category: "data",
    accentColor: "teal",
  },
  {
    title: "CSV Merger",
    slug: "csv-merger",
    searchTitle: "CSV Merger – Stack Files or Join by Column",
    icon: "ArrowsMerge",
    description:
      "Stack CSV files by header or join spreadsheets on a shared key.",
    category: "data",
    accentColor: "teal",
  },
  {
    title: "CSV Splitter",
    slug: "csv-splitter",
    searchTitle: "CSV Splitter – Split by Rows, Size or Column",
    icon: "ArrowsSplit",
    description:
      "Split spreadsheets by row count, file size or column value and export a ZIP.",
    category: "data",
    accentColor: "teal",
  },
  {
    title: "Excel to CSV",
    slug: "excel-to-csv",
    searchTitle: "Excel to CSV – Export One Sheet or a Workbook",
    icon: "FileXls",
    description:
      "Preview and export individual Excel worksheets or a whole workbook as CSV.",
    category: "data",
    accentColor: "teal",
  },
  {
    title: "CSV Validator",
    slug: "csv-validator",
    searchTitle: "CSV Validator – Find Missing Values and Duplicate Keys",
    icon: "ListChecks",
    description:
      "Find malformed records, duplicate keys, missing values and inconsistent data types.",
    category: "data",
    accentColor: "teal",
  },
  {
    title: "CSV Anonymizer",
    slug: "csv-anonymizer",
    searchTitle: "CSV Anonymizer – Mask or Remove Sensitive Columns",
    icon: "ShieldCheck",
    description:
      "Tokenize, redact or remove sensitive columns and preview the masked CSV.",
    category: "data",
    accentColor: "teal",
  },
  {
    title: "CSV to SQL",
    slug: "csv-to-sql",
    searchTitle: "CSV to SQL – Generate CREATE TABLE and INSERT Statements",
    icon: "Code",
    description:
      "Generate CREATE TABLE and INSERT statements for PostgreSQL, MySQL or SQLite.",
    category: "data",
    accentColor: "teal",
  },
  {
    title: "Data Profiler",
    slug: "data-profiler",
    searchTitle: "CSV Data Profiler – Check Types and Missing Values",
    icon: "ChartBar",
    description:
      "Explore missing values, duplicates, column types and distributions in a CSV.",
    category: "data",
    accentColor: "teal",
  },
];

export const tools = catalog.map((tool) => ({
  ...tool,
  href: `/tools/${tool.slug}/`,
}));
export const socialCards = [
  {
    slug: "localkit",
    title: "LocalKit",
    description:
      "Convert files, format code and calculate costs privately in your browser.",
    category: "Browser tools",
    accent: "teal",
  },
  ...tools.map((tool) => ({
    slug: tool.slug,
    title: tool.socialTitle ?? tool.title,
    description: tool.socialDescription ?? tool.description,
    accent: tool.socialAccent ?? tool.accentColor,
    category:
      tool.socialCategory ??
      tool.category[0].toUpperCase() + tool.category.slice(1),
  })),
];
