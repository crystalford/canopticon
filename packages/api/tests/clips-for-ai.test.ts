// Clips for AI tools and feed readers, and playlists by story (2026-12-17;
// site/clip-text.ts, site/mcp.ts, clips/yt-playlists.ts).

import { describe, expect, it } from "vitest";
import type { ClipRow } from "../src/clips/data";
import { YT_SCOPES } from "../src/clips/youtube";
import { MANAGE_SCOPE, hasManage, playlistTitle, uploadsByStory } from "../src/clips/yt-playlists";
import {
  clipMarkdown,
  clipsJsonFeed,
  clipsRss,
  matchClips,
  saidMarkdown,
  videosMarkdown,
} from "../src/site/clip-text";
import { MCP_TOOLS, twinPath } from "../src/site/mcp";
import { youtubeRow } from "../src/site/pages/settings";

const clip = (o: Partial<ClipRow> = {}): ClipRow =>
  ({
    id: "0123456789abcdef",
    day: "2026-12-17",
    headline: "Poilievre on Carney's Telesat fine",
    dek: "The Opposition leader asks about the ethics ruling.",
    quote: null,
    source: "parlvu",
    source_title: "Question Period for HoC Sitting No. 182",
    reasons: "",
    clip_key: "clips/0123456789abcdef.mp4",
    public: 1,
    clip_start: 100,
    clip_end: 162,
    start_s: 100,
    end_s: 162,
    related: JSON.stringify([{ route: "/articles/a", title: "A piece" }]),
    story: "Telesat fine",
    turns: JSON.stringify([
      { speaker: "Pierre Poilievre (Battle River—Crowfoot)", party: "CPC", text: "Why hide it?" },
    ]),
    page_url: "https://parlvu.parl.gc.ca/x",
    background: "The commissioner fined him $100.",
    next: null,
    ...o,
  }) as unknown as ClipRow;

describe("clips as text for AI tools", () => {
  it("gives a clip's exchange, source and citation as Markdown", () => {
    const md = clipMarkdown(clip());
    expect(md).toContain("# Poilievre on Carney's Telesat fine");
    expect(md).toContain("**Pierre Poilievre (Battle River—Crowfoot, CPC):** Why hide it?");
    expect(md).toContain("video: https://canopticon.com/clips/0123456789abcdef.mp4");
    expect(md).toContain("- [A piece](https://canopticon.com/articles/a)");
    expect(md).toContain("Speaker's permission");
    expect(md).toContain("Cite as:");
  });

  it("finds clips by every word, in headline, words or speakers", () => {
    const rows = [
      clip(),
      clip({ id: "fedcba9876543210", headline: "Joly on Stellantis", turns: "[]", story: null }),
    ];
    expect(matchClips(rows, "Poilievre hide").map((r) => r.id)).toEqual(["0123456789abcdef"]);
    expect(matchClips(rows, "")).toHaveLength(2);
    expect(videosMarkdown([clip()], "Telesat")).toContain('matching "Telesat"');
  });

  it("writes search what was said as Markdown with its links", () => {
    const md = saidMarkdown({
      q: "Telesat",
      who: "",
      hansard: [],
      lines: [
        {
          text: "We disclosed two things.",
          speaker: "Mark Carney",
          source: "parlvu",
          title: "Question Period",
          day: "2026-11-03",
          t: 1,
          clip: { id: "0123456789abcdef", headline: "H" },
          href: null,
        },
      ],
    });
    expect(md).toContain("Mark Carney, House of Commons");
    expect(md).toContain("Clip: https://canopticon.com/clips/0123456789abcdef");
    expect(md).toContain("## In Hansard");
  });

  it("lets read_page read a clip and offers the two new tools", () => {
    expect(twinPath("https://canopticon.com/clips/0123456789abcdef")).toBe(
      "/clips/0123456789abcdef.md",
    );
    const names = MCP_TOOLS.map((t) => t.name);
    expect(names).toContain("search_videos");
    expect(names).toContain("what_was_said");
  });

  it("feeds each clip with its video attached", () => {
    const rss = clipsRss([clip()]);
    expect(rss).toContain('<enclosure url="https://canopticon.com/clips/0123456789abcdef.mp4"');
    expect(rss).toContain('xmlns:media="http://search.yahoo.com/mrss/"');
    const j = clipsJsonFeed([clip()]) as { items: Array<{ attachments: unknown[] }> };
    expect(j.items[0]?.attachments).toHaveLength(1);
  });
});

describe("playlists by story", () => {
  it("asks YouTube for the permission to manage playlists", () => {
    expect(hasManage(YT_SCOPES)).toBe(true);
    expect(hasManage("https://www.googleapis.com/auth/youtube.upload")).toBe(false);
    expect(MANAGE_SCOPE).toBe("https://www.googleapis.com/auth/youtube");
  });

  it("groups a channel's uploads by story and knows which are filed", () => {
    const sent = (id: string, pl?: string) =>
      JSON.stringify([{ service: "youtube", id, ...(pl ? { pl } : {}) }, { service: "tiktok" }]);
    const g = uploadsByStory(
      [
        { id: "a", story: "Telesat fine", buffer_sent: sent("v1", "P"), day: "2026-12-16" },
        { id: "b", story: "telesat  fine", buffer_sent: sent("v2"), day: "2026-12-17" },
        { id: "c", story: null, buffer_sent: sent("v3"), day: "2026-12-17" },
        {
          id: "d",
          story: "Other",
          buffer_sent: JSON.stringify([{ service: "youtube2", id: "v4" }]),
          day: "2026-12-17",
        },
      ],
      1,
    );
    const list = g.get("telesat fine") ?? [];
    expect(list.map((x) => [x.clip, x.pl])).toEqual([
      ["a", "P"],
      ["b", null],
    ]);
    expect(g.has("other")).toBe(false);
    const twice = uploadsByStory(
      [
        {
          id: "e",
          story: "X",
          buffer_sent: `[${sent("v9").slice(1, -1)},{"service":"youtube","id":"v9"}]`,
          day: "2026-12-17",
        },
      ],
      1,
    );
    expect(twice.get("x")).toHaveLength(1);
    expect(playlistTitle("telesat fine")).toBe("Telesat fine");
  });

  it("offers Reconnect on Settings until a channel's key can make them", () => {
    expect(youtubeRow("Canopticon", null, true, true, false, true)).toContain("Playlists by story");
    expect(youtubeRow("Canopticon", null, true, true, false, true)).toContain("Reconnect YouTube");
    expect(youtubeRow("Canopticon", null, true, true, true, true)).not.toContain(
      "Reconnect YouTube",
    );
  });
});
