import type { Root } from "hast";
import { visit } from "unist-util-visit";
import { unified } from "unified";
import rehypeParse from "rehype-parse";
import rehypeRemark from "rehype-remark";
import remarkGfm from "remark-gfm";
import remarkStringify from "remark-stringify";
import { sanitize, defaultSchema } from "hast-util-sanitize";
import type { HtmlToMdOptions } from "../components/html-to-markdown/preferences";

export function convertHtmlToMarkdown(
  html: string,
  options: HtmlToMdOptions,
): string {
  // Parse a detached syntax tree, never browser elements that can load resources.
  const processor = unified()
    .use(rehypeParse, { fragment: true })
    .use(
      () => (tree: Root) =>
        sanitize(tree, {
          tagNames: defaultSchema.tagNames?.filter(
            (tag) => options.includeImages || tag !== "img",
          ),
          attributes: {
            a: ["href", "title"],
            img: ["src", "alt", "title"],
            input: ["checked"],
            code: [["className", /^language-[\w-]+$/]],
            ol: ["start"],
            td: ["align", "colSpan", "rowSpan"],
            th: ["align", "colSpan", "rowSpan"],
          },
          protocols: {
            href: ["http", "https", "mailto", "tel"],
            src: ["http", "https"],
          },
          strip: [
            "script",
            "style",
            "iframe",
            "object",
            "template",
            "svg",
            "math",
            "title",
            "noscript",
          ],
        }) as Root,
    )
    .use(() => (tree: Root) => {
      visit(tree, "element", (node) => {
        if (node.tagName === "a" && !node.properties.href)
          node.tagName = "span";
        if (node.tagName === "img" && !node.properties.src) {
          node.tagName = "span";
          node.children = [
            { type: "text", value: String(node.properties.alt ?? "") },
          ];
        }
      });
    })
    .use(rehypeRemark)
    .use(remarkGfm)
    .use(remarkStringify, {
      setext: options.headingStyle === "setext",
      bullet: options.bulletListMarker,
      fences: true,
      listItemIndent: "one",
    });
  return String(processor.processSync(html)).trimEnd();
}
