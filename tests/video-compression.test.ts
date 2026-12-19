import { it, expect } from "vitest";
import {
  bitrate,
  compressionArgs,
  presets,
} from "../src/lib/video-compression";
it("reserves space for container overhead and audio", () => {
  expect(bitrate(10000000, 60, 96)).toBe(1184);
  expect(bitrate(10000000, 60, 0)).toBe(1280);
  expect(() => bitrate(1000, 60, 0)).toThrow("limit");
  expect(() => bitrate(1000, NaN, 0)).toThrow("duration");
});
it("separates target and quality encoding", () => {
  const settings = { ...presets[1], fps: 0, format: "mp4" as const };
  const quality = compressionArgs("in", "out", settings);
  expect(quality).toEqual(
    expect.arrayContaining(["libx264", "-crf", "25", "aac", "96k"]),
  );
  expect(quality.join(" ")).toContain("min(1,1080/min(iw,ih))");
  const target = compressionArgs(
    "in",
    "out",
    { ...settings, format: "webm", audio: 0, fps: 24 },
    900,
  );
  expect(target).toEqual(
    expect.arrayContaining(["libvpx-vp9", "-b:v", "900k", "-an", "24"]),
  );
  expect(target).not.toContain("-crf");
});
