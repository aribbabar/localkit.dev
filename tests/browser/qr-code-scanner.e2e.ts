import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
const route = "/tools/qr-code-scanner/";
const file = (name: string) => "tests/qr-code-scanner/" + name + ".png";
const data = (name: string) =>
  "data:image/png;base64," + readFileSync(file(name)).toString("base64");

test("images, reset, content actions and empty image", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto(route);
  const input = page.getByLabel("QR code image");
  await input.setInputFiles(file("blank"));
  await expect(page.getByRole("alert")).toContainText("No QR code");
  for (const [name, action] of Object.entries({
    website: "Open link",
    wifi: "Reveal password",
    contact: "Download VCF",
    location: "Open map",
    phone: "Call",
    sms: "Compose SMS",
    email: "Compose email",
    text: "Hello from LocalKit!",
  })) {
    await input.setInputFiles(file(name));
    await expect(page.getByText(action).first()).toBeVisible();
    if (name === "website") {
      await expect(page.getByRole("heading", { name: "Raw text" })).toHaveCount(
        0,
      );
      await page
        .getByRole("button", { name: "Copy link", exact: true })
        .click();
      await expect
        .poll(() => page.evaluate(() => navigator.clipboard.readText()))
        .toBe("https://localkit.dev/");
    }
    if (name === "wifi") {
      await expect(
        page.getByText("WIFI:T:WPA;S:LocalKit Guest;P:••••••••;;"),
      ).toBeVisible();
      await expect(page.getByText(/demo-12345/)).toHaveCount(0);
      await page.getByRole("button", { name: "Copy raw text" }).click();
      await expect
        .poll(() => page.evaluate(() => navigator.clipboard.readText()))
        .toBe("WIFI:T:WPA;S:LocalKit Guest;P:demo-12345;;");
      const password = page.getByText("demo-12345", { exact: true });
      await expect(password).toBeHidden();
      await page.getByText(action).click();
      await expect(password).toBeVisible();
      await expect(
        page.getByText("WIFI:T:WPA;S:LocalKit Guest;P:demo-12345;;"),
      ).toBeVisible();
    }
    await page.getByText("Scan another").click();
  }
});
test("paste and drop", async ({ page }) => {
  await page.goto(route);
  for (const event of ["paste", "drop"]) {
    await page.getByText("Browse images").evaluate(
      async (el, { url, event }) => {
        const dt = new DataTransfer();
        dt.items.add(
          new File([await (await fetch(url)).blob()], "test.png", {
            type: "image/png",
          }),
        );
        el.dispatchEvent(
          event === "paste"
            ? new ClipboardEvent("paste", { clipboardData: dt, bubbles: true })
            : new DragEvent("drop", { dataTransfer: dt, bubbles: true }),
        );
      },
      { url: data("website"), event },
    );
    await expect(page.getByText("Open link")).toBeVisible();
    await page.getByText("Scan another").click();
  }
});
test("camera denial, retry and automatic stream release", async ({ page }) => {
  await page.goto(route);
  await page.evaluate(async (url) => {
    const image = new Image();
    image.src = url;
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = image.width;
    canvas.getContext("2d")!.drawImage(image, 0, 0);
    let denied = true;
    navigator.mediaDevices.getUserMedia = async () => {
      if (denied) {
        denied = false;
        throw new DOMException("Denied", "NotAllowedError");
      }
      const stream = canvas.captureStream(8);
      setInterval(() => canvas.getContext("2d")!.drawImage(image, 0, 0), 125);
      const track = stream.getVideoTracks()[0];
      Object.assign(window, { track });
      return stream;
    };
  }, data("website"));
  await page.getByRole("button", { name: "Camera", exact: true }).click();
  await page.getByText("Start camera").click();
  await expect(page.getByRole("alert")).toContainText("denied");
  await page.getByText("Start camera").click();
  await expect(page.getByText("Open link")).toBeVisible();
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          (window as Window & { track?: MediaStreamTrack }).track?.readyState,
      ),
    )
    .toBe("ended");
});
test("reads a styled LocalKit export", async ({ page }) => {
  await page.goto("/tools/qr-code-generator/");
  await page
    .getByLabel("Link or text", { exact: true })
    .fill("https://localkit.dev/");
  await page.getByRole("button", { name: "Customize" }).click();
  await page
    .getByRole("group", { name: "Dots" })
    .getByRole("button", { name: "Dots", exact: true })
    .click();
  const pending = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download", exact: true }).click();
  const download = await pending;
  await page.goto(route);
  await page.getByLabel("QR code image").setInputFiles({
    name: "styled.png",
    mimeType: "image/png",
    buffer: readFileSync(await download.path()),
  });
  await expect(page.getByText("Open link")).toHaveAttribute(
    "href",
    "https://localkit.dev/",
  );
});
