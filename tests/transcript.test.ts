import { describe, it, expect } from "vitest";
import { serialize, timecode, toCues } from "../src/lib/transcript";

describe("transcripts", () => {
  it("bounds timestamps and closes unfinished segments", () => {
    expect(
      toCues(
        [
          { timestamp: [-1, 2], text: " One " },
          { timestamp: [1.9, null], text: " Two" },
          { timestamp: [4, 20], text: "Three" },
          { timestamp: [12, null], text: "Late" },
        ],
        6,
      ),
    ).toEqual([
      { start: 0, end: 2, text: "One" },
      { start: 2, end: 4, text: "Two" },
      { start: 4, end: 6, text: "Three" },
    ]);
    expect(toCues([{ timestamp: [0, null], text: "last" }], 2)[0].end).toBe(2);
  });
  it("rounds before formatting hours and milliseconds", () => {
    expect(timecode(3599.9999)).toBe("01:00:00.000");
    expect(timecode(367200.123, ",")).toBe("102:00:00,123");
  });
  it("exports edits, drops cleared text and preserves valid subtitle boundaries", () => {
    const cues = [
      { start: 0, end: 1, text: " " },
      { start: 1, end: 2.05, text: "You & I\n\nmeet" },
    ];
    expect(serialize(cues, "txt")).toBe("You & I\n\nmeet");
    expect(JSON.parse(serialize(cues, "json"))).toEqual([cues[1]]);
    expect(serialize(cues, "srt")).toBe(
      "1\n00:00:01,000 --> 00:00:02,050\nYou &amp; I meet\n",
    );
    expect(serialize(cues, "vtt")).toBe(
      "WEBVTT\n\n00:00:01.000 --> 00:00:02.050\nYou &amp; I meet\n",
    );
  });
});
