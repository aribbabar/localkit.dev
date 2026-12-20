import { expect, test, vi } from "vitest";
import { loadPhotos } from "../src/components/image-collage/useCollagePhotos";
const files = Array.from({ length: 23 }, (_, i) => new File([], String(i)));
function photo(file: File) {
  return {
    file,
    id: file.name,
    name: file.name,
    size: 0,
    width: 1,
    height: 1,
    url: "blob:" + file.name,
  };
}
test("large selections limit concurrent decodes and retain input order on partial failure", async () => {
  let active = 0,
    peak = 0;
  const { photos, failure } = await loadPhotos(files, async (file) => {
    peak = Math.max(peak, ++active);
    await new Promise((resolve) =>
      setTimeout(resolve, file.name === "0" ? 10 : 1),
    );
    active--;
    if (file.name === "2") throw Error("Invalid image");
    return photo(file);
  });
  expect(peak).toBe(3);
  expect(photos.map((p) => p.file)).toEqual(
    files.filter((f) => f.name !== "2"),
  );
  expect(failure).toEqual(Error("Invalid image"));
});
test("cancellation stops scheduling and releases in-flight URLs", async () => {
  const abort = new AbortController();
  const revoke = vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});
  try {
    const pending = loadPhotos(
      files,
      async (file) => photo(file),
      abort.signal,
    );
    abort.abort();
    expect((await pending).photos).toEqual([]);
    expect(revoke).toHaveBeenCalledTimes(3);
  } finally {
    revoke.mockRestore();
  }
});
