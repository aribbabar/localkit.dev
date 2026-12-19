import * as m from "mupdf";
import { inspectPdf, redactPdf } from "../src/lib/redaction-pdf";
import { findAll, mergeRanges, span } from "../src/lib/redaction-ranges";
import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";
import {
  detectEntities,
  applyRedactions,
  createRedactedTextFile,
  type EntityType,
} from "../src/lib/redactor";

describe("Redactor Tool Tests", () => {
  const sampleTxtPath = path.join(__dirname, "redactor", "sample.txt");

  const sampleTxt = fs.readFileSync(sampleTxtPath, "utf8");

  describe("Entity Detection", () => {
    it("should detect entities using the compromise engine", async () => {
      const entityTypes: EntityType[] = ["name", "email", "phone", "ssn"];

      const entities = await detectEntities(sampleTxt, {
        engine: "compromise",
        entityTypes,
        style: "placeholder",
      });

      expect(entities).toBeDefined();
      expect(Array.isArray(entities)).toBe(true);

      const typesFound = entities.map((e) => e.type);
      expect(typesFound).toContain("email");
      expect(typesFound).toContain("phone");
      expect(typesFound).toContain("ssn");

      // Specifically check some expected values from sample.txt
      const emails = entities
        .filter((e) => e.type === "email")
        .map((e) => e.text);
      expect(emails).toContain("david.parker87@examplemail.com");

      const phones = entities
        .filter((e) => e.type === "phone")
        .map((e) => e.text);
      expect(phones.some((p) => p.includes("410") && p.includes("555"))).toBe(
        true,
      );

      const ssns = entities.filter((e) => e.type === "ssn").map((e) => e.text);
      expect(ssns).toContain("493-72-1184");
    });
  });

  describe("Apply Redactions", () => {
    it("should replace text with placeholders", () => {
      const text =
        "Hello, my email is test@example.com and my phone is 555-1234.";
      const entities = [
        {
          type: "email" as EntityType,
          text: "test@example.com",
          start: 19,
          end: 35,
        },
        { type: "phone" as EntityType, text: "555-1234", start: 52, end: 60 },
      ];

      const result = applyRedactions(text, entities, "placeholder");
      expect(result).toBe(
        "Hello, my email is [EMAIL] and my phone is [PHONE].",
      );
    });

    it("should replace text with blackbox", () => {
      const text = "My SSN is 123-45-6789.";
      const entities = [
        { type: "ssn" as EntityType, text: "123-45-6789", start: 10, end: 21 },
      ];

      const result = applyRedactions(text, entities, "blackbox");
      const blackbox = "\u2588\u2588\u2588\u2588\u2588\u2588";
      expect(result).toBe(`My SSN is ${blackbox}.`);
    });
  });

  describe("File Handling", () => {
    it("should create a redacted text file properly", () => {
      const redactedText = "Some text with [EMAIL]";

      const result = createRedactedTextFile("test.txt", redactedText);
      expect(result.name).toBe("test-redacted.txt");
      expect(result.blob).toBeInstanceOf(Blob);
      expect(result.blob.type).toBe("text/plain");
      expect(result.buffer).toBeInstanceOf(ArrayBuffer);
    });
  });
});
const options = {
  engine: "compromise",
  entityTypes: ["email", "phone", "ssn", "card", "name"] as EntityType[],
  style: "placeholder",
} as const;
it("keeps international prefixes, extensions and labelled identifiers", async () => {
  const text =
    "Call +44 20 7946 0958 or +91 98765 43210. Call (415) 555-0132 ext. 82. Order 1234567. Account: 123456789. SSN: 123456789. Card: 4242 4242 4242 4242.";
  const matches = await detectEntities(text, options);
  expect(applyRedactions(text, matches, "placeholder")).toBe(
    "Call [PHONE] or [PHONE]. Call [PHONE]. Order 1234567. Account: 123456789. SSN: [SSN]. Card: [CARD].",
  );
  expect(await detectEntities("4242 4242 4242 4243", options)).toHaveLength(0);
});
it("handles literal keywords, overlap and repeated occurrences", async () => {
  const text = "A+B and a+b";
  expect(findAll("Ann and Annual", "Ann")).toHaveLength(1);
  expect(await detectEntities(text, { ...options, keywords: ["A+B"] })).toEqual(
    findAll(text, "A+B"),
  );
  expect(mergeRanges(text, [span(text, 0, 3), span(text, 2, 7)])).toEqual([
    span(text, 0, 7),
  ]);
});

