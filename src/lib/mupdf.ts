import {
  imageLayout,
  type ImagePage,
  type PageSettings,
} from "./pdf-image-layout";

import type * as MuPDFModule from "mupdf";

export interface ConvertedFile {
  name: string;
  blob: Blob;
  buffer: ArrayBuffer;
}

export interface PageInfo {
  index: number;
  width: number;
  height: number;
  label: string;
}

export interface MergeSource {
  file: File;
  pageCount: number;
}

export type ImageFormat = "png" | "jpeg";

// ── Lazy singleton ──

let mupdfPromise: Promise<typeof MuPDFModule> | null = null;

async function getMuPDF(): Promise<typeof MuPDFModule> {
  if (!mupdfPromise) {
    mupdfPromise = import("mupdf");
  }
  return mupdfPromise;
}

// ── Helpers ──

function stripExtension(filename: string): string {
  const dot = filename.lastIndexOf(".");
  return dot > 0 ? filename.substring(0, dot) : filename;
}

async function fileToArrayBuffer(file: File): Promise<ArrayBuffer> {
  return file.arrayBuffer();
}

function bufferToUint8Array(buf: ArrayBuffer): Uint8Array {
  return new Uint8Array(buf);
}

// ── Open document helpers ──

function openPdfDocument(
  mupdf: typeof MuPDFModule,
  data: ArrayBuffer,
): MuPDFModule.PDFDocument {
  return mupdf.Document.openDocument(
    bufferToUint8Array(data),
    "application/pdf",
  ) as MuPDFModule.PDFDocument;
}

// ── PDF info ──

// Tool setup needs only the count. Avoid loading every page to read its bounds.
export async function getPageCount(file: File) {
  const doc = openPdfDocument(await getMuPDF(), await file.arrayBuffer());
  try {
    return doc.countPages();
  } finally {
    doc.destroy();
  }
}

export async function getPdfInfo(
  file: File,
): Promise<{ pageCount: number; pages: PageInfo[] }> {
  const mupdf = await getMuPDF();
  const data = await fileToArrayBuffer(file);
  const doc = openPdfDocument(mupdf, data);
  try {
    const pageCount = doc.countPages();
    const pages: PageInfo[] = [];

    for (let i = 0; i < pageCount; i++) {
      const page = doc.loadPage(i);
      try {
        const bounds = page.getBounds();
        pages.push({
          index: i,
          width: bounds[2] - bounds[0],
          height: bounds[3] - bounds[1],
          label: page.getLabel() || `${i + 1}`,
        });
      } finally {
        page.destroy();
      }
    }

    return { pageCount, pages };
  } finally {
    doc.destroy();
  }
}

// ── PDF to Images ──

export async function pdfPageToImage(
  data: ArrayBuffer,
  pageIndex: number,
  format: ImageFormat = "png",
  dpi: number = 150,
  quality: number = 85,
  maxEdge?: number,
): Promise<ConvertedFile> {
  const mupdf = await getMuPDF();
  const doc = openPdfDocument(mupdf, data);
  try {
    return renderPage(mupdf, doc, pageIndex, format, dpi, quality, maxEdge);
  } finally {
    doc.destroy();
  }
}
function renderPage(
  mupdf: typeof MuPDFModule,
  doc: MuPDFModule.PDFDocument,
  pageIndex: number,
  format: ImageFormat,
  dpi: number,
  quality: number,
  maxEdge?: number,
) {
  const page = doc.loadPage(pageIndex);
  try {
    let scale = dpi / 72;
    if (maxEdge) {
      const [x0, y0, x1, y1] = page.getBounds();
      scale = maxEdge / Math.max(x1 - x0, y1 - y0, 1);
    }
    const matrix = [scale, 0, 0, scale, 0, 0] as MuPDFModule.Matrix;

    const useAlpha = format === "png";
    const pixmap = page.toPixmap(
      matrix,
      mupdf.ColorSpace.DeviceRGB,
      useAlpha,
      true,
    );
    try {
      const mimeType = format === "jpeg" ? "image/jpeg" : "image/png";
      const ext = format === "jpeg" ? "jpg" : "png";
      const rawBytes =
        format === "jpeg" ? pixmap.asJPEG(quality, false) : pixmap.asPNG();
      const arrayBuffer = rawBytes.slice().buffer;
      return {
        name: `page-${pageIndex + 1}.${ext}`,
        blob: new Blob([arrayBuffer], { type: mimeType }),
        buffer: arrayBuffer,
      };
    } finally {
      pixmap.destroy();
    }
  } finally {
    page.destroy();
  }
}

