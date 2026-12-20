import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
const photo = "tests/image-redactor/astronaut.png";
const button = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });
let remote: string[];
test.beforeEach(async ({ page }) => {
  remote = [];
  await page.goto("/tools/image-redactor/");
  await page.waitForFunction(
    () => !document.querySelector("astro-island[ssr]"),
  );
  page.on("request", (req) => {
    if (
      /^https?:/.test(req.url()) &&
      !req.url().startsWith("http://127.0.0.1:4388/")
    )
      remote.push(req.url());
  });
});
test.afterEach(async ({ page }) => {
  expect(remote).toEqual([]);
  expect(await page.pageErrors()).toEqual([]);
});
test("local face scan", async ({ page }) => {
  await page.locator("input[type=file]").setInputFiles(photo);
  await page.getByLabel("Personal info").uncheck();
  await button(page, "Scan image").click();
  await expect(page.getByRole("status")).toContainText("found", {
    timeout: 30000,
  });
  await expect(page.getByRole("status")).toContainText("1 found");
  await page.screenshot({ path: "review/face.png", fullPage: true });
  await expect(button(page, "Face 1")).toBeVisible();
});

async function sample(
  page: Page,
  kind: "text" | "group" | "transparent" | "jpeg",
) {
  const data = await page.evaluate(
    async ({ kind, photo }) => {
      const c = document.createElement("canvas");
      c.width = 1000;
      c.height = 500;
      const ctx = c.getContext("2d")!;
      if (kind !== "transparent") {
        ctx.fillStyle = "white";
        ctx.fillRect(0, 0, 1000, 500);
      }
      if (kind === "group") {
        const img = new Image();
        img.src = "data:image/png;base64," + photo;
        await img.decode();
        ctx.drawImage(img, 0, 0, 500, 500);
        ctx.drawImage(img, 520, 50, 330, 330);
      } else {
        ctx.fillStyle = "black";
        ctx.font = "44px Arial";
        ctx.fillText("hello@example.com", 50, 95);
        ctx.fillText("PRIVATE", 50, 180);
        ctx.fillText("PRIVATE", 50, 275);
      }
      return c
        .toDataURL(kind === "jpeg" ? "image/jpeg" : "image/png")
        .split(",")[1];
    },
    {
      kind,
      photo: kind === "group" ? readFileSync(photo).toString("base64") : "",
    },
  );
  let buffer = Buffer.from(data, "base64");
  if (kind === "jpeg") {
    // APP1 with EXIF orientation 6 and a marker to check metadata removal.
    const exif = Buffer.from(
      "ffe1002245786966000049492a0008000000010012010300010000000600000000000000fffe000950524956415445",
      "hex",
    );
    buffer = Buffer.concat([buffer.subarray(0, 2), exif, buffer.subarray(2)]);
  }
  return {
    name: kind === "jpeg" ? "sample.jpg" : "sample.png",
    mimeType: kind === "jpeg" ? "image/jpeg" : "image/png",
    buffer,
  };
}
async function save(page: Page) {
  const waiting = page.waitForEvent("download");
  await button(page, "Download redacted copy").click();
  const bytes = readFileSync(await (await waiting).path());
  expect(bytes.includes(Buffer.from("Exif"))).toBe(false);
  expect(bytes.includes(Buffer.from("PRIVATE"))).toBe(false);
  return page.evaluate(async (data) => {
    const bytes = Uint8Array.from(atob(data), (v) => v.charCodeAt(0));
    const image = await createImageBitmap(new Blob([bytes]));
    const { width, height } = image;
    const ctx = new OffscreenCanvas(width, height).getContext("2d")!;
    ctx.drawImage(image, 0, 0);
    const pixel = (x: number, y: number) => [
      ...ctx.getImageData(x * width, y * height, 1, 1).data,
    ];
    const area = ctx.getImageData(
      0.42 * width,
      0.42 * height,
      0.16 * width,
      0.16 * height,
    ).data;
    return {
      width,
      height,
      center: pixel(0.5, 0.5),
      faces: [pixel(0.22, 0.2), pixel(0.665, 0.235)],
      corner: pixel(0.98, 0.98),
      covered: area.every((v, i) => v === (i % 4 === 3 ? 255 : 0)),
    };
  }, bytes.toString("base64"));
}

