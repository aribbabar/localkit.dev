# LocalKit web audit · December 18, 2026

Address Markdown preview privacy and HTML handling first. The next two priorities are keyboard access in the pricing dialog and text composition in editable fields.

## High priority

### 1. Markdown images can contact external hosts without consent

The [tool page](../src/pages/tools/markdown-preview.astro#L123) promises that nothing leaves the browser. In the live [preview](../src/components/markdown-preview/MarkdownPreviewApp.tsx#L227), entering an ordinary Markdown image targeting `https://image.invalid/test.png` immediately generated a browser request. Playwright intercepted and aborted it before transmission. This shows a request attempt, not an upload of the document.

Default to local previews. Replace remote images with placeholders and offer explicit opt-in before loading them. Enforce that policy for raw HTML and other resource attributes too. A restricted preview frame with its own resource policy can provide a second layer of protection. Sanitization alone can still allow images.

**Verify** by intercepting requests while pasting Markdown and HTML with remote resources. Expect zero external requests until consent, including during parsing.

### 2. Parsed Markdown reaches the page and export without sanitization

[renderMarkdown](../src/lib/markdown.ts#L17) returns the parser output directly. [Marked warns that its output is unsanitized](https://marked.js.org/). The [component](../src/components/markdown-preview/MarkdownPreviewApp.tsx#L65) uses the same string for live HTML insertion, copying and download. Pasted content can therefore introduce active HTML. This is a source review finding. No exploit was attempted.

Apply an allowlist after parsing and before using the result. Use a maintained sanitizer such as DOMPurify for consistent serialized output. If using [Element.setHTML](https://developer.mozilla.org/en-US/docs/Web/API/Element/setHTML) for the preview, feature-detect it, retain a sanitizer fallback and cover copy and download separately. Preserve tables, code and task checkboxes.

**Verify** that unsafe elements, event attributes and unsafe URL schemes are absent from all three outputs. Test the network policy independently.

## Medium priority

### 3. Keyboard focus leaves the open pricing dialog

In the LLM cost calculator, open **Add model**. The [form](../src/components/llm-cost-calculator/LlmCostCalculatorApp.tsx#L456) correctly focuses its first input. In Chromium, six Tab presses moved focus to a background link while the dialog stayed open. The [shared modal](../src/components/ui/Modal.tsx#L35) declares modal semantics but leaves the page interactive.

Use a native dialog opened with `showModal()`. Keep the title and description relationships, synchronize cancel and close with React state and restore focus to the opener. Check Tab and Shift+Tab in both add and edit modes, then Escape and backdrop dismissal.

### 4. Confirming composed text can save or select prematurely

The [metadata editor](../src/components/image-metadata/ImageMetadataTool.tsx#L738) saves on Enter. The [model autocomplete](../src/components/ui/Autocomplete.tsx#L116) independently intercepts Enter to select a result. Neither checks whether the user is confirming an input method editor (IME) candidate. The scan flagged the editor. Manual review found the autocomplete.

Leave composition keystrokes to the browser. For Enter, check React’s `event.nativeEvent.isComposing` and the Safari compatibility case `event.nativeEvent.keyCode === 229` before preventing default or acting. Verify with a Japanese or Chinese IME that candidate confirmation preserves the current edit and a subsequent Enter performs the action.

## Lower priority

| Location                                                                      | Recommendation                                                                                                                                                                                                                |
| ----------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Theme setup](../src/layouts/Layout.astro#L54)                                | CSS already sets color-scheme. Add early color-scheme metadata and synchronize it on startup, manual changes and system changes at lines 54, 117 and 133. Check first paint with a saved override opposite the OS preference. |
| [Scrollbars](../src/styles/global.css#L85)                                    | The three WebKit matches form one styling rule set. Prefer standard scrollbar-color and scrollbar-width where supported. Preserve native sizing for accessibility and isolate vendor fallbacks behind feature checks.         |
| [Image conversion](../src/lib/imagemagick.ts#L191)                            | Keep the current conversion message and preserve the caught error as its cause for local diagnostics. Check worker serialization separately.                                                                                  |
| [QR preview](../src/components/qr-code-generator/QrCodeGeneratorApp.tsx#L127) | Clear the preview div with replaceChildren() before appending the new QR code. Verify regenerating leaves one preview.                                                                                                        |
| [Redactor](../src/lib/redactor.ts#L334)                                       | The input is an array. Use toSorted() if supported by target browsers. Preserve descending offsets and input immutability.                                                                                                    |
| [Worker client](../src/workers/client.ts#L39)                                 | Promise.withResolvers() can simplify cancellation. Retain the current implementation for unsupported browsers. Test simultaneous cancellation and retry before changing it.                                                   |

## Coverage and evidence

[Modern Web Guidance](https://github.com/GoogleChrome/modern-web-guidance) CLI 1.0.5 scanned the repository root with `npx -y modern-web-guidance@latest legacy-scan . --json`. It checked 126 files and skipped 36 documentation and test files. Its 52 deterministic rules cover 38 guides, roughly 20% of the guidance catalog. All 10 matches met the review criteria, yielding seven topics after grouping scrollbar and theme matches. Four JavaScript suggestions are maintenance opportunities.

Additional review covered preview rendering, keyboard focus and composition handlers. Playwright used the existing local dist build with Chromium headless shell 1255 and blocked external requests. Only the image request and focus escape were reproduced in a browser. This audit did not measure performance, test other browsers or run the full regression suite.
