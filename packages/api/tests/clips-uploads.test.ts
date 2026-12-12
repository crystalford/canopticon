import { describe, expect, it } from "vitest";
import type { ClipRow } from "../src/clips/data";
import { postButtons } from "../src/site/pages/clips-admin";
import {
  formOf,
  renderUploads,
  uploadDescription,
  uploadTitle,
} from "../src/site/pages/clips-uploads";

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
  it("sorts a cut into short, medium or long form", () => {
    expect(formOf(180)).toBe("short");
    expect(formOf(181)).toBe("medium");
    expect(formOf(601)).toBe("long");
  });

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

  it("lists by length, best first, with uploaded ones folded", () => {
    const html = renderUploads({
      rows: [
        clip({ id: "bbbbbbbbbbbbbbbb", clip_end: 900, headline: "A long thread" }),
        clip({ id: "cccccccccccccccc", headline: "A short one" }),
        clip({ id: "dddddddddddddddd", headline: "Done already", youtube_manual_at: "2026-12-10" }),
      ],
      flash: {},
    });
    expect(html.indexOf("A long thread")).toBeLessThan(html.indexOf("A short one"));
    expect(html).toContain("Uploaded to YouTube by hand (1)");
    expect(html).toContain("Mark as uploaded to YouTube");
    expect(html).toContain('download="cccccccccccccccc-wide.mp4"');
  });
});

describe("posting from the Clips list", () => {
  const args = {
    m: {} as never,
    claude: true,
    apify: null,
    x: "@canoptics",
    buffer: true,
    // What Buffer has connected (2026-12-12: only networks Buffer has are offered).
    outlets: ["tiktok", "youtube", "threads"].map((id) => ({
      id,
      name: id,
      via: "Buffer" as const,
      auto: true,
      today: 0,
      limit: null,
      rule: "",
    })),
    flash: {},
  };

  it("offers X and each Buffer network not sent yet, and comes back to the list", () => {
    const html = postButtons(
      clip({
        vertical_key: "clips/a-v.mp4",
        buffer_sent: JSON.stringify([{ service: "tiktok", at: "2026-12-10T12:00:00Z" }]),
      }),
      args,
      false,
    );
    expect(html).toContain('formaction="/op/admin/clips/post"');
    expect(html).toContain('formaction="/op/admin/clips/queue"');
    expect(html).toContain("shorts-now?to=youtube");
    expect(html).toContain("shorts-now?to=threads");
    expect(html).not.toContain("shorts-now?to=tiktok");
    expect(html).toContain('name="from" value="list"');
  });

  it("offers only TikTok past three minutes, and Make the vertical when there is none", () => {
    const long = postButtons(
      clip({ vertical_key: "clips/a-v.mp4", clip_end: 200 }),
      { ...args, x: null },
      false,
    );
    expect(long).toContain("shorts-now?to=tiktok");
    expect(long).not.toContain("to=youtube");
    expect(long).not.toContain("/op/admin/clips/post");
    expect(postButtons(clip({}), args, false)).toContain("Make the vertical");
    expect(postButtons(clip({ status: "planned" }), args, false)).toBe("");
    expect(postButtons(clip({}), args, true)).toBe("");
  });
});
