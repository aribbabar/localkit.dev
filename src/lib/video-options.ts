export const VIDEO_FORMATS = [
  { ext: "mp4", label: "MP4", mime: "video/mp4" },
  { ext: "webm", label: "WebM", mime: "video/webm" },
  { ext: "avi", label: "AVI", mime: "video/x-msvideo" },
  { ext: "mkv", label: "MKV", mime: "video/x-matroska" },
  { ext: "mov", label: "MOV", mime: "video/quicktime" },
  { ext: "flv", label: "FLV", mime: "video/x-flv" },
  { ext: "ogv", label: "OGV", mime: "video/ogg" },
  { ext: "ts", label: "TS", mime: "video/mp2t" },
  { ext: "gif", label: "GIF", mime: "image/gif" },
  { ext: "mp3", label: "MP3 (audio)", mime: "audio/mpeg" },
  { ext: "wav", label: "WAV (audio)", mime: "audio/wav" },
  { ext: "ogg", label: "OGG (audio)", mime: "audio/ogg" },
  { ext: "aac", label: "AAC (audio)", mime: "audio/aac" },
  { ext: "flac", label: "FLAC (audio)", mime: "audio/flac" },
] as const;

export const QUALITY_PRESETS = [
  { value: "18", label: "High (CRF 18)" },
  { value: "23", label: "Medium (CRF 23)" },
  { value: "28", label: "Low (CRF 28)" },
  { value: "35", label: "Very Low (CRF 35)" },
] as const;

export const RESOLUTION_OPTIONS = [
  { value: "", label: "Original" },
  { value: "1920x1080", label: "1080p" },
  { value: "1280x720", label: "720p" },
  { value: "854x480", label: "480p" },
  { value: "640x360", label: "360p" },
] as const;

export const FRAMERATE_OPTIONS = [
  { value: 0, label: "Original" },
  { value: 60, label: "60 fps" },
  { value: 30, label: "30 fps" },
  { value: 24, label: "24 fps" },
  { value: 15, label: "15 fps" },
] as const;

export const AUDIO_BITRATE_OPTIONS = [
  { value: "", label: "Default" },
  { value: "320k", label: "320 kbps" },
  { value: "256k", label: "256 kbps" },
  { value: "192k", label: "192 kbps" },
  { value: "128k", label: "128 kbps" },
  { value: "96k", label: "96 kbps" },
  { value: "64k", label: "64 kbps" },
] as const;

export const PRESET_OPTIONS = [
  { value: "ultrafast", label: "Ultrafast" },
  { value: "fast", label: "Fast" },
  { value: "medium", label: "Medium" },
  { value: "slow", label: "Slow (better compression)" },
] as const;

export const CONVERSION_MODE_OPTIONS = [
  {
    value: "fast",
    label: "Fast",
    description: "Faster transcode",
  },
  {
    value: "balanced",
    label: "Balanced",
    description: "Re-encode normally",
  },
  {
    value: "small",
    label: "Small",
    description: "Prefer compression",
  },
] as const;

const AUDIO_ONLY_FORMATS = new Set(["mp3", "wav", "ogg", "aac", "flac"]);

export const ACCEPTED_VIDEO_INPUT =
  "video/*,.mp4,.webm,.avi,.mkv,.mov,.flv,.ogv,.ts,.mpeg,.mpg,.3gp,.wmv,.m4v";

export function isAudioOnlyFormat(ext: string): boolean {
  return AUDIO_ONLY_FORMATS.has(ext.toLowerCase());
}
