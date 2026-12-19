import type * as M from "mupdf";
import type { ConvertedFile, DetectedEntity, RedactionStyle } from "./redactor";
import { areasFor, type Area, type PageMap } from "./redaction-ranges";

async function open(file: File) {
  const m = await import("mupdf");
  const doc = new m.PDFDocument(new Uint8Array(await file.arrayBuffer()));
  if (doc.needsPassword()) {
    doc.destroy();
    throw Error("Unlock this PDF before redacting it.");
  }
  return { m, doc };
}

function read(doc: M.PDFDocument) {
  const pages: PageMap[] = [];
  let text = "";
  for (let i = 0; i < doc.countPages(); i++) {
    const page = doc.loadPage(i);
    try {
      const [x, y, x1, y1] = page.getBounds();
      const map: PageMap = {
        start: text.length,
        end: text.length,
        images: false,
        boxes: [],
      };
      const structured = page.toStructuredText(
        "preserve-whitespace,preserve-images",
      );
      try {
        structured.walk({
          onImageBlock() {
            map.images = true;
          },
          onChar(c, _origin, _font, _size, q) {
            const xs = [q[0], q[2], q[4], q[6]].map((v) => (v - x) / (x1 - x));
            const ys = [q[1], q[3], q[5], q[7]].map((v) => (v - y) / (y1 - y));
            const box: M.Rect = [
              Math.min(...xs),
              Math.min(...ys),
              Math.max(...xs),
              Math.max(...ys),
            ];
            for (let j = 0; j < c.length; j++) map.boxes.push(box);
            text += c;
          },
          endLine() {
            text += "\n";
            map.boxes.push(null);
          },
        });
      } finally {
        structured.destroy();
      }
      map.end = text.length;
      pages.push(map);
      text += "\n";
    } finally {
      page.destroy();
    }
  }
  if (!pages.length) throw Error("The PDF has no pages.");
  return {
    pages,
    text,
    attachments: Object.keys(doc.getEmbeddedFiles()).length,
  };
}

export async function inspectPdf(file: File) {
  const { doc } = await open(file);
  try {
    return read(doc);
  } finally {
    doc.destroy();
  }
}
export async function extractTextFromPdf(file: File) {
  return (await inspectPdf(file)).text;
}

function render(m: typeof M, page: M.PDFPage, preview = false) {
  const [x, y, right, bottom] = page.getBounds();
  const width = right - x,
    height = bottom - y;
  const scale = Math.min(
    preview ? 2 : 3,
    (preview ? 1800 : 3600) / Math.max(width, height),
  );
  if (!(width > 0 && height > 0 && Number.isFinite(scale)))
    throw Error("Invalid PDF page size.");
  const pix = page.toPixmap(
    [scale, 0, 0, scale, -x * scale, -y * scale],
    m.ColorSpace.DeviceRGB,
    false,
    true,
  );
  return { pix, width, height };
}

export async function previewPage(file: File, index: number) {
  const { doc, m } = await open(file);
  try {
    const page = doc.loadPage(index);
    try {
      const { pix } = render(m, page, true);
      try {
        return new Blob([pix.asPNG().slice()], { type: "image/png" });
      } finally {
        pix.destroy();
      }
    } finally {
      page.destroy();
    }
  } finally {
    doc.destroy();
  }
}

function mask(pix: M.Pixmap, areas: Area[], verify = false) {
  const w = pix.getWidth(),
    h = pix.getHeight(),
    stride = pix.getStride(),
    channels = pix.getNumberOfComponents();
  const data = pix.getPixels();
  for (const a of areas) {
    const left = Math.max(0, Math.floor(a.left * w) - 1),
      top = Math.max(0, Math.floor(a.top * h) - 1);
    const right = Math.min(w, Math.ceil(a.right * w) + 1),
      bottom = Math.min(h, Math.ceil(a.bottom * h) + 1);
    if (!(left < right && top < bottom))
      throw Error("A selection falls outside the PDF page.");
    for (let y = top; y < bottom; y++) {
      const row = data.subarray(
        y * stride + left * channels,
        y * stride + right * channels,
      );
      if (!verify) row.fill(0);
      else if (row.some((v) => v !== 0))
        throw Error("Could not verify the redacted pixels.");
    }
  }
}

function verifyCopy(m: typeof M, bytes: Uint8Array, regions: Area[][]) {
  const copy = new m.PDFDocument(bytes);
  try {
    const trailer = copy.getTrailer();
    if (
      copy.countPages() !== regions.length ||
      Object.keys(copy.getEmbeddedFiles()).length ||
      !trailer.get("Info").isNull() ||
      !trailer.get("Root", "Metadata").isNull()
    )
      throw Error("Could not verify PDF structure.");
    for (const [i, areas] of regions.entries()) {
      const page = copy.loadPage(i);
      try {
        const st = page.toStructuredText("");
        try {
          if (
            st.asText().trim() ||
            page.getAnnotations().length ||
            page.getWidgets().length
          )
            throw Error("Unexpected PDF content after redaction.");
        } finally {
          st.destroy();
        }
        const image = copy.loadImage(
          copy.findPage(i).get("Resources", "XObject", "PageImage"),
        );
        try {
          const pix = image.toPixmap();
          try {
            mask(pix, areas, true);
          } finally {
            pix.destroy();
          }
        } finally {
          image.destroy();
        }
      } finally {
        page.destroy();
      }
    }
  } finally {
    copy.destroy();
  }
}

export async function redactPdf(
  file: File,
  entities: DetectedEntity[],
  _style: RedactionStyle,
  onProgress?: (done: number, total: number) => void,
  manual: Area[] = [],
): Promise<ConvertedFile> {
  const { m, doc } = await open(file);
  // Build a new document exclusively from masked pixels. Never graft source objects.
  const copy = new m.PDFDocument();
  try {
    const { pages, text } = read(doc);
    const regions = pages.map(() => [] as Area[]);
    for (const area of manual) regions[area.page].push(area);
    for (const match of entities) {
      if (text.slice(match.start, match.end) !== match.text)
        throw Error("PDF content changed. Scan again.");
      let found = false;
      pages.forEach((p, i) => {
        const boxes = areasFor(p, i, match);
        if (boxes.length) found = true;
        regions[i].push(...boxes);
      });
      if (!found)
        throw Error("A selection could not be located. Review the PDF again.");
    }
    if (!regions.some((r) => r.length))
      throw Error("Select something to redact.");
    for (const [i, areas] of regions.entries()) {
      const page = doc.loadPage(i);
      try {
        const { pix, width, height } = render(m, page);
        try {
          mask(pix, areas);
          const image = new m.Image(pix);
          try {
            const resources = { XObject: { PageImage: copy.addImage(image) } };
            copy.insertPage(
              -1,
              copy.addPage(
                [0, 0, width, height],
                0,
                resources,
                `q ${width} 0 0 ${height} 0 0 cm /PageImage Do Q`,
              ),
            );
          } finally {
            image.destroy();
          }
        } finally {
          pix.destroy();
        }
      } finally {
        page.destroy();
      }
      onProgress?.(i + 1, pages.length);
    }
    const out = copy.saveToBuffer("compress,garbage=compact");
    try {
      const bytes = out.asUint8Array().slice();
      verifyCopy(m, bytes, regions);
      return {
        name: file.name.replace(/\.pdf$/i, "-redacted.pdf"),
        blob: new Blob([bytes], { type: "application/pdf" }),
        buffer: bytes.buffer,
      };
    } finally {
      out.destroy();
    }
  } finally {
    copy.destroy();
    doc.destroy();
  }
}
