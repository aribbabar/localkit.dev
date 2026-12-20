import { createHash } from "node:crypto";
import { createServer } from "node:http";
import { once } from "node:events";
import { test, expect, type Page } from "@playwright/test";
import { gzipSync } from "node:zlib";
import {
  createReadStream,
  statSync,
  readFileSync,
  readdirSync,
  existsSync,
} from "node:fs";
import { tools } from "../../src/data/tools";

const errors: string[] = [];
test.beforeEach(({ page }) => {
  errors.length = 0;
  page.context().on("request", (request) => {
    const url = new URL(request.url());
    if (!["http:", "https:"].includes(url.protocol)) return;
    if (
      request.method() !== "GET" ||
      !["127.0.0.1", "huggingface.co", "cdn.jsdelivr.net"].includes(
        url.hostname,
      )
    )
      errors.push(request.method() + " " + url.origin);
  });
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("response", (r) => {
    if (r.status() >= 400) errors.push(r.url());
  });
});
test.afterEach(() => expect(errors).toEqual([]));
async function openTool(page: Page, slug: string) {
  await page.goto("/tools/" + slug + "/");
  await page.locator("astro-island:not([ssr])").first().waitFor();
}

const routes = tools.map((tool) => tool.slug);
test("only on-demand parsers, grammars and ML engines exceed 500 kB", () => {
  const limits: [RegExp, number][] = [
    [/^flow\./, 1900],
    [/^typescript\./, 950],
    [/^cpp\./, 850],
    [/^(?:transformers\.web|transcribe\.worker|remove\.worker)-/, 600],
  ];
  for (const file of readdirSync("dist/_astro")) {
    if (!file.endsWith(".js")) continue;
    const limit = limits.find(([pattern]) => pattern.test(file))?.[1] ?? 500;
    expect(statSync("dist/_astro/" + file).size, file).toBeLessThanOrEqual(
      limit * 1000,
    );
  }
});

test("catalog and dedicated PDF actions cover every route", () => {
  expect([...routes].sort()).toEqual(readdirSync("dist/tools").sort());
});

test("tool panels align with the navigation and footer", async ({ page }) => {
  for (const slug of routes) {
    await openTool(page, slug);
    for (const width of [1440, 1024, 768, 375, 320]) {
      await page.setViewportSize({ width, height: 900 });
      const edges = await page.evaluate(() => {
        function bounds(selector: string) {
          const rect = document
            .querySelector(selector)!
            .getBoundingClientRect();
          return [rect.left, rect.right];
        }
        return {
          navigation: [
            bounds("nav > div > :first-child")[0],
            bounds("nav > div > :last-child")[1],
          ],
          panel: bounds("main astro-island > :first-child"),
          footer: bounds("footer > div > :first-child"),
        };
      });
      expect(edges.panel, slug + " at " + width).toEqual(edges.navigation);
      expect(edges.panel, slug + " at " + width).toEqual(edges.footer);
    }
  }
});

for (const slug of routes)
  test("mobile hydration and JS budget " + slug, async ({ page, baseURL }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const scripts = new Set<string>();
    page.on("request", (r) => {
      const url = new URL(r.url());
      if (!["http:", "https:"].includes(url.protocol)) return;
      if (url.origin !== baseURL) errors.push(url.origin);
      if (url.pathname.endsWith(".js")) scripts.add(url.pathname);
      if (url.pathname.endsWith(".wasm")) errors.push(url.pathname);
    });
    await openTool(page, slug);
    await page.waitForLoadState("networkidle");
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(390);
    const size = [...scripts].reduce(
      (n, path) => n + gzipSync(readFileSync("dist" + decodeURI(path))).length,
      0,
    );
    console.log(slug, Math.round(size / 1024), "KiB JS");
    const budgetKiB = tools.some(
      (tool) => tool.slug === slug && tool.category === "data",
    )
      ? 100
      : 110;
    expect(size).toBeLessThan(budgetKiB * 1024);
  });
