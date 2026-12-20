import { expect, test, type Page } from "@playwright/test";
import * as mupdf from "mupdf";
import { readFileSync } from "node:fs";
import JSZip from "jszip";

async function sample(
  page: Page,
  lines: string[],
  font = "36px Arial",
  width = 820,
  height = 240,
  photo = false,
) {
  const data = await page.evaluate(
    ({ lines, font, width, height, photo }) => {
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d")!;
      const paper = ctx.createLinearGradient(0, 0, width, height);
      paper.addColorStop(0, photo ? "#938678" : "white");
      paper.addColorStop(1, "white");
      ctx.fillStyle = paper;
      ctx.fillRect(0, 0, width, height);
      ctx.fillStyle = "#141414";
      ctx.font = font;
      if (photo) {
        ctx.rotate(0.047);
        ctx.filter = "blur(0.85px)";
      }
      lines.forEach((line, i) => ctx.fillText(line, 40, 60 + i * 56));
      return canvas
        .toDataURL(photo ? "image/jpeg" : "image/png", 0.65)
        .split(",")[1];
    },
    { lines, font, width, height, photo },
  );
  return {
    name: photo ? "photo.jpg" : "test.png",
    mimeType: photo ? "image/jpeg" : "image/png",
    buffer: Buffer.from(data, "base64"),
  };
}
test.beforeEach(async ({ page }) => {
  await page.goto("/tools/image-to-text/");
  await page.locator("astro-island:not([ssr])").first().waitFor();
});
test("local batch, recognition quality, word selection, edits and exports", async ({
  page,
  context,
}) => {
  const requests: string[] = [];
  context.on("request", (r) => {
    if (r.url().startsWith("http")) requests.push(r.method() + " " + r.url());
  });
  const lines = ["Local browser tools", "Print this page today"];
  const receipt = ["MARKET RECEIPT", "Coffee $4.50", "Total $4.50"];
  const files = [
    await sample(page, lines),
    await sample(page, receipt, "32px Courier New"),
    await sample(page, lines, "36px Arial", 820, 240, true),
    await sample(page, lines, "44px Segoe Script"),
  ];
  await page.locator("input[type=file]").setInputFiles(files);
  const editor = page.getByRole("textbox", { name: "Extracted text" });
  const start = Date.now();

  await expect(page.getByText("4 of 4 extracted")).toBeVisible({
    timeout: 45000,
  });
  console.log("batch ms", Date.now() - start, requests);
  expect(
    requests.every((url) => url.startsWith("GET http://127.0.0.1:4388/")),
  ).toBeTruthy();
  expect(requests.filter((url) => url.includes("traineddata"))).toHaveLength(1);

  for (let i = 3; i >= 0; i--) {
    await page.locator(`[data-page="${i}"]`).click();
    if (i !== 3)
      expect(await editor.inputValue()).toBe(
        (i === 1 ? receipt : lines).join("\n"),
      );
    else console.log("Script font", await editor.inputValue());
  }
  await expect(editor).toHaveValue(lines.join("\n"));
  const expand = page.getByRole("button", { name: "Toggle full screen" });
  await expand.click();
  await expect(page.locator(":fullscreen")).toHaveCount(1);
  await expand.click();
  await expect(page.locator(":fullscreen")).toHaveCount(0);
  await page.getByText(/Show all words/).click();
  await page.getByRole("button", { name: "browser", exact: true }).click();
  // The editor applies the word selection on the next animation frame.
  await expect
    .poll(() =>
      editor.evaluate((el: HTMLTextAreaElement) =>
        el.value.slice(el.selectionStart, el.selectionEnd),
      ),
    )
    .toBe("browser");
  await editor.fill("Corrected");
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.getByRole("button", { name: "Copy", exact: true }).click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
    "Corrected",
  );
  const save = page.waitForEvent("download");
  await page.getByText("Save .txt").click();
  expect(readFileSync(await (await save).path(), "utf8")).toBe("Corrected");
  const zip = page.waitForEvent("download");
  await page.getByText("Download ZIP").click();
  const archive = await JSZip.loadAsync(readFileSync(await (await zip).path()));
  expect(Object.keys(archive.files)).toHaveLength(4);
  expect(await archive.file("test.txt")!.async("string")).toBe("Corrected");
});
test("scanned PDF pages", async ({ page }) => {
  const doc = new mupdf.PDFDocument();
  for (const line of ["First printed page", "Second printed page"]) {
    const image = new mupdf.Image(
      new Uint8Array((await sample(page, [line])).buffer),
    );
    const ref = doc.addImage(image);
    const sheet = doc.addPage(
      [0, 0, 820, 240],
      0,
      { XObject: { Photo: ref } },
      "q 820 0 0 240 0 0 cm /Photo Do Q",
    );
    doc.insertPage(-1, sheet);
    sheet.destroy();
    ref.destroy();
    image.destroy();
  }
  const bytes = doc.saveToBuffer("compress");
  await page.locator("input[type=file]").setInputFiles({
    name: "scan.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from(bytes.asUint8Array()),
  });
  bytes.destroy();
  doc.destroy();

  await expect(page.getByText("2 of 2 extracted")).toBeVisible({
    timeout: 30000,
  });
  const save = page.waitForEvent("download");
  await page.getByText("Save combined text").click();
  expect(readFileSync(await (await save).path(), "utf8")).toBe(
    "First printed page\n\nSecond printed page",
  );
});
test("small viewport, large image, cancellation and corrupt input", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 });
  const file = await sample(page, ["Large document"], "48px Arial", 4600, 3400);
  const input = page.locator("input[type=file]");
  await input.setInputFiles(file);
  await page.getByText("Cancel processing", { exact: true }).click();
  await expect(page.getByText("Crop edges (%)")).toBeVisible();
  await expect(page.getByLabel("Grayscale")).toBeVisible();
  await page.getByLabel("right", { exact: true }).fill("50");
  await page.getByLabel("bottom", { exact: true }).fill("75");
  await page.getByLabel("Grayscale").check();
  await page
    .getByRole("combobox", { name: "Layout" })
    .selectOption("SINGLE_BLOCK");
  await page.getByText("Extract text", { exact: true }).click();
  await expect(page.locator("textarea")).toHaveValue("Large document", {
    timeout: 30000,
  });
  await expect(page.locator("textarea")).toBeVisible();
  await page.getByRole("button", { name: "Image", exact: true }).click();
  await expect(page.locator("canvas")).toBeVisible();
  await expect(page.locator("textarea")).toBeHidden();
  await page.getByRole("button", { name: "Text", exact: true }).click();
  await expect(page.locator("textarea")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    375,
  );
  await input.setInputFiles({
    name: "bad.png",
    mimeType: "image/png",
    buffer: Buffer.from("invalid"),
  });
  await expect(page.getByText(/Could not read this image/)).toBeVisible();
});

