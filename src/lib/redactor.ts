import { findAll, mergeRanges, span } from "./redaction-ranges";
import { extractTextFromPdf } from "./redaction-pdf";
export {
  extractTextFromPdf,
  inspectPdf,
  previewPage,
  redactPdf,
} from "./redaction-pdf";

// ── Types ──

export type EntityType =
  | "custom"
  | "card"
  | "name"
  | "address"
  | "ssn"
  | "phone"
  | "email"
  | "url"
  | "organization"
  | "location";

export type RedactionEngine = "compromise" | "transformers";
export type RedactionStyle = "placeholder" | "blackbox";

export interface DetectedEntity {
  type: EntityType;
  text: string;
  start: number;
  end: number;
}

export interface RedactorOptions {
  keywords?: string[];
  engine: RedactionEngine;
  entityTypes: EntityType[];
  style: RedactionStyle;
}

export interface ConvertedFile {
  name: string;
  blob: Blob;
  buffer: ArrayBuffer;
}

async function findCards(text: string) {
  const { default: validator } = await import("card-validator");
  const hits: DetectedEntity[] = [];
  // Try complete digit groups so adjacent dates and other numbers stay outside the match.
  const groups = Array.from(text.matchAll(/\d+/g));
  for (let i = 0; i < groups.length; i++) {
    const start = groups[i].index;
    let last = start,
      digits = 0,
      matched = -1;
    for (let j = i; j < groups.length; j++) {
      const group = groups[j];
      if (j > i && !/^[ \t\u00a0-]+$/.test(text.slice(last, group.index)))
        break;
      digits += group[0].length;
      if (digits > 19) break;
      last = group.index + group[0].length;
      if (
        digits >= 12 &&
        validator.number(text.slice(start, last), {
          luhnValidateUnionPay: true,
        }).isValid
      )
        matched = j;
    }
    if (matched >= 0) {
      const end = groups[matched];
      hits.push(span(text, start, end.index + end[0].length, "card"));
      i = matched;
    }
  }
  return hits;
}

