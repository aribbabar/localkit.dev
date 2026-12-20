import { test, expect } from "@playwright/test";
test("task browsing, pinning, recent tools and keyboard navigation", async ({
  page,
}) => {
  await page.goto("/");
  await page.click('[data-mode="task"]');
  await page.click('[data-filter="compare"]');
  await expect(page.locator("[data-tool]")).toHaveCount(3);
  await page.click('[data-pin="csv-diff"]');
  await page.reload();
  await page.locator("#personal a").click();
  await page.click('[data-palette="family"]');
  await expect(page.locator("#tool-options").getByRole("option")).toHaveCount(
    11,
  );
  await page.keyboard.press("Escape");
  await page.keyboard.press("Control+k");
  await page.keyboard.type("remove bg");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/background-remover/);
  await page.goto("/");
  await expect(page.locator("#personal")).toContainText("Background Remover");
  await page.getByText("Clear history").click();
  await expect(page.locator("#personal a")).toHaveCount(1);
});
test("local file opens in the chosen tool without persisting the filename", async ({
  page,
}) => {
  await page.goto("/");
  await page.locator("#local-file").setInputFiles({
    name: "customers.csv",
    mimeType: "text/csv",
    buffer: Buffer.from("id,city\n1,London"),
  });
  await expect(page.locator("[data-tool]")).toHaveCount(10);
  const tab = page.waitForEvent("popup");
  await page.click('[data-tool="csv-cleaner"] a');
  const child = await tab;
  await expect(child.locator("main")).toContainText("customers.csv");
  await expect(child).toHaveURL(/csv-cleaner\/$/);
  expect(
    await child.evaluate(() => JSON.stringify(localStorage)),
  ).not.toContain("customers.csv");
});
test("mobile browsing and unsupported files", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 840 });
  await page.goto("/");
  await page.locator("#local-file").setInputFiles({
    name: "unknown.xyz",
    mimeType: "application/octet-stream",
    buffer: Buffer.from("test"),
  });
  await expect(page.locator("#catalog-status")).toContainText("No tools");
  await page.click("#clear-file");
  await page.locator("#mobile-filter").selectOption("data");
  await expect(page.locator("[data-tool]")).toHaveCount(11);
});
test("a dropped image loads in the PDF creator", async ({ page }) => {
  await page.goto("/");
  await page.evaluate(async () => {
    const canvas = document.createElement("canvas");
    const png = await new Promise<Blob>((resolve) =>
      canvas.toBlob((blob) => resolve(blob!)),
    );
    const dataTransfer = new DataTransfer();
    dataTransfer.items.add(
      new File([png], "example.png", { type: "image/png" }),
    );
    document
      .querySelector("#drop-zone")!
      .dispatchEvent(new DragEvent("drop", { bubbles: true, dataTransfer }));
  });
  const tab = page.waitForEvent("popup");
  await page.click('[data-tool="images-to-pdf"] a');
  await expect((await tab).locator("main li[draggable]")).toContainText(
    "example.png",
  );
});
