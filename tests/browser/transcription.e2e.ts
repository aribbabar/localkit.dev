import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";

test("local Whisper transcription, seeking and export", async ({ page }) => {
  test.setTimeout(150000);
  const remote: string[] = [];
  page.on("request", (r) => {
    if (
      r.url().startsWith("http") &&
      (!r.url().startsWith("http://127.0.0.1:4388/") || r.method() !== "GET")
    )
      remote.push(r.url());
  });
  await page.goto("/tools/audio-to-text/");
  await page
    .locator("astro-island:not([ssr]) input[type=file]")
    .setInputFiles("tests/audio/morning.wav");
  const models = page.getByRole("group", { name: "Transcription model" });
  await expect(models.getByRole("radio", { name: "Balanced" })).toBeChecked();
  await expect(models.getByText("Recommended")).toBeVisible();
  await expect(
    page.getByText(/Review your transcript before using it/),
  ).toBeVisible();
  await models.getByRole("radio", { name: "Whisper Small" }).check();
  await models.getByRole("radio", { name: "Fast" }).check();
  const start = page.getByRole("button", { name: "Transcribe", exact: true });
  await start.click();
  await page.getByRole("button", { name: "Cancel" }).click();
  await start.click();
  const first = page.getByLabel("Segment 1", { exact: true });
  await expect(first).toBeVisible({ timeout: 120000 });
  await expect(first).toHaveValue(/\S/);
  await page
    .getByRole("button", { name: /^\d\d:\d\d:\d\d$/ })
    .first()
    .click();
  await expect
    .poll(() =>
      page
        .locator("audio")
        .evaluate((e) => (e as HTMLAudioElement).currentTime),
    )
    .toBeGreaterThan(0);
  await first.fill("Edited transcript");
  for (const ext of ["txt", "srt", "vtt", "json"]) {
    const pending = page.waitForEvent("download");
    await page.getByRole("button", { name: "Download " + ext }).click();
    const download = await pending;
    expect(download.suggestedFilename()).toBe("morning." + ext);
    expect(await readFile(await download.path(), "utf8")).toContain(
      "Edited transcript",
    );
  }
  expect(remote).toEqual([]);
});

test("decodes video with the local FFmpeg fallback", async ({ page }) => {
  test.setTimeout(120000);
  await page.addInitScript(() => {
    const decode = OfflineAudioContext.prototype.decodeAudioData;
    OfflineAudioContext.prototype.decodeAudioData = function (data) {
      if (new DataView(data).getUint32(0) !== 0x52494646)
        return Promise.reject(new Error("Test unsupported codec"));
      return decode.call(this, data);
    };
  });
  await page.goto("/tools/audio-to-text/");
  await page
    .locator("astro-island:not([ssr]) input[type=file]")
    .setInputFiles("tests/audio/morning.mp4");
  await page.getByRole("radio", { name: "Fast" }).check();
  await page.getByLabel("Spoken language").selectOption("english");
  await page.getByRole("button", { name: "Transcribe", exact: true }).click();
  await expect(page.getByLabel("Segment 1", { exact: true })).toHaveValue(
    /\S/,
    { timeout: 100000 },
  );
  await expect
    .poll(() =>
      page.locator("audio").evaluate((e) => (e as HTMLAudioElement).duration),
    )
    .toBeGreaterThan(7);
});

test("Balanced exports ordered timestamps across the 30-second boundary", async ({
  page,
}) => {
  test.setTimeout(180000);
  await page.goto("/tools/audio-to-text/");
  await page
    .locator("astro-island:not([ssr]) input[type=file]")
    .setInputFiles("tests/audio/meeting.mp3");
  await expect(page.getByRole("radio", { name: "Balanced" })).toBeChecked();
  await page.getByLabel("Spoken language").selectOption("english");
  await page.getByRole("button", { name: "Transcribe", exact: true }).click();
  await expect(page.getByLabel("Segment 1", { exact: true })).toBeVisible({
    timeout: 160000,
  });
  const pending = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download JSON" }).click();
  const cues: { start: number; end: number; text: string }[] = JSON.parse(
    await readFile(await (await pending).path(), "utf8"),
  );
  expect(cues.every((c) => c.text.trim().length > 0)).toBe(true);
  expect(cues.at(-1)!.end).toBeGreaterThan(30);
  for (const [index, cue] of cues.entries()) {
    expect(cue.start).toBeGreaterThanOrEqual(cues[index - 1]?.end ?? 0);
    expect(cue.end).toBeGreaterThan(cue.start);
  }
});
