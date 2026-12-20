import { readFileSync } from "node:fs";
import { test, expect } from "vitest";
const css = readFileSync("src/styles/tokens.css", "utf8");
function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const value = parseInt(hex.slice(i, i + 2), 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
for (const [theme, selector] of [
  ["dark", ":root"],
  ["light", '[data-theme="light"]'],
]) {
  test(theme + " text tokens remain readable on normal surfaces", () => {
    const block = css.split(selector)[1].split("}")[0];
    const colors = Object.fromEntries(
      [...block.matchAll(/--color-([\w-]+):\s*(#[\da-f]{6});/gi)].map(
        ([, name, hex]) => [name, luminance(hex)],
      ),
    );
    for (const text of ["text-primary", "text-secondary", "text-muted"]) {
      for (const bg of [
        "bg-primary",
        "bg-secondary",
        "bg-card",
        "bg-card-hover",
      ]) {
        const pair = [colors[text], colors[bg]];
        expect(
          (Math.max(...pair) + 0.05) / (Math.min(...pair) + 0.05),
          text + " on " + bg,
        ).toBeGreaterThanOrEqual(4.5);
      }
    }
  });
}
