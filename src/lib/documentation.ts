import { getEntry } from "astro:content";
import { tools } from "../data/tools";

const sections: Record<string, string> = {
  "images-to-pdf": "pdf-tools/#create-a-pdf-from-images",
  "compress-pdf": "pdf-tools/#compress-a-pdf",
  "pdf-to-word": "pdf-tools/#convert-pdf-to-word",
};

export async function documentationHref(pathname: string) {
  const slug = pathname.match(/^\/tools\/([^/]+)\/?$/)?.[1];
  if (!slug) return "/docs/";
  if (Object.hasOwn(sections, slug)) return "/docs/" + sections[slug];
  if (tools.some((tool) => tool.slug === slug && tool.category === "data"))
    return "/docs/csv-tools/#" + slug;
  return (await getEntry("docs", slug)) ? "/docs/" + slug + "/" : "/docs/";
}