test("small and large faces in a composite", async ({ page }) => {
  await page
    .locator("input[type=file]")
    .setInputFiles(await sample(page, "group"));
  await page.getByLabel("Personal info").uncheck();
  await button(page, "Scan image").click();
  await expect(page.getByRole("status")).toContainText("found");
  await expect(button(page, "Face 2")).toBeVisible();
  expect((await save(page)).faces).toEqual([
    [0, 0, 0, 255],
    [0, 0, 0, 255],
  ]);
  await page.getByLabel("All Face").uncheck();
  await expect(button(page, "Download redacted copy")).toBeDisabled();
});
test("OCR detects email and both keywords and supports review", async ({
  page,
}) => {
  await page
    .locator("input[type=file]")
    .setInputFiles(await sample(page, "text"));
  await page.getByLabel("Faces").uncheck();
  await page.getByLabel("Custom keywords").fill("private");
  await button(page, "Scan image").click();
  await expect(page.getByRole("status")).toContainText("found", {
    timeout: 30000,
  });
  await expect(page.getByLabel("Enable email 1")).toBeChecked();
  await page.getByLabel("Enable custom 1").uncheck();
  await expect(page.getByLabel("Enable custom 2")).toBeChecked();
  await button(page, "Undo").click();
  await expect(page.getByLabel("Enable custom 1")).toBeChecked();
});
test("zoomed draw, overlapping effects, history, cancel and flattened PNG", async ({
  page,
}) => {
  await page
    .locator("input[type=file]")
    .setInputFiles(await sample(page, "transparent"));
  await button(page, "Zoom in").click();
  await page
    .getByRole("region")
    .evaluate((el) =>
      el.scrollIntoView({ block: "center", behavior: "instant" }),
    );
  const box = (await page.locator("canvas").boundingBox())!;
  await page.mouse.move(box.x + box.width * 0.39, box.y + box.height * 0.39);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.61, box.y + box.height * 0.61);
  await page.mouse.up();
  await button(page, "Undo").click();
  await expect(button(page, "Download redacted copy")).toBeDisabled();
  await button(page, "Redo").click();
  await button(page, "Add mask").click();
  await button(page, "Pixelate").click();
  await button(page, "Add mask").click();
  await button(page, "Blur").click();
  await button(page, "Scan image").click();
  await button(page, "Cancel scan").click();
  await expect(page.getByRole("status")).toContainText("cancelled");
  expect(await save(page)).toMatchObject({
    width: 1000,
    height: 500,
    corner: [0, 0, 0, 0],
    covered: true,
  });
});
test("EXIF orientation, metadata removal, JPEG and WebP", async ({ page }) => {
  await page
    .locator("input[type=file]")
    .setInputFiles(await sample(page, "jpeg"));
  await button(page, "Add mask").click();
  for (const format of ["jpeg", "webp"]) {
    await page.getByLabel("Export as").selectOption(format);
    const result = await save(page);
    expect(result).toMatchObject({ width: 500, height: 1000 });
    expect(result.center[0]).toBeLessThan(5);
  }
});
test("mobile sheet and keyboard editing", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 820 });
  await page.locator("input[type=file]").setInputFiles(photo);
  await button(page, "Add mask").click();
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("Shift+ArrowRight");
  await button(page, "Settings, scan & download").click();
  await expect(button(page, "Download redacted copy")).toBeEnabled();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    375,
  );
  await page.screenshot({ path: "review/mobile.png" });
  await button(page, "Back to image").click();
  await page.keyboard.press("Delete");
  await button(page, "Settings, scan & download").click();
  await expect(button(page, "Download redacted copy")).toBeDisabled();
});

test("paste, move, resize, pan, compare and remove", async ({ page }) => {
  const file = await sample(page, "text");
  await page.evaluate((data) => {
    const transfer = new DataTransfer();
    transfer.items.add(
      new File(
        [Uint8Array.from(atob(data), (c) => c.charCodeAt(0))],
        "paste.png",
        { type: "image/png" },
      ),
    );
    document.dispatchEvent(
      new ClipboardEvent("paste", { clipboardData: transfer, bubbles: true }),
    );
  }, file.buffer.toString("base64"));
  await button(page, "Add mask").click();
  const view = page.getByRole("region");
  await view.evaluate((el) =>
    el.scrollIntoView({ block: "center", behavior: "instant" }),
  );
  const corner = page.locator('[data-handle="se"]');
  const before = (await corner.boundingBox())!;
  const b = (await page.locator("canvas").boundingBox())!;
  async function drag(x: number, y: number, dx: number, dy: number) {
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx, y + dy, { steps: 4 });
    await page.mouse.up();
  }
  await drag(b.x + b.width / 2, b.y + b.height / 2, 30, 10);
  const moved = (await corner.boundingBox())!;
  expect(moved.x - before.x).toBeCloseTo(30, 0);
  await drag(moved.x + 7, moved.y + 7, 25, 15);
  expect((await corner.boundingBox())!.x - moved.x).toBeCloseTo(25, 0);
  const hold = button(page, "Hold for original");
  await hold.hover();
  await page.mouse.down();
  await expect(corner).toBeHidden();
  await page.mouse.up();
  await expect(corner).toBeVisible();
  await button(page, "Zoom in").click();
  await button(page, "Pan").click();
  await view.evaluate((el) =>
    el.scrollIntoView({ block: "center", behavior: "instant" }),
  );
  const start = await view.evaluate((el) => el.scrollLeft);
  const box = (await view.boundingBox())!;
  await drag(box.x + 200, box.y + 150, -70, 0);
  expect(await view.evaluate((el) => el.scrollLeft)).toBeGreaterThan(start);
  await button(page, "Remove image").click();
  await expect(page.locator("input[type=file]")).toBeAttached();
});
test("touch draws a mask on a dropped image", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  const file = await sample(page, "text");
  await page
    .getByText("Drop an image", { exact: false })
    .evaluate((el, data) => {
      const transfer = new DataTransfer();
      transfer.items.add(
        new File(
          [Uint8Array.from(atob(data), (c) => c.charCodeAt(0))],
          "drop.png",
          { type: "image/png" },
        ),
      );
      el.dispatchEvent(
        new DragEvent("drop", {
          dataTransfer: transfer,
          bubbles: true,
          cancelable: true,
        }),
      );
    }, file.buffer.toString("base64"));
  const canvas = page.locator("canvas");
  await expect
    .poll(async () => (await canvas.boundingBox())!.width)
    .toBeLessThan(375);
  await canvas.evaluate((el) =>
    el.scrollIntoView({ block: "center", behavior: "instant" }),
  );
  const box = (await canvas.boundingBox())!;
  const client = await page.context().newCDPSession(page);
  for (const type of ["touchStart", "touchMove", "touchEnd"] as const) {
    const f = type === "touchStart" ? 0.3 : 0.7;
    await client.send("Input.dispatchTouchEvent", {
      type,
      touchPoints:
        type === "touchEnd"
          ? []
          : [{ x: box.x + box.width * f, y: box.y + box.height * f }],
    });
  }
  await button(page, "Settings, scan & download").click();
  await expect(button(page, "Download redacted copy")).toBeEnabled();
});