function fixture() {
  const doc = new m.PDFDocument();
  const font = doc.addSimpleFont(new m.Font("Helvetica"));
  doc.insertPage(
    -1,
    doc.addPage(
      [0, 0, 320, 160],
      0,
      { Font: { F: font } },
      "BT /F 16 Tf 20 100 Td (Ann and Ann) Tj ET",
    ),
  );
  doc.insertPage(
    -1,
    doc.addPage(
      [0, 0, 320, 160],
      0,
      { Font: { F: font } },
      "BT /F 16 Tf 20 100 Td (Annual budget) Tj ET",
    ),
  );
  doc.setMetaData("info:Author", "Hidden Author");
  doc.insertEmbeddedFile(
    "private.txt",
    doc.addEmbeddedFile(
      "private.txt",
      "text/plain",
      "classified",
      new Date(),
      new Date(),
      false,
    ),
  );
  return new File(
    [doc.saveToBuffer("compress").asUint8Array().slice()],
    "notes.pdf",
    { type: "application/pdf" },
  );
}
it("removes source objects and masks one precise occurrence", async () => {
  const file = fixture();
  const { text, pages, attachments } = await inspectPdf(file);
  expect(attachments).toBe(1);
  const out = await redactPdf(file, [span(text, 0, 3)], "blackbox");
  const doc = new m.PDFDocument(out.buffer);
  expect(doc.getMetaData("info:Author")).toBeFalsy();
  expect(doc.getEmbeddedFiles()).toEqual({});
  expect(doc.countPages()).toBe(2);
  for (let i = 1; i < doc.countObjects(); i++) {
    const obj = doc.newIndirect(i);
    if (obj.isStream() && obj.get("Subtype").asName() !== "Image") {
      expect(
        new TextDecoder().decode(obj.readStream().asUint8Array()),
      ).not.toMatch(/Ann|classified/);
    }
  }
  function isBlack(page: number, offset: number) {
    const pix = doc
      .loadPage(page)
      .toPixmap(m.Matrix.identity, m.ColorSpace.DeviceRGB);
    const box = pages[page].boxes[offset]!;
    const x = Math.floor((box[0] + box[2]) * 160),
      y = Math.floor(box[1] * 160 + 2);
    return pix.getPixels()[y * pix.getStride() + x * 3] === 0;
  }
  expect(isBlack(0, 0)).toBe(true);
  expect(isBlack(0, 8)).toBe(false);
  expect(isBlack(1, 0)).toBe(false);
  await expect(
    redactPdf(file, [span("Wrong", 0, 5)], "blackbox"),
  ).rejects.toThrow("changed");
  const scanned = await inspectPdf(new File([out.blob], "scan.pdf"));
  expect(scanned.pages[0].images).toBe(true);
  expect(scanned.text.trim()).toBe("");
});
describe("structured redaction boundaries", () => {
  it.each<[EntityType, string, string]>([
    ["email", "jo.o'neil@example.org", "[EMAIL]"],
    ["email", "📧 josé@example.org.", "📧 [EMAIL]."],
    ["email", "jo+invoices@example.org", "[EMAIL]"],
    ["email", "mailto:josé@example.org", "mailto:[EMAIL]"],
    [
      "email",
      "https://example.org?to=person@example.org",
      "https://example.org?to=[EMAIL]",
    ],
    ["url", "Visit example.org/team", "Visit [URL]"],
    ["url", "[notes](https://example.org/notes_(draft))", "[notes]([URL])"],
    ["url", "maya@example.org", "maya@example.org"],
    ["ssn", "SSN: 123456789", "SSN: [SSN]"],
    ["ssn", "123456789", "123456789"],
    ["ssn", "Order ID: 123-45-6789", "Order ID: 123-45-6789"],
    [
      "ssn",
      "Order ID: 123-45-6789 / SSN: 123-45-6789",
      "Order ID: 123-45-6789 / SSN: [SSN]",
    ],
    ["card", "4242 4242 4242 4242", "[CARD]"],
    ["card", "4242 4242 4242 4242 02/30", "[CARD] 02/30"],
    ["card", "3782 822463 10005 and 4111-1111-1111-1111", "[CARD] and [CARD]"],
    ["card", "42424242424242420000", "42424242424242420000"],
    ["card", "4242 4242 4242 4243 02/30", "4242 4242 4242 4243 02/30"],
    [
      "address",
      "123 Main St, Apt 4B, Boston, MA 02110",
      "[ADDRESS], Boston, MA 02110",
    ],
    [
      "address",
      "221B Baker Street, London NW1 6XE",
      "[ADDRESS], London NW1 6XE",
    ],
    ["address", "10 Downing Street", "[ADDRESS]"],
    ["address", "12 Rue de la Paix, Paris", "[ADDRESS], Paris"],
    ["address", "PO Box 153", "[ADDRESS]"],
    ["phone", "Call +44 20 7946 0958", "Call [PHONE]"],
    ["phone", "020 7946 0958", "[PHONE]"],
    ["phone", "Order 1234567", "Order 1234567"],
  ])("checks %s in %s", async (type, text, expected) => {
    const hits = await detectEntities(text, {
      ...options,
      entityTypes: [type],
    });
    expect(applyRedactions(text, hits, "placeholder")).toBe(expected);
    for (const hit of hits)
      expect(text.slice(hit.start, hit.end)).toBe(hit.text);
  });
});