test("password is only generated after mount", async ({ browser, page }) => {
  const staticPage = await browser.newPage({ javaScriptEnabled: false });
  await staticPage.goto("http://127.0.0.1:4388/tools/password-generator/");
  await expect(staticPage.locator("[data-password-output]")).toContainText(
    "Generating",
  );
  await staticPage.close();
  await openTool(page, "password-generator");
  await expect(page.locator("[data-password-output]")).toHaveText(/^.{16}$/);
});
test("pay-calculator preserves precision and recalculates overtime", async ({
  page,
}) => {
  await openTool(page, "pay-calculator");
  await expect(page.getByText("$28.85", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Hourly", exact: true }).click();
  await expect(page.getByText("$60,000", { exact: true })).toBeVisible();
  await page.getByLabel("Hourly pay", { exact: true }).fill("40");
  const overtime = page.getByLabel("Overtime hrs / week", { exact: true });
  const multiplier = page.getByLabel("Multiplier", { exact: true });
  await expect(multiplier).toBeDisabled();
  await overtime.fill("5");
  await expect(page.getByText("$98,800", { exact: true })).toBeVisible();
  await multiplier.fill("2");
  await expect(page.getByText("$104,000", { exact: true })).toBeVisible();
  await overtime.fill("0");
  await expect(multiplier).toBeDisabled();
  await expect(page.getByText("$83,200", { exact: true })).toBeVisible();
});

test("pay-calculator compares two named jobs and restores changes", async ({
  page,
}) => {
  await openTool(page, "pay-calculator");
  await page.getByRole("button", { name: "Hourly", exact: true }).click();
  await page.getByLabel("Hourly pay", { exact: true }).fill("40");
  await page.getByRole("button", { name: "Compare", exact: true }).click();
  await expect(page.getByText("Equal annual pay")).toBeVisible();
  await page.getByLabel("Scenario A name").fill("Current job");
  await page.getByLabel("Scenario B name").fill("New offer");
  const offer = page.getByRole("region", { name: "Scenario B", exact: true });
  await offer.getByRole("button", { name: "Annual", exact: true }).click();
  await offer.getByLabel("Annual pay", { exact: true }).fill("90000");
  await offer.getByRole("button", { name: /Contract/ }).click();
  for (const text of [
    "New offer pays more",
    "+$6,800",
    "+$566.67",
    "+8.17%",
    "$45",
  ]) {
    await expect(page.getByText(text, { exact: true })).toBeVisible();
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.reload();
  await expect(page.getByText("New offer pays more")).toBeVisible();
  await page.getByRole("button", { name: "Copy A to B" }).click();
  await expect(page.getByText("Equal annual pay")).toBeVisible();
  await expect(page.getByLabel("Scenario B name")).toHaveValue("New offer");
  await offer.getByLabel("Hourly pay", { exact: true }).fill("30");
  await expect(page.getByText("Current job pays more")).toBeVisible();
  await page.getByRole("button", { name: "Reset", exact: true }).click();
  await expect(offer).toHaveCount(0);
});

test("saved comparison survives reload", async ({ page }) => {
  await openTool(page, "pay-calculator");
  await page.getByRole("button", { name: "Compare", exact: true }).click();
  await page.reload();
  await page.waitForLoadState("networkidle");
  expect(
    await page.evaluate(
      () =>
        JSON.parse(localStorage.getItem("localkit:pay-calculator")!)
          .compareMode,
    ),
  ).toBe(true);
});
test("image selection supports previews, appending and clearing", async ({
  page,
}) => {
  await openTool(page, "image-converter");
  const picker = page.getByLabel("Choose images to convert");
  await picker.setInputFiles("tests/images/JPG.jpg");
  const files = page.getByRole("region", { name: "Selected files" });
  await expect(picker).toHaveCount(0);
  await expect(files.locator("img")).toHaveJSProperty("complete", true);
  await files.getByLabel("Add files").setInputFiles("tests/images/PNG.png");
  await expect(files.locator("img")).toHaveCount(2);
  await expect
    .poll(() =>
      files
        .locator("img")
        .evaluateAll((images) =>
          images.every(
            (image) =>
              image instanceof HTMLImageElement && image.naturalWidth > 0,
          ),
        ),
    )
    .toBe(true);
  await files.getByLabel("Remove JPG.jpg").click();
  await expect(files.locator("img")).toHaveCount(1);
  await files.evaluate((region) => {
    const dataTransfer = new DataTransfer();
    dataTransfer.items.add(new File(["no preview"], "art.psd"));
    region.dispatchEvent(
      new DragEvent("drop", { bubbles: true, dataTransfer }),
    );
  });
  await expect(files.getByText("art.psd")).toBeVisible();
  await expect(files.locator("img")).toHaveCount(1);
  await files.getByRole("button", { name: "Clear all" }).click();
  await expect(picker).toBeAttached();
});

test("image worker cancellation, retry and repeated conversion", async ({
  page,
}) => {
  await openTool(page, "image-converter");
  await page
    .locator("input[type=file]")
    .first()
    .setInputFiles("tests/images/JPG.jpg");
  const convert = page.getByRole("button", { name: "Convert", exact: true });
  await convert.click();
  await page.getByText("Cancel conversion").click();
  await expect(convert).toBeEnabled();
  await page.evaluate(() => {
    const gaps: number[] = [];
    let last = performance.now();
    const id = setInterval(() => {
      const now = performance.now();
      gaps.push(now - last);
      last = now;
    }, 16);
    Object.assign(window, {
      stopSampling: () => {
        clearInterval(id);
        return Math.max(...gaps);
      },
    });
  });
  for (let i = 0; i < 2; i++) {
    await convert.click();
    await expect(
      page.getByText("Conversion Complete", { exact: true }),
    ).toBeVisible({ timeout: 25000 });
  }
  const gap = await page.evaluate(() =>
    (
      window as unknown as Window & { stopSampling: () => number }
    ).stopSampling(),
  );
  console.log("Max timer gap (ms)", gap);
  expect(gap).toBeLessThan(1000);
  await expect(page.getByRole("button", { name: "Download ZIP" })).toHaveCount(
    0,
  );
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Save", exact: true }).first().click();
  expect((await download).suggestedFilename()).toMatch(/\.png$/);
});
for (const [slug, file, button, done] of [
  ["pdf-tools", "pdf/sample1.pdf", "Convert to Images", "Complete"],
  ["info-redactor", "redactor/sample.txt", "Scan document", "Review matches"],
])
  test("process a local file " + slug, async ({ page }) => {
    await openTool(page, slug);
    if (slug === "pdf-tools")
      await page.getByText("To Images", { exact: true }).first().click();
    await page
      .locator("input[type=file]")
      .first()
      .setInputFiles("tests/" + file);
    await page.getByRole("button", { name: button }).click({ timeout: 10000 });
    await expect(page.getByText(done, { exact: true }).first()).toBeVisible();
    await expect(page.getByRole("alert")).toHaveCount(0);
    if (slug !== "info-redactor")
      await expect(
        page.getByRole("button", { name: "Save", exact: true }).first(),
      ).toBeEnabled();
  });

test("real paragraphs load on demand and persist", async ({ page }) => {
  await openTool(page, "paragraph-generator");
  await page.getByText("Real paragraphs", { exact: true }).click();
  await expect(page.locator("textarea").first()).not.toHaveValue("");
  await page.reload();
  await page.waitForLoadState("networkidle");
  expect(
    await page.evaluate(
      () =>
        JSON.parse(localStorage.getItem("localkit:paragraph-generator")!)
          .source,
    ),
  ).toBe("faker");
});
for (const [slug, action] of [
  ["image-metadata", "Remove metadata"],
  ["image-collage-maker", "Download Collage"],
]) {
  test("download from " + slug, async ({ page }) => {
    await openTool(page, slug);
    await page
      .locator("input[type=file]")
      .first()
      .setInputFiles(["tests/images/JPG.jpg", "tests/images/PNG.png"]);
    const download = page.waitForEvent("download", { timeout: 15000 });
    await page.getByRole("button", { name: action }).click({ timeout: 10000 });
    expect(await (await download).failure()).toBeNull();
  });
}

test("ML model in a browser worker", async ({ page, context }) => {
  const cache =
    "node_modules/@huggingface/transformers/.cache/Xenova/bert-base-NER/";
  test.skip(
    !existsSync(cache + "onnx/model_quantized.onnx"),
    "Run npm run test:model to cache BERT first",
  );
  const files = [
    "config.json",
    "tokenizer_config.json",
    "tokenizer.json",
    "onnx/model_quantized.onnx",
  ];
  // Stream the large fixture instead of sending it over the browser control pipe.
  const server = createServer((req, res) => {
    const file = files.find((f) => req.url === "/" + f);
    if (!file) {
      res.writeHead(404);
      res.end();
      return;
    }
    res.writeHead(200, {
      "Access-Control-Allow-Origin": "*",
      "Content-Length": statSync(cache + file).size,
    });
    createReadStream(cache + file).pipe(res);
  }).listen(0, "127.0.0.1");
  await once(server, "listening");
  const addr = server.address();
  if (!addr || typeof addr === "string") throw Error("No fixture server");
  try {
    await context.route("https://huggingface.co/**", async (route) => {
      const file = files.find((f) =>
        route
          .request()
          .url()
          .endsWith("/" + f),
      );
      if (!file) return route.abort();
      await route.fulfill({
        status: 302,
        headers: {
          location: "http://127.0.0.1:" + addr.port + "/" + file,
          "Access-Control-Allow-Origin": "*",
        },
      });
    });
    await openTool(page, "info-redactor");
    await page
      .locator("input[type=file]")
      .first()
      .setInputFiles({
        name: "test.txt",
        mimeType: "text/plain",
        buffer: Buffer.from("My name is John Doe and I live in New York."),
      });
    await page.getByRole("checkbox", { name: "Enhanced AI detection" }).check();
    await page.getByText("Scan document", { exact: true }).click();
    await expect(
      page
        .getByText("Review matches", { exact: true })
        .or(page.getByRole("alert")),
    ).toBeVisible({ timeout: 40000 });
    await expect(page.getByRole("alert")).toHaveCount(0, { timeout: 1000 });
    await expect(
      page.getByText("John Doe", { exact: true }).first(),
    ).toBeVisible();
  } finally {
    server.close();
  }
});

for (const [tab, action] of [
  ["Compress", "Compress PDF"],
  ["To Word", "Convert to Word"],
]) {
  test("export PDF with " + tab, async ({ page }) => {
    await openTool(page, "pdf-tools");
    await page.getByText(tab, { exact: true }).first().click();
    await page
      .locator("input[type=file]")
      .first()
      .setInputFiles("tests/pdf/sample1.pdf");
    await page
      .getByRole("button", { name: action, exact: true })
      .click({ timeout: 10000 });
    await expect(
      page.getByRole("button", { name: "Save", exact: true }),
    ).toBeVisible();
  });
}
test("storage blocked by browser", async ({ page }) => {
  await page.addInitScript(() =>
    Object.defineProperty(window, "localStorage", {
      get() {
        throw new DOMException("Blocked", "SecurityError");
      },
    }),
  );
  await openTool(page, "pay-calculator");
  await page.getByRole("button", { name: "Compare", exact: true }).click();
  await page.waitForLoadState("networkidle");
});
test("homepage and docs stay static", async ({ page }) => {
  for (const path of ["/", "/docs/image-converter/"]) {
    await page.goto(path);
    await expect(page.locator("astro-island")).toHaveCount(0);
    await expect(page.locator("main")).toBeVisible();
  }
});

test("video conversion uses the FFmpeg worker", async ({ page }) => {
  await page.route(
    "https://cdn.jsdelivr.net/npm/@ffmpeg/core@*/dist/esm/*",
    async (route) => {
      const file = route.request().url().split("/").pop();
      if (file !== "ffmpeg-core.js" && file !== "ffmpeg-core.wasm")
        return route.abort();
      await route.fulfill({
        path: "node_modules/@ffmpeg/core/dist/esm/" + file,
        headers: { "Access-Control-Allow-Origin": "*" },
      });
    },
  );
  await openTool(page, "video-converter");
  await page
    .locator("input[type=file]")
    .first()
    .setInputFiles("tests/videos/AVI.avi");
  const format = page.getByLabel("Output Format");
  const bitrate = page.getByLabel("Audio Bitrate");
  const mute = page.getByText("Remove audio track");
  const advanced = page.getByText("Advanced settings", { exact: true });
  await expect(page.getByLabel("Resolution")).toBeHidden();
  await advanced.click();
  await expect(page.getByLabel("Resolution")).toBeVisible();
  await expect(page.getByLabel("Encoding Speed")).toBeHidden();
  await page.getByRole("button", { name: "Balanced" }).click();
  await expect(page.getByLabel("Encoding Speed")).toBeVisible();
  await page.getByRole("button", { name: "Fast" }).click();
  await mute.click();
  await expect(bitrate).toBeHidden();
  await format.selectOption("mp3");
  await expect(bitrate).toBeVisible();
  await format.selectOption("gif");
  await expect(bitrate).toBeHidden();
  await expect(mute).toBeHidden();
  await expect(page.getByLabel("Quality")).toBeHidden();
  await format.selectOption("mp4");
  await mute.click();
  await advanced.click();
  await page
    .getByRole("button", { name: "Convert", exact: true })
    .click({ timeout: 20000 });
  await expect(
    page
      .getByText("Conversion Complete", { exact: true })
      .or(page.getByRole("alert")),
  ).toBeVisible({ timeout: 30000 });
  await expect(page.getByRole("alert")).toHaveCount(0, { timeout: 500 });
  await expect(
    page.getByRole("button", { name: "Save", exact: true }),
  ).toBeEnabled();
  await expect(page.getByRole("button", { name: "Download ZIP" })).toHaveCount(
    0,
  );
  await page.getByRole("button", { name: "Remove AVI.avi" }).click();
  await expect(page.getByText("Conversion Complete")).toHaveCount(0);
  await expect(page.getByLabel("Choose videos to convert")).toBeAttached();
});
test("output assets stay below the static host file limit", () => {
  for (const name of readdirSync("dist/_astro")) {
    expect(statSync("dist/_astro/" + name).size, name).toBeLessThanOrEqual(
      25 * 1024 * 1024,
    );
  }
});
test("PDF tools retain files and synchronize thumbnails with ranges", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openTool(page, "pdf-tools");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await page.getByLabel("Choose PDFs").setInputFiles("tests/pdf/sample1.pdf");
  await page.getByLabel("Add PDFs").setInputFiles("tests/pdf/sample2.pdf");
  await button("Move sample2.pdf up").click();
  await expect(button("Move sample2.pdf up")).toBeDisabled();
  await button("Extract").click();
  const active = page.getByLabel("Active PDF");
  await expect(active).toHaveValue("1");
  await active.selectOption({ label: "sample2.pdf" });
  await expect
    .poll(() =>
      button("Page 1")
        .locator("img")
        .evaluate((el: HTMLImageElement) => el.naturalWidth),
    )
    .toBeGreaterThan(0);
  const range = page.getByLabel("Page range", { exact: true });
  await range.fill("1-2");
  await expect(button("Page 2")).toHaveAttribute("aria-pressed", "true");
  await button("Page 3").click();
  await expect(range).toHaveValue("1-3");
  await button("Extract Pages").click();
  await expect(button("Save")).toBeVisible();
  await button("Page 2").click();
  await expect(range).toHaveValue("1, 3");
  await expect(button("Save")).toHaveCount(0);
  await button("Split").click();
  await expect(active).toHaveValue("0");
  await button("Page 1").click();
  await expect(page.getByLabel("Selection as one PDF")).toBeChecked();
  await expect(range).toHaveValue("1");
  await button("Merge").click();
  await expect(button("Merge 2 PDFs")).toBeEnabled();
  await expect(button("Move sample2.pdf up")).toBeDisabled();
});

test("PDF downloads follow the current files and settings", async ({
  page,
}) => {
  await openTool(page, "pdf-tools");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await page
    .getByLabel("Choose PDFs")
    .setInputFiles(["tests/pdf/sample1.pdf", "tests/pdf/sample2.pdf"]);
  await button("Merge 2 PDFs").click();
  await expect(button("Save")).toBeVisible();
  await expect(button("Download")).toHaveCount(0);
  await button("Remove sample2.pdf").click();
  await expect(button("Save")).toHaveCount(0);

  await page.getByText("To Text", { exact: true }).click();
  await expect(page.getByText("sample1.pdf", { exact: true })).toBeVisible();
  await button("Extract Text").click();
  await expect(button("Download .txt")).toBeVisible();
  await page.locator("#output-mode").selectOption("html");
  await expect(button("Download .html")).toHaveCount(0);
  await button("Extract Text").click();
  await expect(button("Download .html")).toBeVisible();
  await page.locator("#text-page-range").fill("1");
  await expect(button("Download .html")).toHaveCount(0);
  await expect(button("Extract Text")).toBeEnabled();
});

test("PDF split results download as one ZIP", async ({ page }) => {
  await openTool(page, "pdf-tools");
  await page.getByText("Split", { exact: true }).first().click();
  await page
    .locator("input[type=file]")
    .first()
    .setInputFiles("tests/pdf/sample1.pdf");
  await page
    .getByRole("button", { name: "Split PDF", exact: true })
    .click({ timeout: 8000 });
  await expect(
    page.getByRole("button", { name: "Save", exact: true }),
  ).toHaveCount(4);
  const pending = page.waitForEvent("download", { timeout: 10000 });
  await page
    .getByRole("button", { name: /Download ZIP/ })
    .click({ timeout: 6000 });
  const download = await pending;
  const { default: JSZip } = await import("jszip");
  const zip = await JSZip.loadAsync(readFileSync(await download.path()));
  expect(Object.keys(zip.files)).toHaveLength(4);
});

test("formatter loads only the selected plugins and themes", async ({
  page,
}) => {
  await openTool(page, "code-formatter");
  await page.waitForLoadState("networkidle");
  const assets = new Set<string>();
  page.on("request", (r) => {
    const path = new URL(r.url()).pathname;
    if (path.endsWith(".js") || path.endsWith(".wasm")) assets.add(path);
  });
  const tool = page.locator("astro-island").first();
  const language = tool.getByRole("combobox", { name: "Language" });
  const theme = tool.getByRole("combobox", { name: "Theme" });
  const format = tool.getByRole("button", { name: "Format Code" });
  const output = tool.locator("pre.shiki").first();
  await language.fill("json");
  await language.press("Enter");
  await tool.locator("textarea").fill('{"example":true}');
  await format.click();
  await expect(output).toContainText('"example": true');
  await page.waitForLoadState("networkidle");
  const bytes = [...assets].reduce(
    (n, path) => n + gzipSync(readFileSync("dist" + path)).length,
    0,
  );
  console.log("First JSON format", Math.round(bytes / 1024), "KiB gzip");
  expect(bytes).toBeLessThan(450 * 1024);
  expect([...assets].join(" ")).not.toMatch(
    /\/(flow|typescript|angular|markdown|glimmer|yaml|graphql|html|postcss|nord)[.-]/,
  );
  assets.clear();
  await tool.getByRole("button", { name: "Image", exact: true }).click();
  await theme.fill("nord");
  await theme.press("Enter");
  await expect(output).toHaveClass(/nord/);
  expect([...assets].some((path) => path.includes("/nord."))).toBe(true);
  assets.clear();
  await language.fill("typescript");
  await language.press("Enter");
  await tool.locator("textarea").fill("const count:number=1");
  await format.click();
  await expect(output).toContainText("const count: number = 1;");
  expect([...assets].some((path) => path.includes("/typescript."))).toBe(true);
  assets.clear();
  await tool.locator("textarea").fill("const next:number=2");
  await format.click();
  await expect(output).toContainText("const next: number = 2;");
  expect(assets.size).toBe(0);
});
test("info-redactor keeps individual choices in the downloaded copy", async ({
  page,
}) => {
  await openTool(page, "info-redactor");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  const email = "maya@example.org";
  await page.getByLabel("Choose document").setInputFiles({
    name: "notes.txt",
    mimeType: "text/plain",
    buffer: Buffer.from(email + " and " + email + ". ORBIT-27 / ORBIT-27"),
  });
  await button("Scan document").click();
  await button(email).last().click();
  await page.getByLabel("Find text").fill("ORBIT-27");
  await button("Redact all (2)").click();
  await button("Redacted").click();
  const expected = "[EMAIL] and " + email + ". [REDACTED] / [REDACTED]";
  await expect(page.locator("pre")).toHaveText(expected);
  const download = page.waitForEvent("download");
  await button("Download redacted copy").click();
  expect(readFileSync(await (await download).path(), "utf8")).toBe(expected);
});

test("info-redactor exports a zoomed manual mask on a page without text", async ({
  page,
}) => {
  const m = await import("mupdf");
  const doc = new m.PDFDocument();
  doc.insertPage(
    -1,
    doc.addPage([0, 0, 400, 200], 0, {}, "1 1 1 rg 0 0 400 200 re f"),
  );
  const buffer = Buffer.from(doc.saveToBuffer("compress").asUint8Array());
  doc.destroy();
  await openTool(page, "info-redactor");
  await page.getByLabel("Choose document").setInputFiles({
    name: "archive.pdf",
    mimeType: "application/pdf",
    buffer,
  });
  await expect(page.getByText(/No readable text on page 1/)).toBeVisible();
  await page.getByRole("button", { name: "Review manually" }).click();
  const image = page.getByAltText("PDF page 1");
  await expect(image).toBeVisible();
  await page.getByLabel("Zoom").selectOption("1.5");
  await page.getByRole("button", { name: "Draw mask" }).click();
  await image.scrollIntoViewIfNeeded();
  const box = (await image.boundingBox())!;
  await page.mouse.move(box.x + box.width * 0.2, box.y + box.height * 0.2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.4, box.y + box.height * 0.4);
  await page.mouse.up();
  await page.getByRole("button", { name: "Done drawing" }).click();
  await expect(
    page.getByRole("button", { name: "Remove mask 1" }),
  ).toBeVisible();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download redacted copy" }).click();
  const out = new m.PDFDocument(readFileSync(await (await download).path()));
  const pix = out
    .loadPage(0)
    .toPixmap(m.Matrix.identity, m.ColorSpace.DeviceRGB);
  expect(pix.getPixels()[60 * pix.getStride() + 120 * 3]).toBe(0);
  expect(pix.getPixels()[60 * pix.getStride() + 190 * 3]).toBe(255);
  pix.destroy();
  out.destroy();
});
test("info-redactor shows inline controls and applies black bars to Markdown", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await openTool(page, "info-redactor");
  await page.getByLabel("Choose document").setInputFiles({
    name: "test.md",
    mimeType: "text/markdown",
    buffer: Buffer.from(
      "jo.o'neil@example.org and josé@example.org\n[Team](example.org/team)\n4242 4242 4242 4242 02/30",
    ),
  });
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await expect(button("Labels")).toHaveAttribute("aria-pressed", "true");
  const ai = page.getByRole("checkbox", { name: "Enhanced AI detection" });
  await expect(ai).toBeVisible();
  await button("Names").click();
  await expect(ai).toBeDisabled();
  await button("URLs").click();
  await button("Black bars").click();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(375);
  await button("Scan document").click();
  await button("Redacted").click();
  const expected = "██████ and ██████\n[Team](██████)\n██████ 02/30";
  await expect(page.locator("pre")).toHaveText(expected);
  const download = page.waitForEvent("download");
  await button("Download redacted copy").click();
  expect(readFileSync(await (await download).path(), "utf8")).toBe(expected);
  await button("Change file").click();
  await page
    .getByLabel("Choose document")
    .setInputFiles("tests/redactor/sample.pdf");
  await expect(ai).toBeVisible();
  await expect(button("Labels")).toHaveCount(0);
  await expect(button("Black bars")).toHaveCount(0);
});

test("path-converter respects a manual direction until the input is cleared", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await openTool(page, "path-converter");
  const input = page.getByLabel("Input path"),
    output = page.getByLabel("Output", { exact: true });
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await input.fill("C:\\Sam Lee\\docs\\\n\\\\server\\team\\a.txt");
  await expect(output).toHaveValue("C:/Sam Lee/docs/\n//server/team/a.txt");
  await button("Backslash").click();
  await input.press("End");
  await input.press("x");
  await expect(button("Backslash")).toHaveAttribute("aria-pressed", "true");
  await expect(output).toHaveValue(
    "C:\\Sam Lee\\docs\\\n\\\\server\\team\\a.txtx",
  );
  await button("Clear").click();
  await expect(input).toBeFocused();
  await expect(output).toHaveValue("");
  await expect(button("Copy")).toBeDisabled();
  await input.fill("C:\\a");
  await expect(output).toHaveValue("C:/a");
  await button("Swap").click();
  await expect(input).toHaveValue("C:/a");
  await expect(output).toHaveValue("C:\\a");
  await input.fill("");
  await input.fill("/Users/alex/project");
  await expect(output).toHaveValue("\\Users\\alex\\project");
  await button("Forward slash").click();
  await input.fill("src/pages\\index.astro");
  await expect(output).toHaveValue("src/pages/index.astro");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320,
  );
});