test("large rotated JPEG scans at reduced size and exports full resolution", async ({
  page,
}) => {
  const jpeg = await page.evaluate(async (data) => {
    const img = new Image();
    img.src = "data:image/png;base64," + data;
    await img.decode();
    const c = document.createElement("canvas");
    c.width = 3000;
    c.height = 4000;
    const ctx = c.getContext("2d")!;
    ctx.translate(0, 4000);
    ctx.rotate(-Math.PI / 2);
    ctx.drawImage(img, 500, 0, 3000, 3000);
    return c.toDataURL("image/jpeg", 0.9).split(",")[1];
  }, readFileSync(photo).toString("base64"));
  const data = Buffer.from(jpeg, "base64");
  const orientation = Buffer.from(
    "ffe1002245786966000049492a0008000000010012010300010000000600000000000000",
    "hex",
  );
  await page.locator("input[type=file]").setInputFiles({
    name: "rotated.jpg",
    mimeType: "image/jpeg",
    buffer: Buffer.concat([data.subarray(0, 2), orientation, data.subarray(2)]),
  });
  await page.getByLabel("Personal info").uncheck();
  await button(page, "Scan image").click();
  await expect(button(page, "Face 1")).toBeVisible();
  await page.getByLabel("Export as").selectOption("jpeg");
  const result = await save(page);
  expect(result).toMatchObject({ width: 4000, height: 3000 });
});
test("unavailable model leaves manual editing usable", async ({ page }) => {
  await page.route("**/blazeface.tflite", (route) => route.abort());
  await page.locator("input[type=file]").setInputFiles(photo);
  await page.getByLabel("Personal info").uncheck();
  await button(page, "Add mask").click();
  await button(page, "Scan image").click();
  await expect(page.getByRole("status")).toContainText("Face scan failed");
  await expect(button(page, "Download redacted copy")).toBeEnabled();
});

test("overlapping blur cannot spread hidden colors beyond a solid mask", async ({
  page,
}) => {
  const results: Buffer[] = [];
  for (const color of ["red", "blue"]) {
    const data = await page.evaluate((color) => {
      const c = document.createElement("canvas");
      c.width = 400;
      c.height = 200;
      const ctx = c.getContext("2d")!;
      ctx.fillStyle = "white";
      ctx.fillRect(0, 0, 400, 200);
      ctx.fillStyle = color;
      ctx.fillRect(122, 82, 156, 36);
      return c.toDataURL().split(",")[1];
    }, color);
    await page
      .locator("input[type=file]")
      .setInputFiles({
        name: "secret.png",
        mimeType: "image/png",
        buffer: Buffer.from(data, "base64"),
      });
    await button(page, "Add mask").click();
    await button(page, "Add mask").click();
    await button(page, "Blur").click();
    await page.getByLabel("Strength").fill("64");
    await button(page, "Select").click();
    for (let i = 0; i < 18; i++) await page.keyboard.press("ArrowRight");
    const waiting = page.waitForEvent("download");
    await button(page, "Download redacted copy").click();
    results.push(readFileSync(await (await waiting).path()));
    await button(page, "Remove image").click();
  }
  expect(results[1].equals(results[0])).toBe(true);
});
