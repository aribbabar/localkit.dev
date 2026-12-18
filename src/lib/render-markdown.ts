import { fromHtml } from "hast-util-from-html";
import { sanitize, type Schema } from "hast-util-sanitize";
import { toHtml } from "hast-util-to-html";
import { marked } from "marked";
import { visit } from "unist-util-visit";

// Keep the default safe element list and checkbox requirements, but only
// permit resource URLs on images we explicitly handle below.
const schema: Schema = {
  attributes: {
    a: ["href", "title"],
    img: ["src", "alt", "title"],
    input: ["checked"],
    code: [["className", /^language-[\w-]+$/]],
    ol: ["start"],
    td: ["align"],
    th: ["align"],
  },
  protocols: { href: ["http", "https", "mailto"], src: ["https", "data"] },
  strip: ["script", "style", "iframe", "object", "template", "svg", "math"],
};

export function renderMarkdown(source: string, allowImages = false) {
  const raw = marked.parse(source, { async: false, gfm: true, breaks: true });
  // Parse into a plain JS tree so even the initial parse cannot fetch URLs.
  const tree = sanitize(fromHtml(raw, { fragment: true }), schema);
  let hasRemoteImages = false;
  const hideImages: (() => void)[] = [];
  visit(tree, "element", (node) => {
    if (node.tagName !== "img") return;
    const src = String(node.properties.src ?? "");
    if (/^data:image\/(png|gif|jpeg|webp|avif);base64,[\w+/=]+$/i.test(src))
      return;
    const remote = /^https:\/\//i.test(src) && URL.canParse(src);
    if (remote) hasRemoteImages = true;
    const hide = () => {
      node.tagName = "span";
      node.children = [
        { type: "text", value: `[Image: ${node.properties.alt || "blocked"}]` },
      ];
      node.properties = {};
    };
    if (remote && allowImages) {
      node.properties.referrerPolicy = "no-referrer";
      hideImages.push(hide);
    } else {
      hide();
    }
  });
  const preview = hideImages.length ? toHtml(tree) : undefined;
  for (const hide of hideImages) hide();
  return { html: toHtml(tree), preview, hasRemoteImages };
}