test("path-converter copies with either shortcut and resets feedback on changes", async ({
  page,
}) => {
  await openTool(page, "path-converter");
  await page.evaluate(() => {
    Object.defineProperty(navigator, "clipboard", {
      value: {
        writeText: async (value: string) => {
          document.body.dataset.copied = value;
        },
      },
    });
  });
  const input = page.getByLabel("Input path");
  const copied = page.getByRole("button", { name: "Copied", exact: true });
  await input.fill("C:\\home");
  await input.press("Control+Enter");
  await expect(copied).toBeVisible();
  await expect(page.locator("body")).toHaveAttribute("data-copied", "C:/home");
  await page.getByRole("button", { name: "Backslash" }).click();
  await expect(copied).toHaveCount(0);
  await input.press("Meta+Enter");
  await expect(copied).toBeVisible();
  await expect(page.locator("body")).toHaveAttribute("data-copied", "C:\\home");
  await input.press("End");
  await input.press("Enter");
  await expect(input).toHaveValue("C:\\home\n");
  await expect(copied).toHaveCount(0);
});

test("path-converter ignores stale writes and selects output if copying fails", async ({
  page,
}) => {
  await openTool(page, "path-converter");
  await page.evaluate(() => {
    Object.defineProperty(navigator, "clipboard", {
      value: {
        writeText: () =>
          new Promise<void>((resolve) =>
            window.addEventListener("finish-copy", () => resolve(), {
              once: true,
            }),
          ),
      },
    });
  });
  const input = page.getByLabel("Input path");
  const copy = page.getByRole("button", { name: "Copy", exact: true });
  await input.fill("/home/alex");
  await copy.click();
  await input.fill("/home/sam");
  await page.evaluate(() => {
    window.dispatchEvent(new Event("finish-copy"));
    navigator.clipboard.writeText = async () => {
      throw new DOMException("Clipboard blocked", "NotAllowedError");
    };
  });
  await expect(copy).toBeVisible();
  await copy.click();
  await expect(page.getByRole("alert")).toContainText(
    "Copy the selected output manually",
  );
  const output = page.getByLabel("Output", { exact: true });
  await expect(output).toBeFocused();
  expect(
    await output.evaluate((node: HTMLTextAreaElement) =>
      node.value.slice(node.selectionStart, node.selectionEnd),
    ),
  ).toBe("\\home\\sam");
  await input.fill("new");
  await expect(page.getByRole("alert")).toHaveCount(0);
});

