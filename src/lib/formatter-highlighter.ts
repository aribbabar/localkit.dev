import {
  createBundledHighlighter,
  createSingletonShorthands,
  guessEmbeddedLanguages,
} from "shiki/core";
import { createOnigurumaEngine } from "shiki/engine/oniguruma";

// Explicit imports keep unused Shiki grammars and themes out of the build.
const languages = {
  javascript: () => import("shiki/langs/javascript.mjs"),
  jsx: () => import("shiki/langs/jsx.mjs"),
  typescript: () => import("shiki/langs/typescript.mjs"),
  tsx: () => import("shiki/langs/tsx.mjs"),
  html: () => import("shiki/langs/html.mjs"),
  vue: () => import("shiki/langs/vue.mjs"),
  "angular-html": () => import("shiki/langs/angular-html.mjs"),
  handlebars: () => import("shiki/langs/handlebars.mjs"),
  css: () => import("shiki/langs/css.mjs"),
  less: () => import("shiki/langs/less.mjs"),
  scss: () => import("shiki/langs/scss.mjs"),
  json: () => import("shiki/langs/json.mjs"),
  graphql: () => import("shiki/langs/graphql.mjs"),
  yaml: () => import("shiki/langs/yaml.mjs"),
  markdown: () => import("shiki/langs/markdown.mjs"),
  mdx: () => import("shiki/langs/mdx.mjs"),
  c: () => import("shiki/langs/c.mjs"),
  cpp: () => import("shiki/langs/cpp.mjs"),
  java: () => import("shiki/langs/java.mjs"),
  csharp: () => import("shiki/langs/csharp.mjs"),
  "objective-c": () => import("shiki/langs/objective-c.mjs"),
  proto: () => import("shiki/langs/proto.mjs"),
};
const themes = {
  "github-dark": () => import("shiki/themes/github-dark.mjs"),
  "github-light": () => import("shiki/themes/github-light.mjs"),
  dracula: () => import("shiki/themes/dracula.mjs"),
  nord: () => import("shiki/themes/nord.mjs"),
  "one-dark-pro": () => import("shiki/themes/one-dark-pro.mjs"),
  "catppuccin-mocha": () => import("shiki/themes/catppuccin-mocha.mjs"),
  "catppuccin-latte": () => import("shiki/themes/catppuccin-latte.mjs"),
  "vitesse-dark": () => import("shiki/themes/vitesse-dark.mjs"),
  "vitesse-light": () => import("shiki/themes/vitesse-light.mjs"),
  monokai: () => import("shiki/themes/monokai.mjs"),
  "tokyo-night": () => import("shiki/themes/tokyo-night.mjs"),
  "solarized-dark": () => import("shiki/themes/solarized-dark.mjs"),
  "solarized-light": () => import("shiki/themes/solarized-light.mjs"),
  "min-dark": () => import("shiki/themes/min-dark.mjs"),
  "min-light": () => import("shiki/themes/min-light.mjs"),
  "synthwave-84": () => import("shiki/themes/synthwave-84.mjs"),
  "night-owl": () => import("shiki/themes/night-owl.mjs"),
  "rose-pine": () => import("shiki/themes/rose-pine.mjs"),
  "rose-pine-dawn": () => import("shiki/themes/rose-pine-dawn.mjs"),
  houston: () => import("shiki/themes/houston.mjs"),
};
export type FormatterGrammar = keyof typeof languages;
export type FormatterTheme = keyof typeof themes;

const createHighlighter = createBundledHighlighter({
  langs: {
    ...languages,
    js: languages.javascript,
    ts: languages.typescript,
    md: languages.markdown,
    yml: languages.yaml,
    cs: languages.csharp,
    gql: languages.graphql,
  },
  themes,
  engine: () => createOnigurumaEngine(import("shiki/wasm")),
});
export const { codeToHtml } = createSingletonShorthands(createHighlighter, {
  guessEmbeddedLanguages,
});
