import { renderMarkdown } from "../../lib/render-markdown";
self.onmessage = ({
  data,
}: MessageEvent<{ source: string; allowImages: boolean }>) => {
  self.postMessage(renderMarkdown(data.source, data.allowImages));
};
