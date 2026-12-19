import { expect, it } from "vitest";
import {
  formatDecimalSize,
  formatSize,
  toDownloadFile,
} from "../src/lib/files";
it("shows decimal upload limits in the compressor", () => {
  expect([200000, 1000000].map(formatDecimalSize)).toEqual([
    "200.0 KB",
    "1.0 MB",
  ]);
});
it("formats byte counts at unit boundaries", () => {
  expect([0, 1023, 1024, 1048576, 1073741824].map(formatSize)).toEqual([
    "0 B",
    "1023 B",
    "1.0 KB",
    "1.0 MB",
    "1.0 GB",
  ]);
});
it("keeps only the blob and filename for download", () => {
  const result = {
    name: "file",
    blob: new Blob(["test"]),
    buffer: new ArrayBuffer(4),
  };
  expect(toDownloadFile(result)).toEqual({
    name: result.name,
    blob: result.blob,
  });
});
