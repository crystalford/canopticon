// A clip's own page in Admin plays both shapes (2026-12-26): the tall version
// had sat in a closed row, so a clip that had one looked as if it had none.

import { describe, expect, it } from "vitest";
import { CLIPS } from "../scripts/fixture-clips.mts";
import { renderClipAdmin } from "../src/site/pages/clips-admin";

const page = (o: Record<string, unknown>) =>
  renderClipAdmin(
    { ...CLIPS[0], clip_key: "clips/x.mp4", vertical_key: "clips/x-v.mp4", ...o } as never,
    { flash: {}, x: null, autopilot: false } as never,
  );

describe("a clip's page", () => {
  it("has Wide and Tall in its player when both were made", () => {
    const html = page({ clip_start: 0, clip_end: 90 });
    expect(html).toContain('<label for="shape-t">Tall</label>');
    expect(html).toContain("-v.mp4");
    expect(html).not.toContain("The tall version");
    expect(html).not.toContain("past three minutes");
    expect(html).toContain('href="/admin/clips" class="adm-l on"');
  });
  it("says when it runs just past what Shorts take", () => {
    const html = page({ clip_start: 791.62, clip_end: 972.44 });
    expect(html).toContain("It runs 0.8 seconds past three minutes");
  });
  it("offers to make the tall one when there is none", () => {
    const html = page({ vertical_key: null, clip_start: 0, clip_end: 90 });
    expect(html).not.toContain("shape-t");
    expect(html).toContain('action="/op/admin/clips/vertical"');
  });
});