test("title-formatter starts empty and remembers only the selected format", async ({
  page,
}) => {
  await openTool(page, "title-formatter");
  const input = page.getByLabel("Input", { exact: true });
  const output = page.getByLabel("Output", { exact: true });
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await expect(input).toHaveValue("");
  await expect(button("Copy")).toBeDisabled();
  await expect(button("Clear")).toBeDisabled();
  await expect(
    page.getByRole("group", { name: "Format" }).getByRole("button"),
  ).toHaveCount(7);
  await input.fill(
    "using GitHub and the NASA API\ndesign systems: a guide for teams",
  );
  await expect(output).toHaveValue(
    "Using GitHub and the NASA API\nDesign Systems: A Guide for Teams",
  );
  await input.fill("Hello WORLD");
  await button("Alternate Case").click();
  await expect(output).toHaveValue("HeLlO wOrLd");
  await button("Toggle Case").click();
  await expect(output).toHaveValue("hELLO world");
  await expect
    .poll(() =>
      page.evaluate(() => localStorage.getItem("localkit:title-formatter")),
    )
    .toBe(JSON.stringify({ mode: "toggle" }));
  await page.reload();
  await expect(button("Toggle Case")).toHaveAttribute("aria-pressed", "true");
  await expect(input).toHaveValue("");
  await expect(output).toHaveValue("");
});