export async function pageThumbnails(file: File, start: number, count: number) {
  const mupdf = await getMuPDF();
  const doc = openPdfDocument(mupdf, await file.arrayBuffer());
  try {
    const end = Math.min(doc.countPages(), start + count);
    const previews: (Blob | null)[] = [];
    for (let i = start; i < end; i++) {
      try {
        previews.push(renderPage(mupdf, doc, i, "jpeg", 72, 82, 360).blob);
      } catch {
        // An unreadable preview should not prevent selection by page number.
        previews.push(null);
      }
    }
    return previews;
  } finally {
    doc.destroy();
  }
}

export async function pdfToImages(
  file: File,
  format: ImageFormat = "png",
  dpi: number = 150,
  quality: number = 85,
  pageIndices?: number[],
  onProgress?: (done: number, total: number) => void,
): Promise<ConvertedFile[]> {
  const mupdf = await getMuPDF();
  const data = await fileToArrayBuffer(file);
  const doc = openPdfDocument(mupdf, data);
  try {
    const totalPages = doc.countPages();
    const indices =
      pageIndices ?? Array.from({ length: totalPages }, (_, i) => i);
    const results: ConvertedFile[] = [];

    for (let i = 0; i < indices.length; i++) {
      const result = renderPage(mupdf, doc, indices[i], format, dpi, quality);
      const baseName = stripExtension(file.name);
      result.name = `${baseName}-page-${indices[i] + 1}.${format === "jpeg" ? "jpg" : "png"}`;
      results.push(result);
      onProgress?.(i + 1, indices.length);
    }

    return results;
  } finally {
    doc.destroy();
  }
}

// ── PDF to Text / HTML ──

export async function pdfToText(
  file: File,
  pageIndices?: number[],
): Promise<string> {
  const mupdf = await getMuPDF();
  const data = await fileToArrayBuffer(file);
  const doc = openPdfDocument(mupdf, data);
  try {
    const totalPages = doc.countPages();
    const indices =
      pageIndices ?? Array.from({ length: totalPages }, (_, i) => i);
    const parts: string[] = [];

    for (const idx of indices) {
      const page = doc.loadPage(idx);
      try {
        const stext = page.toStructuredText("preserve-whitespace");
        try {
          parts.push(stext.asText());
        } finally {
          stext.destroy();
        }
      } finally {
        page.destroy();
      }
    }

    return parts.join("\n\n--- Page Break ---\n\n");
  } finally {
    doc.destroy();
  }
}

export async function pdfToHtml(
  file: File,
  pageIndices?: number[],
): Promise<string> {
  const mupdf = await getMuPDF();
  const data = await fileToArrayBuffer(file);
  const doc = openPdfDocument(mupdf, data);
  try {
    const totalPages = doc.countPages();
    const indices =
      pageIndices ?? Array.from({ length: totalPages }, (_, i) => i);
    const parts: string[] = [];

    for (const idx of indices) {
      const page = doc.loadPage(idx);
      try {
        const stext = page.toStructuredText(
          "preserve-whitespace,preserve-spans",
        );
        try {
          parts.push(stext.asHTML(idx));
        } finally {
          stext.destroy();
        }
      } finally {
        page.destroy();
      }
    }

    return parts.join("\n");
  } finally {
    doc.destroy();
  }
}

// ── Merge PDFs ──

export async function mergePdfs(
  files: File[],
  onProgress?: (done: number, total: number) => void,
): Promise<ConvertedFile> {
  const mupdf = await getMuPDF();
  const dstDoc = new mupdf.PDFDocument();
  try {
    for (let i = 0; i < files.length; i++) {
      const data = await fileToArrayBuffer(files[i]);
      const srcDoc = openPdfDocument(mupdf, data);
      try {
        const srcPageCount = srcDoc.countPages();
        const graftMap = dstDoc.newGraftMap();
        try {
          for (let p = 0; p < srcPageCount; p++) {
            graftMap.graftPage(-1, srcDoc, p);
          }

          onProgress?.(i + 1, files.length);
        } finally {
          graftMap.destroy();
        }
      } finally {
        srcDoc.destroy();
      }
    }

    const outBuf = dstDoc.saveToBuffer("compress");
    try {
      const arrayBuffer = outBuf.asUint8Array().slice().buffer as ArrayBuffer;

      return {
        name: "merged.pdf",
        blob: new Blob([arrayBuffer], { type: "application/pdf" }),
        buffer: arrayBuffer,
      };
    } finally {
      outBuf.destroy();
    }
  } finally {
    dstDoc.destroy();
  }
}

// ── Split PDF ──

