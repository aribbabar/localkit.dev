import { expect, test } from "@playwright/test";

test("missing pages return 404 and stay out of the sitemap", async ({
  request,
}) => {
  const response = await request.get("/tools/no-such-local-tool/");
  expect(response.status()).toBe(404);
  expect(await response.text()).toContain("Browse all tools");
  const sitemap = await request.get("/sitemap-0.xml");
  expect(await sitemap.text()).not.toContain("/404");
});

test("tool metadata and guide links work without JavaScript", async ({
  browser,
  baseURL,
}) => {
  const page = await browser.newPage({ baseURL, javaScriptEnabled: false });
  for (const [slug, guide] of [
    ["csv-to-json", "csv-tools/#csv-to-json"],
    ["image-converter", "image-converter/"],
    ["text-diff", "text-diff/"],
    ["pdf-to-word", "pdf-tools/#convert-pdf-to-word"],
  ]) {
    await page.goto(`/tools/${slug}/`);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      "href",
      `https://localkit.dev/tools/${slug}/`,
    );
    const scripts = await page
      .locator('script[type="application/ld+json"]')
      .allTextContents();
    expect(scripts.map((s) => JSON.parse(s)["@type"]).sort()).toEqual([
      "BreadcrumbList",
      "WebApplication",
    ]);
    const link = page
      .locator("nav")
      .getByRole("link", { name: "Documentation", exact: true });
    await expect(link).toHaveAttribute("href", "/docs/" + guide);
    await expect(
      page.locator("footer").getByRole("link", { name: "Documentation" }),
    ).toHaveAttribute("href", "/docs/" + guide);
    await link.click();
    const fragment = guide.split("#")[1];
    await expect(page.locator(fragment ? "#" + fragment : "h1")).toBeVisible();
  }
  await page.close();
});

for (const [slug, action] of [
  ["compress-pdf", "Compress PDF"],
  ["pdf-to-word", "Convert to Word"],
]) {
  test(`${slug} opens directly and processes a PDF`, async ({ page }) => {
    await page.goto(`/tools/${slug}/`);
    await expect(page.locator("astro-island[ssr]")).toHaveCount(0);
    await page
      .getByLabel("Choose a PDF")
      .setInputFiles("tests/pdf/sample1.pdf");
    await page.getByRole("button", { name: action, exact: true }).click();
    await expect(page.getByText("Complete", { exact: true })).toBeVisible();
  });
}
