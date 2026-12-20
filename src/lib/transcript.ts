export interface Cue {
  start: number;
  end: number;
  text: string;
}

export type Format = "txt" | "srt" | "vtt" | "json";

type Segment = { timestamp: [number, number | null]; text: string };

export function toCues(segments: Segment[], duration: number): Cue[] {
  const cues: Cue[] = [];
  for (const [
    i,
    {
      timestamp: [start, end],
      text,
    },
  ] of segments.entries()) {
    const from = Math.max(0, start, cues.at(-1)?.end ?? 0);
    const to = Math.min(
      duration,
      end ?? segments[i + 1]?.timestamp[0] ?? duration,
    );
    if (text.trim() && Math.round(to * 1000) > Math.round(from * 1000)) {
      cues.push({ start: from, end: to, text: text.trim() });
    }
  }
  return cues;
}

export function timecode(seconds: number, separator = ".") {
  const ms = Math.round(seconds * 1000);
  const pad = (n: number) => String(Math.floor(n)).padStart(2, "0");
  return (
    pad(ms / 3600000) +
    ":" +
    pad((ms / 60000) % 60) +
    ":" +
    pad((ms / 1000) % 60) +
    separator +
    String(ms % 1000).padStart(3, "0")
  );
}

export function serialize(cues: Cue[], format: Format) {
  const lines = cues.filter((c) => c.text.trim());
  if (format === "json") return JSON.stringify(lines, null, 2);
  if (format === "txt") return lines.map((c) => c.text.trim()).join("\n");
  const vtt = format === "vtt";
  const stamp = (n: number) => timecode(n, vtt ? "." : ",");
  return (
    (vtt ? "WEBVTT\n\n" : "") +
    lines
      .map(({ start, end, text }, i) => {
        const content = text
          .trim()
          .replace(/\s*\r?\n\s*/g, " ")
          .replaceAll("&", "&amp;")
          .replaceAll("<", "&lt;")
          .replaceAll(">", "&gt;");
        return (
          (vtt ? "" : i + 1 + "\n") +
          stamp(start) +
          " --> " +
          stamp(end) +
          "\n" +
          content
        );
      })
      .join("\n\n") +
    "\n"
  );
}
