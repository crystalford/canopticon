// A clip's own page in Admin plays both shapes, and every button that sends
// one says which (2026-12-26, the author: "it needs to really say share the
// vertical, because I don't know what it's doing").

import { describe, expect, it } from "vitest";
import { CLIPS } from "../scripts/fixture-clips.mts";
import { chipStrip, postChips, renderClipAdmin } from "../src/site/pages/clips-admin";

const clip = (o: Record<string, unknown> = {}) =>
  ({
    ...CLIPS[0],
    id: "abcdefabcdefabcd",
    public: 1,
    x_id: null,
    x_queue_at: null,
    buffer_sent: null,
    clip_key: "clips/x.mp4",
    vertical_key: "clips/x-v.mp4",
    clip_start: 0,
    clip_end: 90,
    ...o,
  }) as never;
const args = {
  flash: {},
  x: "canoptics",
  autopilot: false,
  youtube: "canopticon",
  youtube2: "Second",
  networks: { bluesky: "me", linkedin: "me" },
  outlets: [
    { id: "tiktok", name: "TikTok", via: "Buffer", auto: true, today: 0, limit: 9, rule: "" },
  ],
} as never;
const lines = (html: string) => {
  const at = html.indexOf("Horizontal</span>");
  return { vertical: html.slice(0, at), horizontal: html.slice(at) };
};
const long = { clip_start: 791.62, clip_end: 972.44 };

describe("a clip's page", () => {
  it("has both shapes in its player, and a share button for each", () => {
    const html = renderClipAdmin(clip(), args);
    expect(html).toContain('<label for="shape-t">Vertical</label>');
    expect(html).toContain("Share the vertical");
    expect(html).toContain("Share the horizontal");
    expect(html).toContain('href="/admin/clips" class="adm-l on"');
    // What the one button for everything sends, in words.
    expect(html).toMatch(
      /Post everywhere now<\/button><span class="adm-k">Sends the vertical to TikTok, YouTube Short, Bluesky and the horizontal to LinkedIn\./,
    );
  });
  it("offers to make the vertical when there is none", () => {
    const html = renderClipAdmin(clip({ vertical_key: null }), args);
    expect(html).not.toContain("shape-t");
    expect(html).not.toContain("Share the vertical");
    expect(html).toContain('action="/op/admin/clips/vertical"');
  });
  it("can be shared by hand before it is on the site", () => {
    const html = renderClipAdmin(clip({ public: 0 }), args);
    expect(html).toContain("Put it on the site to post it from here");
    expect(html).toContain('href="/clips/abcdefabcdefabcd-v.mp4"');
    expect(html).not.toContain("youtube/send?form");
  });
});

describe("the posting buttons", () => {
  it("stand under the version they send", () => {
    const { vertical, horizontal } = lines(chipStrip(clip(), args));
    for (const t of ["Share or save", "TikTok", "YouTube Short", "YouTube 2nd Short", "Bluesky"])
      expect(vertical).toContain(t);
    expect(vertical).toContain("youtube/send?form=short");
    for (const t of [
      "Share or save",
      "/op/admin/clips/post",
      "youtube/send?form=video",
      "LinkedIn",
    ])
      expect(horizontal).toContain(t);
    expect(horizontal).not.toContain("form=short");
  });
  it("still send the vertical to YouTube past three minutes, and say it is no Short", () => {
    const { vertical } = lines(chipStrip(clip(long), args));
    expect(vertical).toContain("youtube/send?form=short");
    expect(vertical).not.toContain("YouTube Short<");
    expect(vertical).toContain("Runs 2.4 seconds past three minutes");
    expect(vertical).toContain("Make it fit a Short");
  });
  it("offer the Kino channel both versions, and no other YouTube", () => {
    const { chips } = postChips(clip({ source: "kino" }), {
      ...(args as object),
      youtube3: "Kino",
    } as never);
    const tubes = chips.filter((c) => c.id.startsWith("youtube"));
    expect(tubes.map((c) => [c.id, c.shape, c.action, c.value])).toEqual([
      ["youtube3", "vertical", "/op/admin/clips/youtube/send?form=short", "3"],
      ["youtube3", "horizontal", "/op/admin/clips/youtube/send?form=video", "3"],
    ]);
  });
  it("show a sent one under the version that went", () => {
    const sent = (x: object) =>
      postChips(
        clip({ buffer_sent: JSON.stringify([{ service: "youtube", id: "v", ...x }]) }),
        args,
      )
        .chips.filter((c) => c.id === "youtube")
        .map((c) => [c.shape, c.state]);
    expect(sent({ short: true })).toEqual([["vertical", "sent"]]);
    expect(sent({ short: false, vertical: true })).toEqual([["vertical", "sent"]]);
    expect(sent({ short: false })).toEqual([["horizontal", "sent"]]);
  });
});
