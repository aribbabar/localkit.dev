import fs from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const initMock = vi.fn(async () => undefined);
const potraceMock = vi.fn(
  async (imageData: ImageData, options: Record<string, unknown>) => {
    return `<svg data-width="${imageData.width}" data-height="${imageData.height}" data-extractcolors="${String(options.extractcolors)}"></svg>`;
  },
);

vi.mock("esm-potrace-wasm", () => ({
  init: initMock,
  potrace: potraceMock,
}));

import {
  defaults,
  PREVIEW_SIZE,
  convertFile,
  removeMatte,
  describeSvg,
  colorSettings,
  exportSize,
} from "../src/lib/image-to-svg";

const ILLUSTRATIONS_DIR = path.join(__dirname, "illustrations");

function createFixtureFile(filename: string) {
  const filePath = path.join(ILLUSTRATIONS_DIR, filename);
  const buffer = fs.readFileSync(filePath);
  const extension = path.extname(filename).toLowerCase();
  const mimeTypes: Record<string, string> = {
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".png": "image/png",
    ".webp": "image/webp",
  };

  return new File([buffer], filename, {
    type: mimeTypes[extension] ?? "application/octet-stream",
  });
}

describe("image to svg conversion", () => {
  beforeEach(() => {
    initMock.mockClear();
    potraceMock.mockClear();

    vi.stubGlobal(
      "createImageBitmap",
      vi.fn(
        async (
          _file: File,
          options?: { resizeWidth?: number; resizeHeight?: number },
        ) => ({
          width: options?.resizeWidth ?? 1600,
          height: options?.resizeHeight ?? 1200,
          close: vi.fn(),
        }),
      ),
    );

    class MockOffscreenCanvas {
      width: number;
      height: number;

      constructor(width: number, height: number) {
        this.width = width;
        this.height = height;
      }

      getContext() {
        const { width, height } = this;
        return {
          drawImage: vi.fn(),
          getImageData: vi.fn(
            () =>
              ({
                width,
                height,
                data: new Uint8ClampedArray(width * height * 4),
              }) as ImageData,
          ),
        };
      }
    }

    vi.stubGlobal("OffscreenCanvas", MockOffscreenCanvas);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("traces monochrome drafts and final files with one Potrace initialization", async () => {
    const options = { ...defaults, mode: "mono" as const };
    const file = createFixtureFile(
      "cute-cartoon-puppy-dog-illustration-free-vector.jpg",
    );
    expect(await convertFile(file, options, PREVIEW_SIZE)).toMatchObject({
      width: 512,
      height: 384,
    });
    expect(await convertFile(file, options)).toMatchObject({
      width: 1024,
      height: 768,
      name: file.name.replace(".jpg", ".svg"),
    });
    expect(initMock).toHaveBeenCalledTimes(1);
    expect(potraceMock.mock.calls[0][1].extractcolors).toBe(false);
    expect(potraceMock.mock.calls[0][0].data[0]).toBe(255);
  });
  it("applies color profiles and limits high detail photos", () => {
    expect(colorSettings(defaults)).toEqual({});
    expect(
      colorSettings({ ...defaults, preset: "illustration", colors: 8 }),
    ).toMatchObject({ preset: "poster", maxColors: 8 });
    const high = { ...defaults, detail: 95 };
    expect(exportSize(high)).toBe(1536);
    expect(exportSize({ ...high, preset: "photo" })).toBe(1024);
    expect(colorSettings({ ...high, preset: "photo" }).preset).toBe("photo");
  });
  it("keeps enclosed areas of the same color", () => {
    const data = new Uint8ClampedArray(100).fill(255);
    for (const i of [7, 11, 13, 17]) data[i * 4] = 0;
    removeMatte({ width: 5, height: 5, data } as ImageData);
    expect(data[3]).toBe(0);
    expect(data[12 * 4 + 3]).toBe(255);
  });
  it("counts unique fills and paths", () => {
    expect(describeSvg('<path fill="#abc"/><path fill="#ABC"/>')).toEqual({
      paths: 2,
      colors: 1,
    });
  });
});
