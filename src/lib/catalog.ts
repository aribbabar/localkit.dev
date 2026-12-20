import { tools } from "../data/tools";

export const families = [
  group(
    "image",
    "Images",
    "Image",
    "image-converter image-compressor background-remover image-to-text image-redactor image-metadata image-collage-maker image-to-svg svg-viewer svg-optimizer",
  ),
  group(
    "document",
    "PDF & Documents",
    "FilePdf",
    "pdf-tools images-to-pdf compress-pdf pdf-to-word",
  ),
  group(
    "data",
    "Data & Spreadsheets",
    "Table",
    "csv-viewer csv-cleaner csv-to-json csv-diff csv-merger csv-splitter excel-to-csv csv-validator csv-anonymizer csv-to-sql data-profiler",
  ),
  group(
    "video",
    "Video & Audio",
    "VideoCamera",
    "video-converter video-compressor audio-to-text",
  ),
  group(
    "developer",
    "Developer Tools",
    "Code",
    "code-formatter json-diff-viewer path-converter text-diff html-to-markdown",
  ),
  group(
    "text",
    "Text & Writing",
    "TextT",
    "title-formatter markdown-preview paragraph-generator html-to-markdown text-diff",
  ),
  group(
    "security",
    "Privacy & Security",
    "ShieldCheck",
    "info-redactor image-redactor csv-anonymizer password-generator image-metadata",
  ),
  group(
    "everyday",
    "Everyday Utilities",
    "Calculator",
    "qr-code-generator qr-code-scanner pay-calculator",
  ),
];

export const tasks = [
  group(
    "convert",
    "Convert",
    "ArrowsLeftRight",
    "image-converter video-converter pdf-to-word images-to-pdf image-to-svg csv-to-json excel-to-csv csv-to-sql html-to-markdown path-converter",
  ),
  group(
    "compress",
    "Compress",
    "ArrowsInSimple",
    "image-compressor video-compressor compress-pdf svg-optimizer",
  ),
  group("compare", "Compare", "GitDiff", "text-diff json-diff-viewer csv-diff"),
  group(
    "extract",
    "Extract",
    "Scan",
    "image-to-text audio-to-text pdf-tools qr-code-scanner",
  ),
  group(
    "protect",
    "Protect",
    "ShieldCheck",
    "image-redactor info-redactor csv-anonymizer password-generator image-metadata",
  ),
  group(
    "edit",
    "Edit & format",
    "Code",
    "background-remover csv-cleaner code-formatter title-formatter csv-viewer csv-merger csv-splitter pdf-tools",
  ),
  group(
    "create",
    "Create",
    "Sparkle",
    "qr-code-generator paragraph-generator image-collage-maker password-generator images-to-pdf",
  ),
  group(
    "inspect",
    "View & analyze",
    "Eye",
    "svg-viewer markdown-preview data-profiler pay-calculator csv-validator csv-viewer json-diff-viewer image-metadata",
  ),
];

function group(id: string, label: string, icon: string, list: string) {
  return { id, label, icon, slugs: list.split(" ") };
}
export function familyOf(slug: string) {
  return families.find((g) => g.slugs.includes(slug));
}
const aliases: Record<string, string> = {
  "background-remover": "remove bg erase background",
  "image-to-text": "picture to words scan ocr",
  "audio-to-text": "speech transcription subtitles",
  "csv-diff": "compare spreadsheets",
  "images-to-pdf": "image to pdf jpg png",
  "pdf-to-word": "docx",
  "image-metadata": "exif gps",
  "pdf-tools": "merge split extract pdf",
};
const keywords = tools.map((tool) => {
  const tags = tasks
    .filter((g) => g.slugs.includes(tool.slug))
    .map((g) => g.label);
  if (tags.includes("Compress"))
    tags.push("make file smaller shrink reduce size");
  if (
    tags.includes("Protect") &&
    !["password-generator", "image-metadata"].includes(tool.slug)
  )
    tags.push("hide sensitive data");
  return {
    tool,
    title: tool.title.toLowerCase(),
    words: [
      tool.title,
      aliases[tool.slug],
      ...tags,
      tool.description,
      tool.searchTitle,
    ]
      .join(" ")
      .toLowerCase(),
  };
});

// Allow one mistyped, missing, extra or transposed letter in longer words.
function near(a: string, b: string) {
  if (a.length < 4 || Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  if (a.length !== b.length)
    return a.length > b.length
      ? a.slice(i + 1) === b.slice(i)
      : a.slice(i) === b.slice(i + 1);
  return (
    a.slice(i + 1) === b.slice(i + 1) ||
    (a[i] === b[i + 1] &&
      a[i + 1] === b[i] &&
      a.slice(i + 2) === b.slice(i + 2))
  );
}
export function searchTools(value: string) {
  const query = value.trim().toLowerCase();
  const terms = query.split(/\s+/);
  return keywords
    .flatMap(({ tool, title, words }) => {
      let score =
        title === query
          ? 100
          : title.startsWith(query)
            ? 50
            : title.includes(query)
              ? 25
              : 0;
      for (const term of terms) {
        if (title.includes(term)) score += 5;
        else if (words.includes(term)) score++;
        else if (!words.split(/\W+/).some((word) => near(term, word)))
          return [];
      }
      return [{ tool, score }];
    })
    .sort((a, b) => b.score - a.score)
    .map((r) => r.tool);
}

const formats: [string, string][] = [
  [
    "csv tsv",
    families
      .find((g) => g.id === "data")!
      .slugs.filter((s) => s !== "excel-to-csv")
      .join(" "),
  ],
  ["xls xlsx xlsm", "excel-to-csv"],
  ["pdf", "pdf-tools compress-pdf pdf-to-word image-to-text info-redactor"],
  [
    "png jpg jpeg webp",
    "image-converter image-compressor background-remover image-to-text images-to-pdf image-redactor image-metadata image-to-svg qr-code-scanner image-collage-maker",
  ],
  [
    "bmp",
    "image-converter images-to-pdf image-to-text qr-code-scanner image-collage-maker image-to-svg",
  ],
  ["gif tif tiff avif", "image-converter image-metadata image-to-svg"],
  ["avif", "background-remover"],
  ["heic heif", "image-converter image-metadata"],
  ["psd tga ico pcx pgm ppm hdr xcf", "image-converter"],
  ["svg", "svg-viewer svg-optimizer"],
  [
    "mp4 mov webm mkv avi flv ogv ts mpeg mpg 3gp wmv m4v",
    "video-converter video-compressor",
  ],
  ["mp3 wav m4a aac ogg opus flac mp4 mov webm", "audio-to-text"],
  ["md txt", "markdown-preview info-redactor"],
  ["markdown", "markdown-preview"],
  ["html htm", "html-to-markdown"],
  ["json", "json-diff-viewer"],
  [
    "js jsx tsx json html css scss md yaml yml graphql c cpp h",
    "code-formatter",
  ],
  ["txt md", "text-diff"],
];
export function choicesFor(name: string) {
  if (!name.includes(".")) return [];
  const ext = name.slice(name.lastIndexOf(".") + 1).toLowerCase();
  return formats.flatMap(([extensions, list]) =>
    extensions.split(" ").includes(ext) ? list.split(" ") : [],
  );
}
