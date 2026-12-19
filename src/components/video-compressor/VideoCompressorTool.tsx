import { useState, useEffect } from "react";
import {
  ACCEPTED_VIDEO_INPUT,
  isAcceptedVideo,
  cancelFFmpeg,
} from "../../lib/ffmpeg";
import {
  compressVideo,
  presets,
  bitrate,
  type VideoSettings,
} from "../../lib/video-compression";
import CompressorWorkspace, { Choices } from "../ui/CompressorWorkspace";
import shared from "../ui/Shared.module.css";

function Estimate({
  file,
  target,
  audio,
}: {
  file: File;
  target: number;
  audio: number;
}) {
  const [duration, setDuration] = useState(0);
  useEffect(() => {
    const video = document.createElement("video");
    const url = URL.createObjectURL(file);
    setDuration(0);
    video.preload = "metadata";
    video.onloadedmetadata = () => setDuration(video.duration);
    video.src = url;
    return () => {
      video.onloadedmetadata = null;
      video.removeAttribute("src");
      video.load();
      URL.revokeObjectURL(url);
    };
  }, [file]);
  if (!duration || !Number.isFinite(duration))
    return <p>Duration and bitrate will be checked before encoding.</p>;
  try {
    const rate = bitrate(target, duration, audio);
    return (
      <p>
        About {rate.toLocaleString()} kbps for video{audio ? " with audio" : ""}
        . Estimated output {((target * 0.96) / 1e6).toFixed(2)} MB.
      </p>
    );
  } catch {
    return <p>This limit may be too small. Increase it or turn off audio.</p>;
  }
}
export default function VideoCompressorTool() {
  const [options, set] = useState<VideoSettings>({
    ...presets[1],
    format: "mp4",
    fps: 0,
  });
  const select = (
    key: "height" | "fps" | "audio",
    label: string,
    values: number[],
    unit: string,
    zero: string,
  ) => (
    <label>
      {label}
      <select
        className={shared.select}
        value={options[key]}
        onChange={(e) => set({ ...options, [key]: Number(e.target.value) })}
      >
        {values.map((n) => (
          <option key={n} value={n}>
            {n ? n + unit : zero}
          </option>
        ))}
      </select>
    </label>
  );
  return (
    <CompressorWorkspace
      kind="video"
      hint="MP4, MOV, WebM, AVI, MKV and more"
      accept={ACCEPTED_VIDEO_INPUT}
      accepts={isAcceptedVideo}
      cancel={cancelFFmpeg}
      compress={(file, target, progress) =>
        compressVideo(file, options, target, progress)
      }
      settings={(target, files) => (
        <>
          {target === undefined ? (
            <>
              <Choices
                labels={["High quality", "Balanced", "Maximum compression"]}
                selected={presets.findIndex(
                  (p) =>
                    p.crf === options.crf &&
                    p.height === options.height &&
                    p.audio === options.audio,
                )}
                onSelect={(i) => set({ ...options, ...presets[i] })}
              />
              <label>
                Quality · CRF {options.crf}
                <input
                  type="range"
                  min="16"
                  max="40"
                  value={options.crf}
                  onChange={(e) => set({ ...options, crf: +e.target.value })}
                />
              </label>
              <p>
                Lower values keep more detail. File size depends on the footage.
              </p>
            </>
          ) : files.length === 1 ? (
            <Estimate file={files[0]} target={target} audio={options.audio} />
          ) : (
            <p>Bitrate is calculated separately for each video.</p>
          )}
          <label>
            Output
            <select
              className={shared.select}
              value={options.format}
              onChange={(e) =>
                set({
                  ...options,
                  format: e.target.value === "mp4" ? "mp4" : "webm",
                })
              }
            >
              <option value="mp4">MP4 · H.264</option>
              <option value="webm">WebM · VP9 or VP8</option>
            </select>
          </label>
          {select(
            "height",
            "Resolution limit",
            [0, 1080, 720, 480, 360],
            "p",
            "Original",
          )}

          {select("fps", "Frame rate", [0, 30, 24, 15], " fps", "Original")}
          {select("audio", "Audio", [128, 96, 64, 0], " kbps", "Remove audio")}
        </>
      )}
    />
  );
}