test("title-formatter copies the current result and clears stale feedback", async ({
  page,
}) => {
  await openTool(page, "title-formatter");
  await page.evaluate(() => {
    Object.defineProperty(navigator, "clipboard", {
      value: {
        writeText: async (value: string) => {
          document.body.dataset.copied = value;
        },
      },
    });
  });
  const input = page.getByLabel("Input", { exact: true });
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await input.fill("the art of writing");
  await input.press("Control+Enter");
  await expect(button("Copied")).toBeVisible();
  await expect(page.locator("body")).toHaveAttribute(
    "data-copied",
    "The Art of Writing",
  );
  await button("Capitalize Each Word").click();
  await expect(button("Copy")).toBeVisible();
  await input.press("Meta+Enter");
  await expect(page.locator("body")).toHaveAttribute(
    "data-copied",
    "The Art Of Writing",
  );
  await button("Clear").click();
  await expect(input).toBeFocused();
  await expect(button("Copy")).toBeDisabled();
});

test("svg-viewer opens, pans, fits and downloads edited files", async ({
  page,
}) => {
  await openTool(page, "svg-viewer");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  const editor = page.getByLabel("SVG code", { exact: true });
  const preview = page.getByAltText("SVG preview");
  await expect(preview).toHaveCount(0);
  const markup =
    '<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="900" viewBox="0 0 1600 900"><rect width="100" height="100"/></svg>';
  const chooser = page.waitForEvent("filechooser");
  await button("Open file").click();
  await (
    await chooser
  ).setFiles({
    name: "drawing.svg",
    mimeType: "image/svg+xml",
    buffer: Buffer.from(markup),
  });
  await expect(editor).toHaveValue(markup);
  await expect(page.getByText("1600 × 900 px")).toBeVisible();
  await expect(page.getByText("viewBox 0 0 1600 900")).toBeVisible();
  await expect(preview).toBeVisible();
  await button("Light").click();
  await expect(button("Light")).toHaveAttribute("aria-pressed", "true");
  await page.getByTitle("Actual size").click();
  await button("Zoom in").click();
  await expect(page.getByTitle("Actual size")).toHaveText("125%");
  const area = page.getByRole("region", { name: "SVG preview area" });
  const position = () => area.evaluate((el) => [el.scrollLeft, el.scrollTop]);
  await expect.poll(async () => (await position())[0]).toBeGreaterThan(0);
  const [x, y] = await position();
  await area.hover();
  await page.mouse.down();
  await page.mouse.move(500, 300, { steps: 4 });
  await page.mouse.up();
  expect(await position()).not.toEqual([x, y]);
  await button("Fit").click();
  await expect.poll(position).toEqual([0, 0]);
  await button("Fullscreen").click();
  await button("Exit fullscreen").click();
  await expect(button("Fullscreen")).toBeVisible();
  const edit = markup.replace("rect", "ellipse");
  await editor.fill(edit);
  await expect(editor).toHaveValue(edit);
  const pending = page.waitForEvent("download");
  await button("Download").click();
  const file = await pending;
  expect(file.suggestedFilename()).toBe("drawing.svg");
  expect(readFileSync(await file.path(), "utf8")).toBe(edit);
  await button("Clear").click();
  await expect(editor).toHaveValue("");
  await expect(preview).toHaveCount(0);
});