async function structured(text: string, types: EntityType[]) {
  const hits: DetectedEntity[] = [];
  function scan(
    type: EntityType,
    re: RegExp,
    accept?: (s: string, start: number) => boolean,
  ) {
    if (!types.includes(type)) return;
    for (const m of text.matchAll(re)) {
      if (!accept || accept(m[0], m.index))
        hits.push(span(text, m.index, m.index + m[0].length, type));
    }
  }
  if (types.includes("email") || types.includes("url")) {
    const { find } = await import("linkifyjs");
    for (const item of find(text)) {
      if (item.type === "email" && types.includes("email"))
        hits.push(span(text, item.start, item.end, "email"));
      if (item.type !== "url") continue;
      if (types.includes("url"))
        hits.push(span(text, item.start, item.end, "url"));
      else if (types.includes("email") && item.value.includes("@")) {
        // Linkify treats mailto links and query strings as one URL. Keep indices stable.
        const parts = item.value.replace(/[:/?&=]/g, " ");
        for (const email of find(parts, "email"))
          hits.push(
            span(
              text,
              item.start + email.start,
              item.start + email.end,
              "email",
            ),
          );
      }
    }
  }
  scan(
    "address",
    /\b\d{1,6}[a-z]?[ \t]+(?:[\w.'-]+[ \t]+){1,6}(?:St|Street|Ave|Avenue|Blvd|Boulevard|Dr|Drive|Ln|Lane|Rd|Road|Way|Ct|Court|Pl|Place|Cir|Circle)\b\.?(?:,?[ \t]+(?:apt\.?|unit|suite|#)[ \t]*[\w-]+)?/gi,
  );
  scan("address", /\bP\.?[ \t]*O\.?[ \t]+Box[ \t]+\d+\b/gi);
  scan(
    "address",
    /\b\d{1,6}[ \t]+(?:rue|avenue|boulevard)[ \t]+(?:(?:de |du |la |des |le |d['’]){0,2})[\p{L}'’-]+/giu,
  );
  scan("ssn", /\b\d{3}[- ]?\d{2}[- ]?\d{4}\b/g, (s, i) => {
    const prefix = text.slice(Math.max(0, i - 32), i);
    if (
      /\border(?:[ \t]+(?:id|number|no\.?))?[ \t]*[:#-]?[ \t]*$/i.test(prefix)
    )
      return false;
    return (
      /^\d{3}[- ]\d{2}[- ]\d{4}$/.test(s) ||
      /\b(ssn|social security( number)?)\s*[:#-]?\s*$/i.test(prefix)
    );
  });
  if (types.includes("card")) hits.push(...(await findCards(text)));
  if (types.includes("phone")) {
    const { findPhoneNumbersInText } = await import("libphonenumber-js");
    for (const number of findPhoneNumbersInText(text, "US")) {
      hits.push(span(text, number.startsAt, number.endsAt, "phone"));
    }
    // A UK domestic prefix needs a region hint when the country code is absent.
    if (/\b0\d/.test(text)) {
      for (const number of findPhoneNumbersInText(text, "GB")) {
        if (text[number.startsAt] === "0" && number.number.country === "GB")
          hits.push(span(text, number.startsAt, number.endsAt, "phone"));
      }
    }
    // Keep explicitly labelled local numbers, including fictional exchanges.
    scan(
      "phone",
      /(?<!\d)(?:\(\d{3}\)[ .-]?|\d{3}[ .-])?\d{3}[ .-]?\d{4}\b/g,
      (_, i) =>
        /\b(phone|mobile|tel|call|fax)\s*[:#-]?\s*$/i.test(
          text.slice(Math.max(0, i - 20), i),
        ),
    );
  }
  return hits;
}

async function linguistic(text: string, types: EntityType[]) {
  const nlp = (await import("compromise")).default;
  const doc = nlp(text);
  const hits: DetectedEntity[] = [];
  for (const [type, method] of [
    ["name", "people"],
    ["organization", "organizations"],
    ["location", "places"],
  ] as const) {
    if (!types.includes(type)) continue;
    for (const item of doc[method]().json({ offset: true })) {
      const { start, length } = item.offset;
      const value = text
        .slice(start, start + length)
        .replace(/[\s.,;:!?]+$/u, "");
      if (value.length > 1)
        hits.push(span(text, start, start + value.length, type));
    }
  }
  return hits;
}

// ── NLP Detection (transformers.js) ──

let nerPipeline: any = null;

async function detectWithTransformers(
  text: string,
  entityTypes: EntityType[],
): Promise<DetectedEntity[]> {
  const { pipeline, env } = await import("@huggingface/transformers");
  const inBrowser =
    typeof window !== "undefined" || typeof self !== "undefined";
  if (inBrowser) {
    // Use the matching factory and hashed binary bundled by Vite.
    env.allowLocalModels = false;
    if (!nerPipeline) {
      const { configureRuntime } = await import("./model-assets");
      await configureRuntime(env);
    }
  }

  if (!nerPipeline) {
    nerPipeline = await pipeline(
      "token-classification",
      "Xenova/bert-base-NER",
      { device: inBrowser ? "wasm" : "cpu", dtype: "q8" },
    );
  }

  const entities: DetectedEntity[] = [];

  // NER entity type mapping from model labels to our types
  const nerTypeMap: Record<string, EntityType> = {
    PER: "name",
    LOC: "location",
    ORG: "organization",
  };

  // Process in chunks if text is long (model has token limit)
  const chunks = splitTextIntoChunks(text, 450);
  let globalOffset = 0;

  for (const chunk of chunks) {
    // Transformers 4 groups WordPiece tokens but doesn't supply character offsets.
    // Match in source order, preserving original whitespace and absolute offsets.
    const groups: { entity_group: string; word: string }[] = await nerPipeline(
      chunk,
      { aggregation_strategy: "simple", ignore_labels: [] },
    );
    let cursor = 0;
    for (const group of groups) {
      const word = group.word.trim();
      if (!word) continue;
      const escaped = word
        .split(/\s+/)
        .map((part) => part.replace(/[.*+?^{}$()|[\]\\]/g, "\\$&"));
      const match = new RegExp(escaped.join("\\s+"), "iu").exec(
        chunk.slice(cursor),
      );
      if (!match) continue;
      const start = cursor + match.index;
      cursor = start + match[0].length;
      const type = nerTypeMap[group.entity_group];
      if (type && entityTypes.includes(type)) {
        entities.push({
          type,
          text: match[0],
          start: globalOffset + start,
          end: globalOffset + cursor,
        });
      }
    }
    globalOffset += chunk.length;
  }
  return entities;
}

function splitTextIntoChunks(text: string, maxWords: number): string[] {
  const chunks: string[] = [];
  let start = 0,
    count = 0;
  for (const match of text.matchAll(/\S+/g)) {
    if (count === maxWords) {
      chunks.push(text.slice(start, match.index));
      start = match.index;
      count = 0;
    }
    count++;
  }
  chunks.push(text.slice(start));
  return chunks;
}

// ── Public API ──

export async function detectEntities(
  text: string,
  options: RedactorOptions,
): Promise<DetectedEntity[]> {
  const types = options.entityTypes;
  const hits = await structured(text, types);
  for (const keyword of options.keywords ?? [])
    hits.push(...findAll(text, keyword));
  if (types.some((t) => ["name", "location", "organization"].includes(t))) {
    hits.push(...(await linguistic(text, types)));
    if (options.engine === "transformers")
      hits.push(...(await detectWithTransformers(text, types)));
  }
  return mergeRanges(text, hits);
}

export { applyRedactions } from "./redaction-ranges";
// ── File text extraction ──

export async function extractTextFromFile(file: File): Promise<string> {
  const ext = file.name.split(".").pop()?.toLowerCase();

  if (ext === "pdf") {
    return extractTextFromPdf(file);
  }

  // Read TXT and Markdown files as text.
  return file.text();
}

// ── Redact text file ──

export function createRedactedTextFile(
  originalName: string,
  redactedText: string,
): ConvertedFile {
  const ext = originalName.split(".").pop()?.toLowerCase() ?? "txt";
  const baseName = originalName.replace(/\.[^.]+$/, "");
  const mimeType = ext === "md" ? "text/markdown" : "text/plain";

  const encoder = new TextEncoder();
  const bytes = encoder.encode(redactedText);
  const arrayBuffer = bytes.buffer as ArrayBuffer;

  return {
    name: `${baseName}-redacted.${ext}`,
    blob: new Blob([arrayBuffer], { type: mimeType }),
    buffer: arrayBuffer,
  };
}
