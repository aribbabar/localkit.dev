import { useState } from "react";
import { createEngine } from "../../workers/client";
import type { ImageSettings } from "../../lib/image-compression";
import CompressorWorkspace, { Choices } from "../ui/CompressorWorkspace";
const engine = createEngine<typeof import("../../lib/image-compression")>(
  () =>
    new Worker(
      new URL("../../workers/compressImage.worker.ts", import.meta.url),
      { type: "module" },
    ),
);
const compress = engine.method("compressImage");
const presets = [90, 75, 50];
export default function ImageCompressorTool() {
  const [options, set] = useState<ImageSettings>({
    quality: 75,
    strip: true,
    lossless: false,
    palette: false,
    shrink: false,
    webp: false,
  });
  const toggle = (
    key: "strip" | "lossless" | "palette" | "webp" | "shrink",
    label: string,
  ) => (
    <label>
      <input
        type="checkbox"
        checked={options[key]}
        onChange={(e) => set({ ...options, [key]: e.target.checked })}
      />
      {label}
    </label>
  );
  return (
    <CompressorWorkspace
      kind="image"
      hint="Still JPEG, PNG and WebP images"
      accept=".jpg,.jpeg,.png,.webp"
      accepts={(file) => /\.(jpe?g|png|webp)$/i.test(file.name)}
      compress={(file, target) => compress(file, options, target)}
      cancel={engine.cancel}
      settings={(target, files) => {
        const png = !options.webp && files.some((f) => /\.png$/i.test(f.name));
        const webp = options.webp || files.some((f) => /\.webp$/i.test(f.name));
        const adjustable =
          (!options.webp && files.some((f) => /\.jpe?g$/i.test(f.name))) ||
          (png && options.palette) ||
          (webp && !options.lossless);
        return (
          <>
            {target === undefined && adjustable && (
              <>
                <Choices
                  labels={["High quality", "Balanced", "Maximum compression"]}
                  selected={presets.indexOf(options.quality)}
                  onSelect={(i) => set({ ...options, quality: presets[i] })}
                />
                <label>
                  Quality · {options.quality}%
                  <input
                    type="range"
                    min="1"
                    max="100"
                    value={options.quality}
                    onChange={(e) =>
                      set({ ...options, quality: +e.target.value })
                    }
                  />
                </label>
              </>
            )}
            {toggle("webp", "Convert to WebP")}
            {webp && toggle("lossless", "Lossless WebP")}
            {png && (
              <>
                {toggle("palette", "Reduce PNG colors")}
                <p>
                  {options.palette
                    ? "Uses a smaller palette of up to 256 colors."
                    : "PNG stays lossless. Reduce colors for smaller files."}
                </p>
              </>
            )}
            {target !== undefined &&
              toggle("shrink", "Allow smaller dimensions to meet the limit")}
            {toggle("strip", "Remove metadata")}
          </>
        );
      }}
    />
  );
}
