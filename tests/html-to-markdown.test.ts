import { it, expect } from "vitest";
import { convertHtmlToMarkdown as convert } from "../src/lib/html-to-markdown";
import { defaults } from "../src/components/html-to-markdown/preferences";

it("keeps headerless rows as data and escapes pipes inside cells", () => {
  const text = convert(
    "<table><tr><td>North | South</td><td>42</td></tr></table>",
    defaults,
  );
  expect(text).not.toContain("<table>");
  expect(text.split("\n")).toHaveLength(3);
  expect(text.split("\n")[2]).toContain("North \\| South");
  expect(text).toContain("42");
});
it("preserves hard breaks without starting a new paragraph", () => {
  expect(convert("<p>Alpha<br>Beta</p>", defaults)).toBe("Alpha\\\nBeta");
});
it("supports malformed lists and chosen heading and bullet styles", () => {
  expect(
    convert("<h1>Title</h1><ul><li>First<li>Next<ul><li>Nested</ul></ul>", {
      ...defaults,
      headingStyle: "setext",
      bulletListMarker: "+",
    }),
  ).toBe("Title\n=====\n\n+ First\n+ Next\n  + Nested");
});
it("converts task lists, strikethrough, code blocks and inline links", () => {
  const text = convert(
    '<ul><li><input type="checkbox" checked>Done</li></ul><p><del>Old</del> <a href="/path">link</a></p><pre><code class="language-js">a &lt; b</code></pre>',
    defaults,
  );
  expect(text).toContain("- [x] Done");
  expect(text).toContain("~~Old~~ [link](/path)");
  expect(text).toContain("```js\na < b\n```");
});
it("drops active content and preserves image references only when requested", () => {
  const html =
    '<html><head><title>Title</title><style>bad</style></head><body><script>bad()</script><p style="color:red">Safe</p><img src="https://example.org/photo.png" alt="Photo"><iframe>bad</iframe></body></html>';
  expect(convert(html, defaults)).toBe(
    "Safe\n\n![Photo](https://example.org/photo.png)",
  );
  expect(convert(html, { ...defaults, includeImages: false })).toBe("Safe");
  expect(convert('<a href="javascript:bad()">Click</a>', defaults)).toBe(
    "Click",
  );
});
