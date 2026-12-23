// The Clips page while the author posts by hand (2026-12-22): with autopilot
// off, the cuts are what the page is for, so they come first, under one line
// saying where things stand. With autopilot on, its schedule leads as before.

import { describe, expect, it } from "vitest";
import { renderClipsAdmin } from "../src/site/pages/clips-admin";

const cut = {
  id: "aaaaaaaaaaaaaaaa",
  kind: "clip",
  status: "cut",
  score: 9,
  post_score: 8,
  post_timing: 0,
  clip_key: "clips/a.mp4",
  vertical_key: "clips/a-v.mp4",
  clip_start: 0,
  clip_end: 60,
  public: 1,
  day: "2026-12-22",
  source: "cpac",
  source_id: "cpac:1",
  source_title: "A news conference",
  headline: "The minister on the plant",
  cut_at: "2026-12-22 21:00:00",
  related: "[]",
  reasons: "",
};
const m = {
  chosen: [cut],
  planned: [],
  queue: [],
  candidates: [],
  sources: [],
  spentToday: [],
  spentMonth: 0,
  week: [],
} as never;
const args = (autopilot: boolean) =>
  ({ m, claude: true, apify: null, x: null, flash: {}, autopilot }) as never;
const at = (html: string, s: string) => html.indexOf(s);

describe("the Clips page with autopilot off", () => {
  const html = renderClipsAdmin(args(false));

  it("says he is posting by hand, in one line above the cuts", () => {
    expect(html).toContain("<b>You are posting by hand.</b>");
    expect(at(html, 'class="adm-card cq-hand"')).toBeLessThan(
      at(html, "The minister on the plant"),
    );
    expect(html).toContain('href="/admin/clips/library#find"');
  });

  it("lists the cuts before the autopilot card and the automatic edits", () => {
    expect(at(html, "The minister on the plant")).toBeLessThan(at(html, "Autopilot is paused"));
    expect(at(html, "Autopilot is paused")).toBeLessThan(at(html, "Behind the scenes"));
  });

  it("does not tell him a cut is waiting for autopilot", () => {
    expect(html).not.toContain("Waiting for autopilot");
    expect(html).toContain("Not posted yet.");
  });
});

describe("the Clips page with autopilot on", () => {
  const html = renderClipsAdmin(args(true));

  it("leads with autopilot's card, as before", () => {
    expect(html).not.toContain("You are posting by hand");
    expect(at(html, "Autopilot is on")).toBeLessThan(at(html, "The minister on the plant"));
  });
});
