import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { downloadWithRetry } from "../scripts/download-with-retry.mjs";

const url = "https://example.com/config.json";
const request = vi.fn<typeof fetch>();

beforeEach(() => {
  vi.useFakeTimers({ now: new Date("2026-12-20T12:00:00Z") });
  vi.stubGlobal("fetch", request.mockReset());
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it.each([
  ["30", 30000],
  ["Sun, 20 Dec 2026 12:01:00 GMT", 60000],
  ["Sun, 20 Dec 2026 11:59:00 GMT", 2000],
  ["1", 2000],
  ["invalid", 2000],
] as const)(
  "waits before retrying a 429 with Retry-After %s",
  async (header, delay) => {
    const success = new Response("ok");
    request
      .mockResolvedValueOnce(
        new Response(null, {
          status: 429,
          headers: { "Retry-After": header },
        }),
      )
      .mockResolvedValueOnce(success);
    const save = vi.fn();
    const result = downloadWithRetry(url, save);
    await vi.advanceTimersByTimeAsync(delay - 1);
    expect(request).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    await result;
    expect(save).toHaveBeenCalledExactlyOnceWith(success.body);
  },
);

it("doubles delays across network and server failures and stops after six attempts", async () => {
  request
    .mockRejectedValueOnce(new Error("offline"))
    .mockResolvedValue(new Response(null, { status: 503 }));
  const result = expect(downloadWithRetry(url, vi.fn())).rejects.toThrow("503");
  for (const [i, delay] of [2000, 4000, 8000, 16000, 32000].entries()) {
    await vi.advanceTimersByTimeAsync(delay - 1);
    expect(request).toHaveBeenCalledTimes(i + 1);
    await vi.advanceTimersByTimeAsync(1);
  }
  await result;
  expect(request).toHaveBeenCalledTimes(6);
});

it("fails immediately for a missing file", async () => {
  request.mockResolvedValue(new Response(null, { status: 404 }));
  await expect(downloadWithRetry(url, vi.fn())).rejects.toThrow("404");
  expect(request).toHaveBeenCalledTimes(1);
});
