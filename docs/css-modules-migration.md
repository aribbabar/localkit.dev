# CSS Modules migration

Preserve LocalKit's appearance, keyboard behavior, theme switching, responsive layouts and browser-only tool processing. Keep the existing utilities available until the replacement has passed a production build and visual checks.

1. Establish the baseline with production CSS sizes, Vitest, Playwright and full-page screenshots for every built route in both themes at 375, 768, 1024 and 1440 pixels. Include representative interactive states.
2. Separate tokens, typography, prose and the browser reset from global defaults. Preserve theme variable names and existing font loading.
3. Convert shared UI first, including dialogs, autocomplete and cancellation. Share recurring patterns across tools.
4. Convert the layout, navigation, catalog, docs and route wrappers. Use attributes for filter state and custom properties for accents.
5. Convert tools in groups, covering text tools, generators, calculators, image and SVG tools, PDF, video and redaction. Extend existing modules. Check input, progress, errors, exports and responsive behavior.
6. Audit dynamic classes and test selectors, enable the replacement reset and disable the framework integration. Compare against the baseline and investigate differences.
7. Uninstall both Tailwind packages, refresh the lockfile and contributor notes, run type checking, formatting, unit tests, production build and browser tests. Capture the final review gallery and report any outstanding differences.

## Completed migration

The application now uses 46 CSS Modules. The global entry point imports typography, tokens, the reset and document prose. The reset sits in a low-priority cascade layer so that component spacing wins regardless of stylesheet loading order. Both Tailwind packages and the Vite integration have been removed.

The production build emits 39 pages. Before migration there was a single 91,574-byte external CSS asset. The new build emits 20 external CSS assets totaling 199,222 bytes. Routes load a subset of these files. Counting linked and inline CSS before compression, individual pages use 40,189 to 61,106 bytes, including 50,623 bytes on the homepage.

All 232 unit tests and 45 browser tests passed in the migrated project. The browser suite now covers category selection during search. Markdown preview and password tests use stable data attributes. The initial redactor test exposed an early click while text extraction was still pending. The Scan button now waits for extracted text.

## Reviewing screenshots

Run `npm run build` followed by `npm run screenshots`. Set `CHROMIUM_PATH` to a local Chromium executable if the Playwright browser is unavailable. The script creates `review/final/index.html` with 312 full-page captures and 10 interactive views. The review folder is excluded from Git. To capture a separate comparison set, pass an output directory with `npm run screenshots -- review/comparison`.

The original migration baseline is available locally at `review/baseline/index.html`. Both sets cover the same 39 routes and eight viewport/theme combinations. The docs overview now describes CSS Modules. The HTML and path converter examples have minor punctuation spacing changes. Generated paragraphs, passwords and the animated SVG sample vary across runs. Preserve the baseline when comparing future changes.
