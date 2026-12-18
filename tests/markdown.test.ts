import { expect, it } from "vitest";
import { renderMarkdown } from "../src/lib/render-markdown";
import { wrapHtmlDocument } from "../src/lib/markdown";

it("keeps GFM formatting and disabled task checkboxes", () => {
  const { html } = renderMarkdown(
    "- [x] Done\n\n|A|B|\n|-|-|\n|1|2|\n\n~~~js\n42\n~~~",
  );
  expect(html).toContain("<table>");
  expect(html).toContain('class="language-js"');
  expect(html).toContain('type="checkbox"');
  expect(html).toContain("disabled");
  expect(html).toContain("checked");
});

it("removes active markup and resource attributes from pasted HTML", () => {
  const { html } = renderMarkdown(
    '<style>body{color:red}</style>\n\n<p style="color:red" onclick="test()">Keep</p><iframe src="https://example.org"></iframe><a href="javascript:void(0)">link</a><source srcset="https://example.org">',
  );
  expect(html).toContain("<p>Keep</p>");
  expect(html).not.toMatch(
    /style|onclick|iframe|javascript:|srcset|example.org/,
  );
});

it("limits consent to the preview and keeps embedded raster images", () => {
  const source =
    '![Photo](https://example.org/photo.png)\n\n<img src="data:image/png;base64,AAAA">';
  const blocked = renderMarkdown(source);
  const allowed = renderMarkdown(source, true);
  expect(blocked.hasRemoteImages).toBe(true);
  expect(blocked.html).toContain("[Image: Photo]");
  expect(blocked.html).toContain("data:image/png");
  expect(allowed.preview).toContain("https://example.org/photo.png");
  expect(allowed.html).toBe(blocked.html);
  expect(wrapHtmlDocument(allowed.html)).not.toContain("example.org");
});