test("pastes screenshots and downloads only the selected language", async ({
  page,
  context,
}) => {
  const downloads: string[] = [];
  context.on("request", (req) => {
    if (req.url().endsWith(".traineddata.gz"))
      downloads.push(new URL(req.url()).pathname);
  });
  for (const [lang, line] of [
    ["spa", "Buenos días"],
    ["fra", "Bonjour le monde"],
    ["deu", "Guten Morgen"],
    ["spa", "Buenos días"],
  ]) {
    await page.getByRole("combobox", { name: "Language" }).selectOption(lang);
    const file = await sample(page, [line]);
    await page.evaluate(async (base64) => {
      const blob = await (
        await fetch("data:image/png;base64," + base64)
      ).blob();
      const clipboardData = new DataTransfer();
      clipboardData.items.add(
        new File([blob], "paste.png", { type: "image/png" }),
      );
      document.dispatchEvent(new ClipboardEvent("paste", { clipboardData }));
    }, file.buffer.toString("base64"));

    await expect(page.locator("textarea")).toHaveValue(line);
    await page.getByText("Remove", { exact: true }).click();
  }
  expect(downloads).toEqual([
    "/ocr/spa.traineddata.gz",
    "/ocr/fra.traineddata.gz",
    "/ocr/deu.traineddata.gz",
  ]);
});

test("recovers from an unavailable language pack and retries", async ({
  page,
  context,
}) => {
  const pattern = "**/eng.traineddata.gz";
  await context.route(pattern, (route) => route.abort());
  await page
    .locator("input[type=file]")
    .setInputFiles(await sample(page, ["Try again"]));
  await expect(page.getByRole("alert")).toContainText("OCR failed");
  await context.unroute(pattern);
  await page.getByText("Extract text", { exact: true }).click();
  await expect(page.locator("textarea")).toHaveValue("Try again");
});
test("adding a new image preserves the first edit and re-extraction asks first", async ({
  page,
}) => {
  const input = page.locator("input[type=file]");
  await input.setInputFiles(await sample(page, ["First page"]));
  const editor = page.locator("textarea");
  await expect(editor).toHaveValue("First page");
  await editor.fill("My correction");
  await input.setInputFiles(await sample(page, ["Next page"]));
  await expect(editor).toHaveValue("Next page");
  await page.locator('[data-page="0"]').click();
  await expect(editor).toHaveValue("My correction");
  page.once("dialog", (dialog) => dialog.dismiss());
  await page.getByText("Extract again").click();
  await expect(editor).toHaveValue("My correction");
});
