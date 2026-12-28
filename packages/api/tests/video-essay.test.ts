import { describe, expect, it } from "vitest";
import { graphsOfPiece, pieceOfEssay } from "../src/clips/essay";
import { type GraphOffer, packageParts, parseShots, shotsPrompt } from "../src/clips/package";
import { piecesFor, readAloud, renderEssays } from "../src/site/pages/clips-essays";
import { clipsTabs } from "../src/site/pages/clips-tabs";
import { renderPackage } from "../src/site/pages/package";

const spoken = [
  { n: 1, t0: 0, t1: 3, text: "On 9 December the Bank raised its rate." },
  { n: 2, t0: 3.4, t1: 7, text: "Inflation was about three per cent." },
  { n: 3, t0: 7.4, t1: 10, text: "Core measures were nearer two." },
  { n: 4, t0: 10.4, t1: 13, text: "That is where it stands." },
];
const graphs: GraphOffer[] = [
  {
    n: 1,
    kind: "bars",
    title: "Inflation in October 2026",
    items: [
      { label: "Total CPI", value: 3.1, text: "3.1%", hot: true },
      { label: "CPI-trim", value: 1.8, text: "1.8%" },
    ],
    source: "Source: canopticon.com/articles/x",
  },
];

describe("the video essay", () => {
  it("knows its piece by the row's clip id", () => {
    expect(pieceOfEssay("piece:bank-of-canada-mandate-and-the-december-decision")).toBe(
      "bank-of-canada-mandate-and-the-december-decision",
    );
    expect(pieceOfEssay("0123456789abcdef")).toBeNull();
  });

  it("draws a piece's chart as a graph, its bars as written, the largest lit", () => {
    const [g] = graphsOfPiece("bank-of-canada-mandate-and-the-december-decision");
    expect(g?.items.map((i) => i.text)).toEqual(["3.1%", "2.5%", "2.0%", "2.0%", "1.8%"]);
    expect(g?.items.filter((i) => i.hot).map((i) => i.label)).toEqual(["Total CPI"]);
    expect(g?.source).toContain("canopticon.com/articles/bank-of-canada");
    expect(graphsOfPiece("no-such-piece")).toEqual([]);
  });

  it("offers the chart to the planner and shows it once, under the sentences that give its figures", () => {
    expect(shotsPrompt(spoken, [], [], graphs)).toContain(
      "CHARTS FOR GRAPHS:\n1. Inflation in October 2026: Total CPI 3.1%; CPI-trim 1.8%",
    );
    const plan = parseShots(
      {
        shots: [
          { first: 1, last: 1, show: "me" },
          { first: 2, last: 2, show: "graph", graph: 1 },
          { first: 3, last: 3, show: "graph", graph: 1 },
          { first: 4, last: 4, show: "me" },
        ],
      },
      spoken,
      [],
      [],
      graphs,
    );
    expect(plan.shots.map((s) => s.show)).toEqual(["me", "graph", "me", "me"]);
    const parts = packageParts(spoken, plan, [], [], "https://x/rec.mp4", () => "", [], 13, graphs);
    const g = parts.find((p) => p.graph);
    expect(g?.kind).toBe("me");
    expect(g?.graph?.title).toBe("Inflation in October 2026");
    expect(g?.graph).not.toHaveProperty("n");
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
      started: [
        {
          id: "aaaaaaaaaaaaaaaa",
          slug: "new",
          title: "New",
          status: "draft",
          out_id: null,
          when: "2026-12-10 12:00",
        },
      ],
      flash: {},
    });
    expect(html).toContain('action="/op/admin/clips/essay/new"');
    expect(html).toContain("Make another");
    expect(html).toContain("Script ready, not recorded");
    expect(html).toContain("3 clips, a chart");
    expect(clipsTabs("essays")).toContain('href="/admin/clips/essays" class="ctab on"');
  });

  it("records on the package's page, with the piece in place of the clip", () => {
    const html = renderPackage(
      { kind: "piece", slug: "new", title: "New", clips: 2, chart: true, cards: 4 },
      {
        id: "bbbbbbbbbbbbbbbb",
        clip_id: "piece:new",
        kind: "essay",
        status: "draft",
        token: "t".repeat(48),
        script: "One.\n\nTwo.",
        plan: JSON.stringify({ title: "New" }),
      } as never,
      {},
    );
    expect(html).toContain('href="/admin/clips/essays">Video essays</a>');
    expect(html).toContain("Finish and make the video essay");
    expect(html).toContain("footage from 2 clips of the story, the piece's chart, drawn large");
  });
});