export async function splitPdf(
  file: File,
  ranges: number[][],
  onProgress?: (done: number, total: number) => void,
): Promise<ConvertedFile[]> {
  const mupdf = await getMuPDF();
  const data = await fileToArrayBuffer(file);
  const results: ConvertedFile[] = [];

  const srcDoc = openPdfDocument(mupdf, data);
  try {
    for (let r = 0; r < ranges.length; r++) {
      const range = ranges[r];
      const dstDoc = new mupdf.PDFDocument();
      try {
        const graftMap = dstDoc.newGraftMap();
        try {
          for (const pageIdx of range) {
            graftMap.graftPage(-1, srcDoc, pageIdx);
          }

          const outBuf = dstDoc.saveToBuffer("compress");
          try {
            const arrayBuffer = outBuf.asUint8Array().slice()
              .buffer as ArrayBuffer;
            const baseName = stripExtension(file.name);
            const label =
              range.length === 1
                ? `page-${range[0] + 1}`
                : `pages-${range[0] + 1}-${range[range.length - 1] + 1}`;

            results.push({
              name: `${baseName}-${label}.pdf`,
              blob: new Blob([arrayBuffer], { type: "application/pdf" }),
              buffer: arrayBuffer,
            });

            onProgress?.(r + 1, ranges.length);
          } finally {
            outBuf.destroy();
          }
        } finally {
          graftMap.destroy();
        }
      } finally {
        dstDoc.destroy();
      }
    }

    return results;
  } finally {
    srcDoc.destroy();
  }
}

// ── Extract pages ──

export async function extractPages(
  file: File,
  pageIndices: number[],
): Promise<ConvertedFile> {
  const results = await splitPdf(file, [pageIndices]);
  const baseName = stripExtension(file.name);
  results[0].name = `${baseName}-extracted.pdf`;
  return results[0];
}

// ── Compress PDF ──

export async function compressPdf(file: File): Promise<ConvertedFile> {
  const mupdf = await getMuPDF();
  const data = await fileToArrayBuffer(file);
  const doc = openPdfDocument(mupdf, data);
  try {
    const outBuf = doc.saveToBuffer("garbage=4,compress=yes,clean=yes");
    try {
      const arrayBuffer = outBuf.asUint8Array().slice().buffer as ArrayBuffer;
      const baseName = stripExtension(file.name);

      return {
        name: `${baseName}-compressed.pdf`,
        blob: new Blob([arrayBuffer], { type: "application/pdf" }),
        buffer: arrayBuffer,
      };
    } finally {
      outBuf.destroy();
    }
  } finally {
    doc.destroy();
  }
}

// ── PDF to Word (DOCX) ──

interface BBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface STextLine {
  wmode: 0 | 1;
  bbox: BBox;
  font: {
    name: string;
    family: "serif" | "sans-serif" | "monospace";
    weight: "normal" | "bold";
    style: "normal" | "italic";
    size: number;
  };
  x: number;
  y: number;
  text: string;
}

interface STextBlock {
  type: "image" | "text";
  bbox: BBox;
  lines: STextLine[];
}

interface STextPage {
  blocks: STextBlock[];
}

interface ExtractedImage {
  bbox: number[];
  pngData: Uint8Array;
}

// ── Docx builders ──

function mapFont(family: string): string {
  switch (family) {
    case "serif":
      return "Times New Roman";
    case "monospace":
      return "Courier New";
    case "sans-serif":
    default:
      return "Arial";
  }
}

function getHeadingLevel(fontSize: number, isBold: boolean): any {
  if (!isBold) return undefined;
  if (fontSize >= 24) return "Heading1";
  if (fontSize >= 18) return "Heading2";
  if (fontSize >= 14) return "Heading3";
  return undefined;
}

function lineToTextRun(
  docxLib: typeof import("docx"),
  line: STextLine,
  prependSpace: boolean,
): InstanceType<(typeof import("docx"))["TextRun"]> {
  const text = prependSpace ? " " + line.text : line.text;
  return new docxLib.TextRun({
    text,
    bold: line.font.weight === "bold",
    italics: line.font.style === "italic",
    size: Math.round(line.font.size) * 2,
    font: mapFont(line.font.family),
  });
}

function linesToParagraph(
  docxLib: typeof import("docx"),
  lines: STextLine[],
  detectHeading: boolean = true,
): InstanceType<(typeof import("docx"))["Paragraph"]> {
  const runs = lines.map((line, li) => lineToTextRun(docxLib, line, li > 0));
  const avgSize = lines.reduce((s, l) => s + l.font.size, 0) / lines.length;
  const isBold = lines.every((l) => l.font.weight === "bold");
  const heading = detectHeading ? getHeadingLevel(avgSize, isBold) : undefined;

  return new docxLib.Paragraph({
    children: runs,
    heading,
    spacing: { after: 120 },
  });
}