test("svg-viewer handles dropped files, clipboard, errors and sample", async ({
  page,
  context,
}) => {
  await openTool(page, "svg-viewer");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  const editor = page.getByLabel("SVG code", { exact: true });
  const markup =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><circle r="22"/></svg>';
  const transfer = await page.evaluateHandle((text) => {
    const dt = new DataTransfer();
    dt.items.add(new File([text], "circle.svg", { type: "image/svg+xml" }));
    return dt;
  }, markup);
  await page
    .getByRole("region", { name: "SVG preview area" })
    .dispatchEvent("drop", { dataTransfer: transfer });
  await expect(editor).toHaveValue(markup);
  await editor.fill("<svg");
  await expect(page.getByRole("alert")).toContainText("Invalid SVG");
  await expect(button("Download")).toBeDisabled();
  await editor.fill("<html/>");
  await expect(page.getByRole("alert")).toContainText("Expected an SVG");
  await button("Clear").click();
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.evaluate((text) => navigator.clipboard.writeText(text), markup);
  await button("Paste SVG").click();
  await expect(editor).toHaveValue(markup);
  await expect(page.getByAltText("SVG preview")).toBeVisible();
  await button("Clear").click();
  await button("Try sample").click();
  await expect(page.getByText("Animated", { exact: true })).toBeVisible();
  await button("Copy").click();
  await expect(button("Copied")).toBeVisible();
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(copied.replaceAll("\r\n", "\n")).toBe(await editor.inputValue());
});

