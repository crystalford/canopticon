import { describe, expect, it } from "vitest";
import type { ClipRow } from "../src/clips/data";
import { uploadDescription, uploadFold, uploadTitle } from "../src/site/pages/clips-uploads";

const clip = (o: Partial<ClipRow>): ClipRow =>
  ({
    id: "aaaaaaaaaaaaaaaa",
    source_id: "parlvu:46340",
    day: "2026-12-09",
    status: "cut",
    public: 1,
    clip_key: "clips/a.mp4",
    clip_start: 0,
    clip_end: 60,
    source: "parlvu",
    source_title: "Question Period for HoC Sitting No. 182",
    page_url: "https://parlvu.parl.gc.ca/Harmony/en/PowerBrowser/PowerBrowserV2/20261209/-1/46340",
    headline: "Poilievre and Carney on the rate hike",
    dek: "The two leaders on the Bank of Canada's rise.",
    post_score: 8,
    post_timing: 1,
    ...o,
  }) as ClipRow;

describe("to upload by hand", () => {
  it("writes a title and a description with the terms and the clip's page", () => {
    const r = clip({});
    expect(uploadTitle(clip({ headline: "x".repeat(140) })).length).toBe(100);
    const d = uploadDescription(r);
    expect(d).toContain("Speaker's permission");
    expect(d).toContain("https://canopticon.com/clips/aaaaaaaaaaaaaaaa");
    expect(
      uploadDescription(clip({ source: "cpac", page_url: "https://www.cpac.ca/x" })),
    ).toContain("Video: CPAC");
  });

  it("is on the clip's own page, with what to copy and a mark once it is up", () => {
    const html = uploadFold(clip({}));
    expect(html).toContain("Copy the title");
    expect(html).toContain("Copy the description");
    expect(html).toContain("Do not turn on ads for it");
    expect(html).toContain("Mark as uploaded to YouTube");
    expect(uploadFold(clip({ source: "cpac" }))).not.toContain("Do not turn on ads");
    expect(uploadFold(clip({ youtube_manual_at: "2026-12-10 10:00:00" }))).toContain('name="undo"');
    expect(uploadFold(clip({ public: 0 }))).toBe("");
  });
});