function groupLinesIntoParagraphs(lines: STextLine[]): STextLine[][] {
  const groups: STextLine[][] = [];
  let current: STextLine[] = [];

  for (const line of lines) {
    if (current.length === 0) {
      current.push(line);
    } else {
      const prev = current[current.length - 1];
      const gap = line.bbox.y - (prev.bbox.y + prev.bbox.h);
      if (gap > prev.font.size * 0.8) {
        groups.push(current);
        current = [line];
      } else {
        current.push(line);
      }
    }
  }
  if (current.length > 0) groups.push(current);
  return groups;
}

function buildImageParagraph(
  docxLib: typeof import("docx"),
  img: ExtractedImage,
): InstanceType<(typeof import("docx"))["Paragraph"]> | null {
  try {
    const imgWidth = Math.abs(img.bbox[2] - img.bbox[0]);
    const imgHeight = Math.abs(img.bbox[3] - img.bbox[1]);
    if (imgWidth < 5 || imgHeight < 5) return null; // skip tiny images (decorative)

    const maxWidth = 6 * 72;
    const scale = imgWidth > maxWidth ? maxWidth / imgWidth : 1;

    return new docxLib.Paragraph({
      children: [
        new docxLib.ImageRun({
          data: img.pngData,
          transformation: {
            width: Math.round(imgWidth * scale),
            height: Math.round(imgHeight * scale),
          },
          type: "png",
        }),
      ],
      spacing: { after: 120 },
    });
  } catch {
    return null;
  }
}

// ── Main conversion ──

/** Safe stext options for JSON extraction (segment/table-hunt cause invalid JSON in MuPDF WASM) */
const STEXT_JSON_OPTIONS = "preserve-whitespace,preserve-spans";

/** Options for image extraction via walk() */
const STEXT_IMAGE_OPTIONS = "preserve-whitespace,preserve-images";

/**
 * Sanitize JSON output from MuPDF which can produce invalid JSON
 * (e.g. empty array entries like `[,{...}]` or trailing commas).
 */
function sanitizeMuPDFJson(raw: string): string {
  // Remove empty entries: [, → [   and ,, → ,   and ,] → ]
  return raw
    .replace(/\[,/g, "[")
    .replace(/,,+/g, ",")
    .replace(/,\s*\]/g, "]")
    .replace(/,\s*\}/g, "}");
}

export async function pdfToDocx(
  file: File,
  pageIndices?: number[],
  onProgress?: (done: number, total: number) => void,
): Promise<ConvertedFile> {
  const mupdf = await getMuPDF();
  const docxLib = await import("docx");
  const data = await fileToArrayBuffer(file);
  const doc = openPdfDocument(mupdf, data);
  try {
    const totalPages = doc.countPages();
    const indices =
      pageIndices ?? Array.from({ length: totalPages }, (_, i) => i);

    const children: any[] = [];

    for (let i = 0; i < indices.length; i++) {
      const page = doc.loadPage(indices[i]);
      try {
        // Extract text structure
        const stextForJson = page.toStructuredText(STEXT_JSON_OPTIONS);
        try {
          const rawJson = stextForJson.asJSON();
          const pageData: STextPage = JSON.parse(sanitizeMuPDFJson(rawJson));

          // Extract images
          const images: ExtractedImage[] = [];
          const stextForImages = page.toStructuredText(STEXT_IMAGE_OPTIONS);
          try {
            stextForImages.walk({
              onImageBlock(bbox: number[], _transform: number[], image: any) {
                try {
                  const pixmap = image.toPixmap();
                  try {
                    const pngBuf = pixmap.asPNG();
                    const pngData =
                      pngBuf instanceof Uint8Array
                        ? pngBuf
                        : pngBuf.asUint8Array();
                    images.push({ bbox, pngData: pngData.slice() });
                  } finally {
                    pixmap.destroy();
                  }
                } catch {
                  // skip images that fail to render
                }
              },
            });

            // Add page break before every page except the first
            if (i > 0) {
              children.push(
                new docxLib.Paragraph({ children: [], pageBreakBefore: true }),
              );
            }

            // Build a combined list sorted by vertical position
            type ContentItem =
              | { kind: "block"; block: STextBlock; y: number }
              | { kind: "image"; image: ExtractedImage; y: number };

            const items: ContentItem[] = [];

            for (const block of pageData.blocks) {
              items.push({ kind: "block", block, y: block.bbox.y });
            }
            for (const image of images) {
              items.push({ kind: "image", image, y: image.bbox[1] });
            }

            items.sort((a, b) => a.y - b.y);

            for (const item of items) {
              if (item.kind === "image") {
                const p = buildImageParagraph(docxLib, item.image);
                if (p) children.push(p);
              } else {
                const block = item.block;
                if (block.type === "text" && block.lines) {
                  const paragraphGroups = groupLinesIntoParagraphs(block.lines);
                  for (const group of paragraphGroups) {
                    children.push(linesToParagraph(docxLib, group));
                  }
                }
              }
            }

            onProgress?.(i + 1, indices.length);
          } finally {
            stextForImages.destroy();
          }
        } finally {
          stextForJson.destroy();
        }
      } finally {
        page.destroy();
      }
    }

    const docxDoc = new docxLib.Document({
      sections: [{ children }],
    });

    const blob = await docxLib.Packer.toBlob(docxDoc);
    const arrayBuffer = await blob.arrayBuffer();
    const baseName = stripExtension(file.name);

    return {
      name: `${baseName}.docx`,
      blob: new Blob([arrayBuffer], {
        type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      }),
      buffer: arrayBuffer,
    };
  } finally {
    doc.destroy();
  }
}

