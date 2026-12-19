import { cancelFFmpeg, withVideoInput } from "./ffmpeg";

export interface VideoSettings {
  format: "mp4" | "webm";
  crf: number;
  height: number;
  fps: number;
  audio: number;
}
export const presets = [
  { crf: 20, height: 0, audio: 128 },
  { crf: 25, height: 1080, audio: 96 },
  { crf: 30, height: 720, audio: 64 },
];

export function bitrate(bytes: number, duration: number, audio: number) {
  if (!Number.isFinite(duration) || duration <= 0)
    throw Error("Unknown duration. Try compression by quality.");
  const rate = Math.floor((bytes * 8 * 0.96) / duration / 1000 - audio);
  if (rate < 100)
    throw Error(
      "This limit leaves too little video data. Increase the size or remove audio.",
    );
  return rate;
}

export function compressionArgs(
  input: string,
  output: string,
  s: VideoSettings,
  rate?: number,
  vp8 = false,
) {
  const webm = s.format === "webm";
  const args = ["-y", "-i", input, "-map", "0:v:0"];
  // Limit the short side for both orientations. Round down for 4:2:0 encoders.
  const factor = s.height ? "min(1," + s.height + "/min(iw,ih))" : "1";
  args.push(
    "-vf",
    "scale='trunc(iw*" + factor + "/2)*2':'trunc(ih*" + factor + "/2)*2'",
    "-pix_fmt",
    "yuv420p",
  );
  if (s.fps) args.push("-r", String(s.fps));
  if (webm && vp8)
    args.push(
      "-c:v",
      "libvpx",
      "-deadline",
      "good",
      "-cpu-used",
      "4",
      "-threads",
      "1",
    );
  else if (webm)
    args.push("-c:v", "libvpx-vp9", "-deadline", "realtime", "-cpu-used", "5");
  else
    args.push(
      "-c:v",
      "libx264",
      "-preset",
      "veryfast",
      "-movflags",
      "+faststart",
    );
  if (rate) args.push("-b:v", rate + "k");
  else {
    args.push("-crf", String(s.crf));
    if (webm) args.push("-b:v", "0");
  }
  if (s.audio)
    args.push(
      "-map",
      "0:a:0?",
      "-c:a",
      webm ? "libopus" : "aac",
      "-b:a",
      s.audio + "k",
    );
  else args.push("-an");
  return [...args, output];
}

// Some WASM builds trap inside libvpx-vp9. A trapped worker cannot be
// reused, so start a fresh one and remember the working codec for the batch.
let useVp8 = false;
export async function compressVideo(
  file: File,
  settings: VideoSettings,
  target: number | undefined,
  progress: (fraction: number) => void,
) {
  try {
    return await encodeVideo(file, settings, target, progress);
  } catch (error) {
    if (!String(error).includes("memory access out of bounds")) throw error;
    cancelFFmpeg();
    if (settings.format !== "webm" || useVp8)
      throw Error(
        "Not enough memory. Try a smaller video or lower resolution.",
      );
    useVp8 = true;
    progress(0);
    return encodeVideo(file, settings, target, progress);
  }
}

async function encodeVideo(
  file: File,
  settings: VideoSettings,
  target: number | undefined,
  progress: (fraction: number) => void,
) {
  return withVideoInput(
    file,
    settings.format,
    progress,
    async (ffmpeg, input, output) => {
      let rate: number | undefined;
      if (target) {
        const report = output + ".json";
        // The WASM probe can return a nonzero status after writing a valid report.
        // Each job has a unique path, so validate the report itself.
        let duration: number;
        let audio: number;
        try {
          await ffmpeg.ffprobe([
            "-v",
            "error",
            "-show_entries",
            "format=duration:stream=codec_type",
            "-of",
            "json",
            input,
            "-o",
            report,
          ]);
          const info = JSON.parse(
            String(await ffmpeg.readFile(report, "utf8")),
          );
          audio = info.streams.some(
            (s: { codec_type: string }) => s.codec_type === "audio",
          )
            ? settings.audio
            : 0;
          duration = Number(info.format?.duration);
        } catch {
          throw Error("Couldn’t read duration. Try compression by quality.");
        } finally {
          await ffmpeg.deleteFile(report).catch(() => {});
        }
        rate = bitrate(target, duration, audio);
      }
      for (let attempt = 0; attempt < 2; attempt++) {
        progress(0);
        const status = await ffmpeg.exec(
          compressionArgs(input, output, settings, rate, useVp8),
        );
        if (status !== 0)
          throw Error(
            "Encoding failed. Try a lower resolution or a different format.",
          );
        const bytes = await ffmpeg.readFile(output);
        if (!(bytes instanceof Uint8Array) || !bytes.length)
          throw Error("No video was produced.");
        if (!target || bytes.length <= target) {
          return {
            codec:
              settings.format === "webm" ? (useVp8 ? "VP8" : "VP9") : "H.264",
            name:
              file.name.replace(/\.[^.]+$/, "") +
              (settings.format === "webm"
                ? useVp8
                  ? "-compressed-vp8."
                  : "-compressed-vp9."
                : "-compressed.") +
              settings.format,
            blob: new Blob([bytes as Uint8Array<ArrayBuffer>], {
              type: "video/" + settings.format,
            }),
          };
        }
        // A single-pass encoder can overshoot, especially on short clips.
        rate = Math.floor(((rate! * target) / bytes.length) * 0.9);
        if (rate < 100) break;
      }
      throw Error(
        "Couldn’t meet this limit. Try a larger size or lower resolution.",
      );
    },
  );
}