test("svg-optimizer compares artwork and code and preserves unchanged downloads", async ({
  page,
  context,
}) => {
  await openTool(page, "svg-optimizer");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  const picker = page.locator("input[type=file]");
  await picker.setInputFiles("tests/svg/sample1.svg");
  await expect(button("Download sample1.svg")).toBeEnabled();
  const image = page.getByRole("img", { name: "sample1.svg" });
  await expect(image).toBeVisible();
  await button("Dark").click();
  await expect(button("Dark")).toHaveAttribute("aria-pressed", "true");
  await button("Code").click();
  await button("Original").click();
  const source = readFileSync("tests/svg/sample1.svg", "utf8");
  const code = page.locator("pre");
  expect((await code.textContent())?.replaceAll("\r\n", "\n")).toBe(
    source.replaceAll("\r\n", "\n"),
  );
  await button("Optimized").click();
  const compressed = await code.textContent();
  expect(Buffer.byteLength(compressed!)).toBeLessThan(
    Buffer.byteLength(source),
  );
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await button("Copy").click();
  await expect(button("Copied")).toBeVisible();
  expect(
    (await page.evaluate(() => navigator.clipboard.readText())).replaceAll(
      "\r\n",
      "\n",
    ),
  ).toBe(compressed!.replaceAll("\r\n", "\n"));
  await button("Preview").click();
  const chooser = page.waitForEvent("filechooser");
  await button("Add files").click();
  await (await chooser).setFiles("public/favicon.svg");
  await expect(page.getByText("Unchanged", { exact: true })).toBeVisible();
  const original = readFileSync("public/favicon.svg");
  const single = page.waitForEvent("download");
  await button("Download favicon.svg").click();
  expect(readFileSync(await (await single).path())).toEqual(original);
  await picker.setInputFiles({
    name: "invalid.svg",
    mimeType: "image/svg+xml",
    buffer: Buffer.from("invalid"),
  });
  await expect(page.getByText("Failed", { exact: true })).toBeVisible();
  await expect(button("Download invalid.svg")).toBeDisabled();
  await page.getByText("sample1.svg", { exact: true }).click();
  await expect(image).toBeVisible();
  const pending = page.waitForEvent("download");
  await button("Download ZIP").click();
  const { default: JSZip } = await import("jszip");
  const zip = await JSZip.loadAsync(readFileSync(await (await pending).path()));
  expect(Object.keys(zip.files)).toEqual(["sample1.svg", "favicon.svg"]);
  expect(await zip.file("favicon.svg")!.async("nodebuffer")).toEqual(original);
  expect(await zip.file("sample1.svg")!.async("string")).toBe(compressed);
  await button("Remove favicon.svg").click();
  await expect(button("Download ZIP")).toHaveCount(0);
  await expect(button("Download sample1.svg")).toBeEnabled();
  await button("Clear").click();
  await expect(page.getByText("Browse files")).toBeVisible();
});

test("code-formatter opens files, resets stale output and exports a PNG", async ({
  page,
}) => {
  await openTool(page, "code-formatter");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  const lang = page.getByRole("combobox", { name: "Language" });
  const editor = page.getByRole("textbox", { name: "Input", exact: true });
  const output = page.getByRole("region", { name: "Formatted output" });
  await lang.fill("json");
  await lang.press("Enter");
  await expect(editor).toHaveValue("");
  const chooser = page.waitForEvent("filechooser");
  await button("Open file").click();
  await (
    await chooser
  ).setFiles({
    name: "example.ts",
    mimeType: "text/plain",
    buffer: Buffer.from("const name:string='sample'"),
  });
  await expect(lang).toHaveValue("TypeScript");
  await editor.press("Control+Enter");
  await expect(output.locator("pre.shiki")).toContainText(
    'const name: string = "sample";',
  );
  const download = page.waitForEvent("download");
  await button("Download").click();
  const file = await download;
  expect(file.suggestedFilename()).toBe("formatted.ts");
  expect(readFileSync(await file.path(), "utf8")).toContain(
    'const name: string = "sample";',
  );
  await button("Image").click();
  await page.setViewportSize({ width: 375, height: 812 });
  const png = page.waitForEvent("download");
  await button("Download PNG").click();
  const data = readFileSync(await (await png).path());
  expect(data.subarray(1, 4).toString()).toBe("PNG");
  await editor.fill("const next=1");
  await expect(output).toHaveCount(0);
  await button("Format Code").click();
  await expect(button("Copy")).toBeVisible();
  await page.getByRole("combobox", { name: "Indentation" }).selectOption("4");
  await expect(output).toHaveCount(0);
  await button("Format Code").click();
  await expect(output).toBeVisible();
  await button("Formatting settings").click();
  await page.getByRole("switch", { name: "Semicolons" }).click();
  await button("Done").click();
  await expect(output).toHaveCount(0);
  await button("Clear").click();
  await expect(editor).toHaveValue("");
});

