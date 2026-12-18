import { defineConfig } from "@playwright/test";
const baseURL = "http://127.0.0.1:4388";
export default defineConfig({
  testDir: "tests/browser",
  testMatch: "**/*.e2e.ts",
  timeout: 60000,
  expect: { timeout: 12000 },
  use: {
    baseURL,
    launchOptions: { executablePath: process.env.CHROMIUM_PATH },
  },
  globalSetup: "./tests/browser/preview.ts",
});
