import { describe, expect, it } from "vitest";
import { type CaughtRow, caughtOnLines, openingOf } from "../src/clips/caught-on";

const now = Date.parse("2026-12-16T12:00:00Z");
const old = "2026-12-14T12:00:00Z";
const row = (id: string, tiktok: number | null, yt: number | null): CaughtRow => ({
  id,
  headline: `Clip ${id}`,
  story: null,
  speaker: null,
  src: "cpac",
  title: "Press conference",
  kind: "clip",
  post_score: 7,
  secs: 65,
  net_stats: tiktok === null ? null : JSON.stringify({ tiktok: { views: tiktok } }),
  buffer_sent: JSON.stringify([
    ...(tiktok === null ? [] : [{ service: "tiktok", at: old }]),
    ...(yt === null ? [] : [{ service: "youtube2", at: old }]),
  ]),
  yt_views: yt,
  turns: JSON.stringify([
    {
      speaker: "Rt. Hon. Mark Carney",
      name: "Mark Carney",
      party: null,
      text: `Opening words of ${id}.`,
    },
  ]),
});

describe("what caught on", () => {
  it("measures each platform against its own typical clip and leaves out uploads nobody was shown", () => {
    const rows = [
      row("big", 8000, null),
      row("yt", null, 4000),
      ...["a", "b", "c", "d", "e", "f", "g"].map((id, i) => row(id, 300 + i * 20, 200 + i * 10)),
      row("zero", 0, 3),
    ];
    const lines = caughtOnLines(rows, now);
    expect(lines[0]).toMatch(/of 9 clips with a fair start/);
    expect(lines[1]).toContain("Clip big");
    expect(lines[1]).toMatch(/TikTok clip \(8,000 views\)/);
    expect(lines[2]).toContain("Clip yt");
    expect(lines.join("\n")).not.toContain("Clip zero");
    expect(lines.join("\n")).toContain('Opens: Mark Carney: "Opening words of big."');
  });
  it("says nothing with too little to learn from", () => {
    expect(caughtOnLines([row("a", 500, null)], now)).toEqual([]);
  });
  it("cuts a long opening", () => {
    const long = JSON.stringify([
      { speaker: null, party: null, text: Array(40).fill("word").join(" ") },
    ]);
    expect(openingOf(long)).toMatch(/ …"$/);
  });
});