export { parsePageRange, splitEveryNPages } from "./page-ranges";
// Preserve the compressed JPEG stream when no orientation correction is needed.
async function pageBytes({ file, rotation }: ImagePage) {
  if (!rotation && /\.jpe?g$/i.test(file.name)) {
    const data = await file.arrayBuffer();
    const { orientation } = await import("exifr");
    if (
      new DataView(data).getUint16(0) === 0xffd8 &&
      ((await orientation(data).catch(() => 2)) ?? 1) === 1
    )
      return new Uint8Array(data);
  }
  const bitmap = await createImageBitmap(file);
  try {
    const swap = rotation % 180 !== 0;
    const canvas = new OffscreenCanvas(
      swap ? bitmap.height : bitmap.width,
      swap ? bitmap.width : bitmap.height,
    );
    const ctx = canvas.getContext("2d", { alpha: false });
    if (!ctx) throw new Error("Canvas unavailable");
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.translate(canvas.width / 2, canvas.height / 2);
    ctx.rotate((rotation * Math.PI) / 180);
    ctx.drawImage(bitmap, -bitmap.width / 2, -bitmap.height / 2);
    const png = await canvas.convertToBlob();
    return new Uint8Array(await png.arrayBuffer());
  } finally {
    bitmap.close();
  }
}

export async function imagesToPdf(
  pages: ImagePage[],
  settings: PageSettings,
  name: string,
  onProgress?: (done: number, total: number) => void,
): Promise<ConvertedFile> {
  if (!pages.length) throw new Error("Choose at least one image.");
  const m = await getMuPDF();
  const doc = new m.PDFDocument();
  try {
    for (const [index, source] of pages.entries()) {
      try {
        const image = new m.Image(await pageBytes(source));
        try {
          const {
            width,
            height,
            margin,
            innerWidth,
            innerHeight,
            drawWidth,
            drawHeight,
            x,
            y,
          } = imageLayout(image.getWidth(), image.getHeight(), settings);
          const ref = doc.addImage(image);
          try {
            // Clip Fill to the inner box so the crop never paints over margins.
            const page = doc.addPage(
              [0, 0, width, height],
              0,
              { XObject: { Photo: ref } },
              `q ${margin} ${margin} ${innerWidth} ${innerHeight} re W n ${drawWidth.toFixed(6)} 0 0 ${drawHeight.toFixed(6)} ${x.toFixed(6)} ${y.toFixed(6)} cm /Photo Do Q`,
            );
            try {
              doc.insertPage(-1, page);
            } finally {
              page.destroy();
            }
          } finally {
            ref.destroy();
          }
        } finally {
          image.destroy();
        }
      } catch {
        throw new Error(
          `Could not convert ${source.file.name}. Try a smaller image or another format.`,
        );
      }
      onProgress?.(index + 1, pages.length);
    }
    const output = doc.saveToBuffer("compress");
    try {
      const buffer = output.asUint8Array().slice().buffer;
      return {
        name:
          (name
            .trim()
            .replace(/\.pdf$/i, "")
            .trim() || "images") + ".pdf",
        buffer,
        blob: new Blob([buffer], { type: "application/pdf" }),
      };
    } finally {
      output.destroy();
    }
  } finally {
    doc.destroy();
  }
}
