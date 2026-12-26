// The small things a walk through every Admin page on a phone found
// (2026-12-25, docs/areas/admin.md).
import { describe, expect, it } from "vitest";
import { renderClipAdmin } from "../src/site/pages/clips-admin";
import { renderProductions } from "../src/site/pages/productions";
import { routesTable } from "../src/site/pages/settings-social";

describe("the walk through Admin", () => {
  it("does not leave an empty Videos page with nowhere to go", () => {
    expect(renderProductions([], {})).toContain('href="/admin/clips/essays" class="btn"');
  });
  it("labels each cell of the networks table, so a phone can stack it", () => {
    const t = routesTable();
    expect(t.match(/data-l="Connected here"/g)?.length).toBe(t.match(/<th scope="row">/g)?.length);
  });

  // From the rough mocks (2026-12-25): the video and sending it out come
  // first, and everything else the page had is still in it.
  it("leads a clip's page with the video, its files and sending it out", () => {
    const html = renderClipAdmin(
      {
        id: "ab12ab12ab12ab12",
        day: "2026-12-22",
        kind: "clip",
        status: "cut",
        score: 8,
        headline: "The minister on the plant",
        source: "parlvu",
        source_title: "Question Period",
        start_s: 10,
        end_s: 90,
        text: "Words",
        public: 1,
        clip_key: "clips/a.mp4",
        vertical_key: "clips/a-v.mp4",
      } as never,
      { claude: true, apify: null, x: null, flash: {} },
    );
    const at = (t: string) => html.indexOf(t);
    expect(at("<video")).toBeLessThan(at('href="#send"'));
    expect(at('href="#send"')).toBeLessThan(at("Make something from it"));
    expect(html).toContain('download="canopticon-clip-ab12ab12ab12ab12-vertical.mp4"');
    expect(html).toContain('download="canopticon-clip-ab12ab12ab12ab12-horizontal.mp4"');
    for (const to of [
      "clips/save",
      "clips/commentary/new",
      "clips/package/new",
      "clips/thennow",
      "clips/page",
      "clips/hide",
      "clips/dismiss",
      "start",
    ])
      expect(html, to).toContain(`="/op/admin/${to}"`);
  });
});
