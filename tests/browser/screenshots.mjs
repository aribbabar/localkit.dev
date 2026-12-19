import { preview } from "astro";
import { chromium } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
const output = process.argv[2] ?? "review/final";
const routes = fs
  .globSync("**/*.html", { cwd: "dist" })
  .map((file) => "/" + file.replaceAll("\\", "/").replace(/index\.html$/, ""))
  .sort();
const widths = [1440, 1024, 768, 375];
const themes = ["dark", "light"];
const server = await preview({
  server: { host: "127.0.0.1", port: 4392 },
  logLevel: "error",
});
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
});
try {
  fs.mkdirSync(output, { recursive: true });
  const rows = routes.map((route) => {
    const name = route.slice(1, -1).replaceAll("/", "-") || "home";
    return { route, name };
  });
  const jobs = rows.flatMap((row) =>
    widths.flatMap((width) =>
      themes.map((theme) => ({ ...row, width, theme })),
    ),
  );
  await Promise.all(
    Array.from({ length: 4 }, async () => {
      while (jobs.length) {
        const { route, name, width, theme } = jobs.shift();
        const page = await browser.newPage({
          colorScheme: theme,
          viewport: { width, height: 900 },
        });
        try {
          const response = await page.goto("http://127.0.0.1:4392" + route);
          if (!response.ok()) throw Error(route);
          await page.waitForFunction(
            () => !document.querySelector("astro-island[ssr]"),
          );
          await page.evaluate(() => document.fonts.ready);
          await page.mouse.move(width - 1, 899);
          await page.waitForTimeout(350);
          const base = path.join(output, name + "-" + width + "-" + theme);
          if (process.env.CAPTURE_LAYOUT && theme === "dark") {
            const layout = await page.evaluate(() =>
              Array.from(
                document.querySelectorAll("body *:not(script,style)"),
              ).map((el) => {
                const s = getComputedStyle(el);
                const r = el.getBoundingClientRect();
                return [
                  el.localName,
                  el.getAttribute("class"),
                  r.x,
                  r.y,
                  r.width,
                  r.height,
                  s.color,
                  s.backgroundColor,
                  s.fontSize,
                  s.fontWeight,
                  s.lineHeight,
                  s.borderRadius,
                  s.display,
                  s.boxShadow,
                  s.opacity,
                  s.filter,
                  s.borderColor,
                ];
              }),
            );
            fs.writeFileSync(base + ".json", JSON.stringify(layout));
          }
          await page.screenshot({
            path: base + ".png",
            animations: "disabled",
            fullPage: true,
          });
          console.log(name, width, theme);
        } finally {
          await page.close();
        }
      }
    }),
  );

  const states = [];
  for (const theme of themes) {
    const page = await browser.newPage({
      colorScheme: theme,
      viewport: { width: 1440, height: 900 },
    });
    const visit = async (route) => {
      await page.goto("http://127.0.0.1:4392" + route);
      await page.waitForFunction(
        () => !document.querySelector("astro-island[ssr]"),
      );
      await page.evaluate(() => document.fonts.ready);
    };
    const capture = async (name, fullPage = true) => {
      const file = name + "-" + theme + ".png";
      await page.waitForTimeout(300);
      await page.screenshot({
        path: path.join(output, file),
        animations: "disabled",
        fullPage,
      });
      states.push('<a href="' + file + '">' + name + " (" + theme + ")</a>");
    };
    await visit("/");
    await page.locator('button[data-category="image"]').click();
    await capture("image-filter");
    await visit("/tools/llm-cost-calculator/");
    await page.getByRole("combobox").focus();
    await capture("model-list", false);
    await page.keyboard.press("Escape");
    await page
      .getByRole("button", { name: "Add model", exact: true })
      .first()
      .click();
    await page.getByRole("dialog").waitFor();
    await capture("model-dialog", false);
    await visit("/tools/image-converter/");
    await page
      .locator("input[type=file]")
      .first()
      .setInputFiles("tests/images/JPG.jpg");
    const convert = page.getByRole("button", { name: "Convert", exact: true });
    await convert.waitFor();
    await capture("image-settings");
    await convert.click();
    await page.getByText("Conversion Complete", { exact: true }).waitFor();
    await capture("image-result");
    await page.close();
  }
  fs.writeFileSync(
    path.join(output, "index.html"),
    `<!doctype html><meta charset="utf-8"><title>LocalKit screenshots</title><style>body{font:16px system-ui;margin:3vw;background:#10121b;color:#eee}table{border-collapse:collapse}th,td{padding:10px;text-align:left;border-bottom:1px solid #343646}a{color:#90dabe}</style><h1>LocalKit · ${routes.length} pages</h1><table><tr><th>Page</th>${widths.map((w) => "<th>" + w + " px</th>").join("")}</tr>${rows.map(({ route, name }) => "<tr><td>" + route + "</td>" + widths.map((w) => "<td>" + themes.map((t) => '<a href="' + name + "-" + w + "-" + t + '.png">' + t + "</a>").join(" / ") + "</td>").join("") + "</tr>").join("")}</table><h2>Interactive states</h2><p>${states.join(" · ")}</p>`,
  );
} finally {
  await browser.close();
  await server.stop();
}
