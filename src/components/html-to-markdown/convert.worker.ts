import { convertHtmlToMarkdown } from "../../lib/html-to-markdown";
import type { HtmlToMdOptions } from "./preferences";

self.onmessage = ({
  data,
}: {
  data: { source: string; options: HtmlToMdOptions };
}) => {
  try {
    self.postMessage({
      output: convertHtmlToMarkdown(data.source, data.options),
    });
  } catch {
    self.postMessage({ error: "Could not convert this HTML." });
  }
};
