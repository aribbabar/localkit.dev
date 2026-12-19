// @ts-check
import { fileURLToPath } from "node:url";
import { defineConfig } from "astro/config";

import wasm from "vite-plugin-wasm";

import react from "@astrojs/react";
import sitemap from "@astrojs/sitemap";

const mupdfBrowserShimPrefix = "\0localkit:mupdf-browser-node-shim:";

/** @param {string | undefined} importer */
const isMupdfDistImporter = (importer) => {
  return importer?.replaceAll("\\", "/").includes("/node_modules/mupdf/dist/");
};

/** @returns {import("vite").Plugin} */
const mupdfBrowserNodeShim = () => {
  return {
    name: "localkit:mupdf-browser-node-shim",
    enforce: "pre",
    /**
     * @param {string} source
     * @param {string | undefined} importer
     */
    resolveId(source, importer) {
      if (
        isMupdfDistImporter(importer) &&
        (source === "node:fs" || source === "module")
      ) {
        return `${mupdfBrowserShimPrefix}${source}`;
      }
    },
    /** @param {string} id */
    load(id) {
      if (id === `${mupdfBrowserShimPrefix}node:fs`) {
        return 'export const readFileSync = () => { throw new Error("node:fs is not available in the browser."); };';
      }

      if (id === `${mupdfBrowserShimPrefix}module`) {
        return 'export const createRequire = () => () => { throw new Error("module.createRequire is not available in the browser."); };';
      }
    },
  };
};

// https://astro.build/config
export default defineConfig({
  site: "https://localkit.dev",
  trailingSlash: "always",

  vite: {
    // Redaction runs on CPU inside its own worker. Skip the larger WebGPU runtime.
    resolve: {
      alias: {
        "onnxruntime-web/webgpu": "onnxruntime-web/wasm",
        // Remark's browser decoder uses document. Its default export works in workers too.
        "decode-named-character-reference": fileURLToPath(
          import.meta.resolve("decode-named-character-reference"),
        ),
      },
    },
    plugins: [mupdfBrowserNodeShim(), wasm()],
    worker: { format: "es", plugins: () => [mupdfBrowserNodeShim(), wasm()] },
    optimizeDeps: {
      include: [
        "jszip",
        "compromise",
        "docx",
        "unified",
        "rehype-parse",
        "rehype-remark",
        "remark-gfm",
        "remark-stringify",
      ],
      exclude: [
        "@ffmpeg/ffmpeg",
        "@ffmpeg/util",
        "mupdf",
        "@huggingface/transformers",
        "@wasm-fmt/clang-format",
        "esm-potrace-wasm",
        "svgtidy",
      ],
    },
  },

  integrations: [react(), sitemap()],
});
