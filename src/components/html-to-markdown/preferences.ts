import { getLocalStorage } from "../../lib/storage";

export interface HtmlToMdOptions {
  headingStyle: "atx" | "setext";
  bulletListMarker: "-" | "*" | "+";
  includeImages: boolean;
}
export const defaults: HtmlToMdOptions = {
  headingStyle: "atx",
  bulletListMarker: "-",
  includeImages: true,
};
const key = "localkit:html-to-markdown";

export function loadOptions(): HtmlToMdOptions {
  try {
    const saved = JSON.parse(getLocalStorage()?.getItem(key) ?? "{}");
    return {
      headingStyle: saved.headingStyle === "setext" ? "setext" : "atx",
      bulletListMarker:
        saved.bulletListMarker === "*" || saved.bulletListMarker === "+"
          ? saved.bulletListMarker
          : "-",
      includeImages:
        typeof saved.includeImages === "boolean"
          ? saved.includeImages
          : saved.stripImages !== true,
    };
  } catch {
    return defaults;
  }
}
export function saveOptions(options: HtmlToMdOptions) {
  try {
    getLocalStorage()?.setItem(key, JSON.stringify(options));
  } catch {
    /* Storage may be unavailable. */
  }
}
