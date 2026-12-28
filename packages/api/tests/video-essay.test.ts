import { describe, expect, it } from "vitest";
import { graphsOfPiece } from "../src/clips/essay";
import { piecesFor, readAloud, renderEssays } from "../src/site/pages/clips-essays";
import { clipsTabs } from "../src/site/pages/clips-tabs";

describe("the video essay", () => {
  it("draws a piece's chart as a graph, its bars as written, the largest lit", () => {
    const [g] = graphsOfPiece("bank-of-canada-mandate-and-the-december-decision");
    expect(g?.items.map((i) => i.text)).toEqual(["3.1%", "2.5%", "2.0%", "2.0%", "1.8%"]);
    expect(g?.items.filter((i) => i.hot).map((i) => i.label)).toEqual(["Total CPI"]);
    expect(g?.source).toContain("canopticon.com/articles/bank-of-canada");
    expect(graphsOfPiece("no-such-piece")).toEqual([]);
  });

  it("lists pieces newest first with what each would draw on", () => {
    const pieces = piecesFor(
      [
        { slug: "old", title: "Old", date: "2026-11-01", body: "One two three.\n\n## A\nx" },
        {
          slug: "new",
          title: "New piece",
          headline: "New",
          date: "2026-12-10",
          news: true,
          chart: ["A|1"],
          body: "Word ".repeat(260),
        },
        { slug: "gone", title: "Gone", date: "2026-12-11", body: "x", withdrawn: true },
      ],
      new Map([["/articles/new", 3]]),
    );
    expect(pieces.map((p) => p.slug)).toEqual(["new", "old"]);
    expect(pieces[0]).toMatchObject({ title: "New", clips: 3, chart: true, news: true });
    expect(readAloud(260)).toBe("about 2 minutes");
    const html = renderEssays({
      pieces,
      flash: {},
    });
    expect(html).toContain('action="/op/admin/clips/essay/new"');
    expect(html).toContain("Make it a video");
    expect(html).toContain("3 clips, a chart");
    expect(clipsTabs("essays")).toContain('href="/admin/clips/essays" class="ctab on"');
  });
});