test("code-formatter drops C++ files and supports clipboard input", async ({
  page,
  context,
}) => {
  await openTool(page, "code-formatter");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  const editor = page.getByRole("textbox", { name: "Input", exact: true });
  const transfer = await page.evaluateHandle(() => {
    const dt = new DataTransfer();
    dt.items.add(
      new File(["int main(){return 0;}"], "main.cpp", { type: "text/plain" }),
    );
    return dt;
  });
  await editor.dispatchEvent("drop", { dataTransfer: transfer });
  await expect(page.getByRole("combobox", { name: "Language" })).toHaveValue(
    "C++",
  );
  await expect(
    page.getByText("Powered by Clang-format WebAssembly"),
  ).toBeVisible();
  await expect(page.getByRole("combobox", { name: "Quotes" })).toHaveCount(0);
  await button("Formatting settings").click();
  await expect(
    page.getByRole("combobox", { name: "Base Style" }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await button("Format Code").click();
  await expect(page.locator("pre.shiki")).toContainText("return 0;");
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.evaluate(() => navigator.clipboard.writeText("int value=42;"));
  await button("Paste").click();
  await expect(editor).toHaveValue("int value=42;");
  await expect(button("Copy")).toHaveCount(0);
});

test("code-formatter searches grouped languages and themes without committing partial queries", async ({
  page,
}) => {
  await openTool(page, "code-formatter");
  const field = (name: string) =>
    page.getByRole("combobox", { name, exact: true });
  const language = field("Language");
  const list = page.getByRole("listbox");
  await language.click();
  await expect(list.getByRole("group", { name: "Markup" })).toBeVisible();
  await expect(
    list.getByRole("option", { name: "JavaScript", exact: true }),
  ).toHaveAttribute("aria-selected", "true");
  for (const [alias, label] of [
    ["JS", "JavaScript"],
    ["ts", "TypeScript"],
    ["cpp", "C++"],
    ["cs", "C#"],
    ["md", "Markdown"],
  ]) {
    await language.fill(alias);
    await expect(list.getByRole("option").first()).toHaveText(label);
  }
  await language.fill("xyzzy");
  await expect(list.getByRole("status")).toHaveText("No languages found");
  await language.press("Escape");
  await expect(language).toHaveValue("JavaScript");
  await language.click();
  await language.fill("ts");
  await language.dispatchEvent("keydown", { key: "Enter", isComposing: true });
  await expect(language).toHaveAttribute("aria-expanded", "true");
  await language.evaluate((input) => {
    input.dispatchEvent(
      new CompositionEvent("compositionend", { bubbles: true }),
    );
    input.dispatchEvent(
      new KeyboardEvent("keydown", { key: "Enter", bubbles: true }),
    );
  });
  await expect(language).toHaveAttribute("aria-expanded", "true");
  await language.press("Enter");
  await expect(language).toHaveValue("TypeScript");
  await page
    .getByRole("textbox", { name: "Input", exact: true })
    .fill("const count:number=1");
  await page.getByRole("button", { name: "Format Code" }).click();
  await page.getByRole("button", { name: "Image", exact: true }).click();
  const theme = field("Theme");
  await theme.fill("solar");
  await expect(list.getByRole("option")).toHaveCount(2);
  await theme.press("ArrowDown");
  await theme.press("Enter");
  await expect(theme).toHaveValue("Solarized Light");
  await expect(page.locator("pre.shiki")).toHaveClass(/solarized-light/);
  await theme.click();
  await theme.fill("rose");
  await expect(list.getByRole("option")).toHaveCount(2);
  await theme.press("Tab");
  await expect(list).toHaveCount(0);
  await expect(theme).toHaveValue("Solarized Light");
  await language.click();
  await language.fill("json");
  await language.press("Escape");
  await expect(
    page.getByRole("region", { name: "Formatted output" }),
  ).toBeVisible();
  await page.reload();
  await expect(language).toHaveValue("TypeScript");
  await language.click();
  await expect(
    list.getByRole("option", { name: "HTML", exact: true }),
  ).toBeVisible();
  await list.getByRole("option", { name: "HTML", exact: true }).click();
  await expect(language).toHaveValue("HTML");
});

test("production workers share identical WASM assets", () => {
  const seen = new Map<string, string>();
  for (const name of readdirSync("dist/_astro")) {
    if (!/\.wasm(?:\.\d+)?$/.test(name)) continue;
    const data = readFileSync("dist/_astro/" + name);
    if (data.length < 1024) continue; // split asset manifests
    const hash = createHash("sha256").update(data).digest("hex");
    expect(seen.get(hash), "duplicate of " + name).toBeUndefined();
    seen.set(hash, name);
  }
  expect(seen.size).toBeGreaterThan(0);
});

test("collage releases previews on remove and clear and supports keyboard undo", async ({
  page,
}) => {
  await openTool(page, "image-collage-maker");
  await page.evaluate(() => {
    const revoke = URL.revokeObjectURL;
    URL.revokeObjectURL = (url) => {
      performance.mark("released:" + url);
      revoke(url);
    };
  });
  await page
    .getByLabel("Add images")
    .setInputFiles(["tests/images/JPG.jpg", "tests/images/PNG.png"]);
  const undo = page.getByRole("button", { name: "Undo" });
  await expect(undo).toBeDisabled();
  await page.getByRole("button", { name: "Shuffle photos" }).press("Enter");
  await expect(undo).toBeEnabled();
  await undo.press("Enter");
  await expect(page.getByRole("button", { name: "Redo" })).toBeEnabled();
  const urls = await page
    .locator('main img[src^="blob:"]')
    .evaluateAll((images) => [
      ...new Set(images.map((el) => el.getAttribute("src"))),
    ]);
  expect(urls).toHaveLength(2);
  await page.getByRole("button", { name: "Remove JPG.jpg" }).click();
  await page.getByRole("button", { name: "Clear all" }).click();
  await expect(undo).toHaveCount(0);
  for (const url of urls)
    expect(
      await page.evaluate(
        (url) => performance.getEntriesByName("released:" + url).length,
        url,
      ),
    ).toBe(1);
});
