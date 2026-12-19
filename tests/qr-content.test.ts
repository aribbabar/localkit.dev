import { expect, it } from "vitest";
import { parseQrContent as parse } from "../src/lib/qr-content";
it.each([
  "javascript:alert(1)",
  "data:text/html,x",
  "https://",
  "https://example.com@other.example",
  "geo:100,200",
  "tel:123;foo",
  "  🎶\n次  ",
  "WIFI:broken",
])("preserves raw text without an action for %s", (text) => {
  expect(parse(text)).toEqual({ type: "Text", fields: [["Text", text]] });
});
it("handles escaped Wi-Fi credentials", () => {
  expect(parse(String.raw`WIFI:P:a\;b\\c;S:Guest;;`).maskedRaw).toBe(
    "WIFI:P:••••••••;S:Guest;;",
  );
  expect(
    parse(String.raw`WIFI:T:WPA;S:Demo\;Guest;P:a\:b\\c;;`).fields,
  ).toEqual([
    ["Network", "Demo;Guest"],
    ["Security", "WPA"],
    ["Password", "a:b\\c"],
  ]);
});
it("only includes visible email fields in actions", () => {
  expect(
    parse("mailto:test@example.com?subject=Test%20me&bcc=evil@example.com")
      .action?.href,
  ).toBe("mailto:test@example.com?subject=Test%20me");
});
it("handles folded contact fields", () => {
  expect(
    parse("BEGIN:VCARD\r\nFN:Ada\r\n  Test\r\nTEL;TYPE=CELL:1234\r\nEND:VCARD")
      .fields,
  ).toEqual([
    ["Name", "Ada Test"],
    ["Phone", "1234"],
  ]);
});
it("encodes message content", () => {
  expect(parse("SMSTO:+123:a&b").action?.href).toBe("sms:+123?body=a%26b");
});
