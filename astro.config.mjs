// @ts-check
import { fileURLToPath } from "node:url";
import { copyFileSync, mkdirSync } from "node:fs";
import { defineConfig } from "astro/config";

import { splitAssets } from "./scripts/split-assets.mjs";
import wasm from "vite-plugin-wasm";

import react from "@astrojs/react";
import sitemap from "@astrojs/sitemap";

// Tesseract selects a sibling core file at runtime based on CPU support.
const ocrDir = new URL("./public/ocr/", import.meta.url);
mkdirSync(ocrDir, { recursive: true });
for (const path of [
  "tesseract.js/dist/worker.min.js",
  ...["", "simd-", "relaxedsimd-"].map(
    (variant) => `tesseract.js-core/tesseract-core-${variant}lstm.wasm.js`,
  ),
  ...["eng", "spa", "fra", "deu"].map(
    (lang) =>
      `@tesseract.js-data/${lang}/4.0.0_best_int/${lang}.traineddata.gz`,
  ),
]) {
  copyFileSync(
    new URL(import.meta.resolve(path)),
    new URL(path.split("/").pop() ?? "", ocrDir),
  );
}

const visionDir = new URL("./public/vision/", import.meta.url);
mkdirSync(visionDir, { recursive: true });
const vision = new URL(import.meta.resolve("@mediapipe/tasks-vision"));
for (const file of [
  "LICENSE",
  "NOTICE",
  "wasm/vision_wasm_module_internal.js",
  "wasm/vision_wasm_module_internal.wasm",
]) {
  copyFileSync(
    new URL(file, vision),
    new URL(file.replace("wasm/", ""), visionDir),
  );
}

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

// The pinned VTracer package ships wasm-bindgen glue for Node. Keep its
// generated bindings, replacing only CommonJS exports and the fs loader.
/** @returns {import("vite").Plugin} */
const vtracerBrowser = () => ({
  name: "localkit:vtracer-browser",
  enforce: "pre",
  transform(code, id) {
    if (
      !id
        .split("?")[0]
        .replaceAll("\\", "/")
        .endsWith("/@visioncortex/vtracer/pkg/vtracer_wasm.js")
    )
      return;
    const start = code.indexOf("const wasmPath =");
    if (start < 0 || !code.includes("exports.vectorize_rgba = vectorize_rgba;"))
      throw new Error("Unexpected VTracer bindings");
    return (
      code
        .slice(0, start)
        .replace("exports.vectorize_bytes = vectorize_bytes;", "")
        .replace(
          "exports.vectorize_rgba = vectorize_rgba;",
          "export { vectorize_rgba };",
        ) +
      `import init from "./vtracer_wasm_bg.wasm?init";
 const {exports:wasm}=await init(__wbg_get_imports());
 wasm.__wbindgen_start();`
    );
  },
});

// https://astro.build/config
export default defineConfig({
  site: "https://localkit.dev",
  trailingSlash: "always",

  vite: {
    resolve: {
      alias: {
        // Remark's browser decoder uses document. Its default export works in workers too.
        "decode-named-character-reference": fileURLToPath(
          import.meta.resolve("decode-named-character-reference"),
        ),
      },
    },
    plugins: [vtracerBrowser(), mupdfBrowserNodeShim(), wasm()],
    worker: {
      format: "es",
      // Match Astro's client asset URLs so workers share identical WASM binaries.
      rolldownOptions: {
        output: { assetFileNames: "_astro/[name].[hash][extname]" },
      },
      plugins: () => [vtracerBrowser(), mupdfBrowserNodeShim(), wasm()],
    },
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
        "@visioncortex/vtracer",
        "svgtidy",
      ],
    },
  },

  integrations: [
    react(),
    sitemap(),
    {
      name: "static-model-assets",
      hooks: {
        "astro:build:done": ({ dir }) => splitAssets(fileURLToPath(dir)),
      },
    },
  ],
});
