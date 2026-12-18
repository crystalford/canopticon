import { describe, expect, it } from "vitest";
import {
  type GoogleCluster,
  type NewsArticle,
  frontClusters,
  onStory,
  parseGoogle,
  parseHeadlines,
  rankBig,
  splitOutlet,
  storyFor,
  wordsOf,
} from "../src/clips/bigtoday";
import { type DeskClip, deskFrom } from "../src/clips/desk";
import { ideaMaterial } from "../src/clips/essay-ideas";
import { withBig } from "../src/clips/timing";

const esc = (s: string) => s.replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const gItem = (lead: string, list: Array<[string, string]>) =>
  `<item><title>${lead}</title><link>https://news.google.com/rss/articles/x</link><description>${esc(
    `<ol>${list.map(([t, o]) => `<li><a href="https://news.google.com/a" target="_blank">${t}</a>&nbsp;&nbsp;<font color="#6f6f6f">${o}</font></li>`).join("")}</ol>`,
  )}</description></item>`;

const cluster = (pos: number, list: Array<[string, string]>): GoogleCluster => ({
  lead: { title: list[0]?.[0] ?? "", outlet: list[0]?.[1] ?? "" },
  link: null,
  articles: list.map(([title, outlet]) => ({ title, outlet })),
  position: pos,
});

const politics: NewsArticle[] = [
  { title: "Carney says Canada has concluded free trade negotiations with India", outlet: "CBC" },
  {
    title: "Modi visit: thousands rally in Toronto as India trade deal is signed",
    outlet: "Global News",
  },
  { title: "What Modi's Canada trip means for Punjab's politics", outlet: "The Globe and Mail" },
  { title: "Canada and India will cut most tariffs, Carney says", outlet: "CTV News" },
  { title: "Carney heads to G20 summit in Miami with U.S. trade talks first", outlet: "CBC" },
  { title: "G20 summit: Carney to meet Trump on the sidelines", outlet: "The Globe and Mail" },
  { title: "New foreign spy service bill tabled in the Commons", outlet: "CBC" },
];

describe("big today", () => {
  it("splits a Google headline from its outlet", () => {
    expect(splitOutlet("Canada, India clinch trade deal - Reuters")).toEqual({
      title: "Canada, India clinch trade deal",
      outlet: "Reuters",
    });
  });

  it("reads a Google News story with its articles and outlets", () => {
    const xml = `<rss><channel>${gItem("Canada, India clinch trade deal - Reuters", [
      ["Canada, India clinch trade deal", "Reuters"],
      ["PM Carney announces conclusion of Canada-India trade negotiations", "CTV News"],
    ])}</channel></rss>`;
    const [c] = parseGoogle(xml);
    expect(c?.lead).toEqual({ title: "Canada, India clinch trade deal", outlet: "Reuters" });
    expect(c?.articles.map((a) => a.outlet)).toEqual(["Reuters", "CTV News"]);
    expect(c?.position).toBe(1);
  });

  it("reads a plain feed's headlines under its outlet, or Google's source", () => {
    const plain = "<item><title><![CDATA[Ottawa tables the spy service bill]]></title></item>";
    expect(parseHeadlines(plain, "CBC")).toEqual([
      { title: "Ottawa tables the spy service bill", outlet: "CBC" },
    ]);
    const g =
      '<item><title>Ottawa tables the spy service bill - CP24</title><source url="x">CP24</source></item>';
    expect(parseHeadlines(g, null)[0]?.outlet).toBe("CP24");
  });

  it("takes headline words without common ones, and splits Canada-India", () => {
    const w = wordsOf("Canada-India trade talks: the deal and Bill C-39");
    expect(w).toContain("india");
    expect(w).toContain("c-39");
    expect(w).not.toContain("canada");
    expect(w).not.toContain("the");
    expect(w).not.toContain("and");
  });

  it("joins one story's angles, ranks it first, and leaves out what no politics feed carries", () => {
    const top = [
      cluster(1, [
        ["Canada, India clinch trade deal with tariff cuts", "Reuters"],
        ["PM Carney announces conclusion of Canada-India trade negotiations", "CTV News"],
        ["India and Canada sign trade deal as Modi visits", "Toronto Star"],
      ]),
      cluster(2, [
        ["Whitecaps punch ticket to MLS Cup final", "Sportsnet"],
        ["Whitecaps beat Galaxy to reach MLS Cup final", "TSN"],
      ]),
      cluster(3, [
        ["Carney heads to Trump's G20 meeting in Miami", "CBC"],
        ["G20 summit opens in Miami", "Reuters"],
      ]),
    ];
    const big = rankBig(top, [], politics);
    expect(big[0]?.title).toBe("Canada, India clinch trade deal with tariff cuts");
    expect(big[0]?.top).toBe(1);
    expect(big[0]?.outlets.length).toBeGreaterThanOrEqual(5);
    expect(big[0]?.keys).toContain("india");
    expect(big.some((b) => /Whitecaps/.test(b.title))).toBe(false);
    expect(big.filter((b) => b.keys.includes("india"))).toHaveLength(1);
    expect(big.some((b) => b.keys.includes("g20"))).toBe(true);
  });

  it("matches a clip to its story by a key, never by a leader's name alone", () => {
    const big = rankBig(
      [
        cluster(1, [
          ["Canada, India clinch trade deal", "Reuters"],
          ["India and Canada sign trade deal as Modi visits", "CTV News"],
        ]),
        cluster(2, [
          ["Carney heads to Trump's G20 meeting", "CBC"],
          ["G20 summit opens", "Reuters"],
        ]),
      ],
      [],
      politics,
    );
    expect(storyFor("Canada-India relations Carney announces the end of talks", big)?.title).toBe(
      "Canada, India clinch trade deal",
    );
    expect(storyFor("Carney on housing starts", big)).toBeNull();
    expect(onStory("Bail and repeat offenders", big[0] as (typeof big)[number])).toBe(false);
  });

  it("gives a cut on a big story at least one timing point, with the story named", () => {
    const s = { title: "Canada, India clinch trade deal", outlets: ["a", "b", "c"] };
    expect(withBig(null, s)).toEqual({
      points: 1,
      why: "It is on one of today's biggest stories (3 outlets): Canada, India clinch trade deal.",
    });
    expect(withBig({ points: 0, why: "Quoted everywhere." }, s).points).toBe(1);
    expect(withBig({ points: 2, why: "Nobody quoted." }, s).points).toBe(2);
  });

  it("puts a big story's clips on the desk below the usual bar, first", () => {
    const clip = (
      id: string,
      story: string,
      score: number,
      source: string,
      title: string,
    ): DeskClip => ({
      id,
      day: "2026-12-12",
      headline: `${story} clip`,
      dek: null,
      background: null,
      speaker: null,
      party: null,
      text: "",
      turns: null,
      related: null,
      post_score: score,
      story,
      kind: "clip",
      source,
      source_title: title,
      reasons: "",
      source_url: null,
    });
    const big = [
      {
        title: "Canada, India clinch trade deal",
        outlets: ["a", "b"],
        keys: ["india"],
        terms: ["india"],
      },
    ];
    const rows = deskFrom(
      [
        clip("a1", "Canada-India relations", 6, "cpac", "PM Carney and Modi"),
        clip("b1", "Home invasions", 7, "cpac", "Press conference"),
        clip("c1", "Bail and repeat offenders", 7, "parlvu", "Question Period"),
      ],
      new Map(),
      big,
      () => [],
      () => null,
    );
    expect(rows.map((r) => r.story)).toEqual([
      "Canada-India relations",
      "Bail and repeat offenders",
    ]);
    expect(rows[0]?.big).toEqual({ title: "Canada, India clinch trade deal", outlets: 2 });
    expect(rows[1]?.big).toBeNull();
  });

  it("tells the essay ideas what leads the news", () => {
    const { text } = ideaMaterial(
      [],
      [],
      [{ title: "Canada, India clinch trade deal", outlets: ["a", "b"] }],
    );
    expect(text).toContain("BIGGEST IN THE NEWS TODAY");
    expect(text).toContain("- Canada, India clinch trade deal (2 outlets)");
    expect(ideaMaterial([], []).text).not.toContain("BIGGEST IN THE NEWS");
  });
});

describe("riding the wave (2026-12-13)", () => {
  it("gives the biggest story two timing points, the others one", async () => {
    const { withBig } = await import("../src/clips/timing");
    const s = { title: "Canada, India clinch trade deal", outlets: ["a", "b", "c"] };
    expect(withBig(null, s, true).points).toBe(2);
    expect(withBig(null, s).points).toBe(1);
    expect(withBig({ points: 2, why: "Hot." }, s).points).toBe(2);
    expect(withBig(null, s, true).why).toContain("biggest story in the news right now");
  });
  it("tells the editor the stories everyone is on, planned at the ordinary bar", async () => {
    // 2026-12-16: a cut on the wave is held to the bar everything is (7), so
    // whatever is cut is posted somewhere; the wave adds timing points.
    const { waveText, WAVE_PLAN_MIN, PLAN_MIN } = await import("../src/clips/editor");
    expect(WAVE_PLAN_MIN).toBe(PLAN_MIN);
    expect(waveText([])).toBe("");
    const t = waveText([{ title: "Canada, India clinch trade deal", outlets: ["a", "b"] }]);
    expect(t).toContain("Canada, India clinch trade deal (2 outlets)");
    expect(t).toContain(`planned from ${WAVE_PLAN_MIN}`);
  });
  it("lets a wave story's strong second clip go, never twice in a row (story-first)", async () => {
    const { arrange } = await import("../src/clips/spread");
    const c = (id: string, story: string, wave = false, from = 0, score = 8) => ({
      id,
      story,
      wave,
      score,
      spans: [{ source: id, from, to: from + 30 }],
    });
    const cands = [
      c("a", "India deal", true),
      c("b", "India deal", true),
      c("d", "India deal", true),
      c("c", "Stellantis"),
      c("e", "Stellantis"),
    ];
    const now = (l: ReturnType<typeof arrange>) =>
      l.order.filter((x) => !l.later.has(x.id)).map((x) => x.id);
    expect(now(arrange(cands, [], 0, 5))).toEqual(["a", "c", "b"]);
    const plain = cands.map((x) => ({ ...x, wave: false }));
    expect(now(arrange(plain, [], 0, 5))).toEqual(["a", "c"]);
  });
  it("reads a video's description without the channel's own lines", async () => {
    const { noteLead } = await import("../src/clips/watch");
    expect(
      noteLead(
        "Joly speaks on the deal.\n\nSubscribe to CTV News to watch more videos: https://www.youtube.com/ctvnews\nFor breaking news, fast, download the CTV News App",
      ),
    ).toBe("Joly speaks on the deal.");
    expect(noteLead(null)).toBe("");
  });
});

describe("the front pages stand in for Google (2026-12-13)", () => {
  const rss = (titles: string[]) =>
    `<rss><channel>${titles.map((t) => `<item><title><![CDATA[${t}]]></title></item>`).join("")}</channel></rss>`;
  const feeds = [
    { url: "a", outlet: "CBC", ordered: true, take: 3 },
    { url: "b", outlet: "Toronto Star", ordered: false, take: 30 },
  ];
  it("makes the ordered front page top stories and the rest section stories", () => {
    const f = frontClusters(
      [
        rss([
          "Serbia increases security after deadly blasts",
          "Anand emphasizes guardrails with Canada-India trade agreements",
          "Lee Majors dead at 87",
          "A fourth story past the take",
        ]),
        rss(["Mark Carney announces historic trade deal with India during Modi's visit"]),
      ],
      feeds,
    );
    expect(f.top.map((c) => c.position)).toEqual([1, 2, 3]);
    expect(f.top[1]?.lead.outlet).toBe("CBC");
    expect(f.nation).toHaveLength(1);
    expect(f.nation[0]?.lead.outlet).toBe("Toronto Star");
  });
  it("ranks the India deal first with a place on the front page", () => {
    const f = frontClusters(
      [
        rss([
          "Serbia increases security after deadly blasts",
          "Anand emphasizes guardrails with Canada-India trade agreements",
        ]),
        rss(["Mark Carney announces historic trade deal with India during Modi's visit"]),
      ],
      feeds,
    );
    const ranked = rankBig(f.top, f.nation, politics);
    expect(ranked[0]?.keys).toContain("india");
    expect(ranked[0]?.top).toBe(2);
  });
});

describe("two of Google's stories join only on a strong match (2026-12-13)", () => {
  it("keeps a vigil apart from the India rally", () => {
    const ranked = rankBig(
      [
        cluster(1, [
          ["Canada, India clinch trade deal with farm tariff concessions", "Reuters"],
          ["Thousands expected at Rogers Centre rally for Indian PM Modi", "CBC"],
        ]),
        cluster(2, [
          ["Thousands rally in Toronto to honour Chinese immigrant chef killed in subway", "CBC"],
          ["Toronto vigil for chef killed on New York subway", "CTV News"],
        ]),
      ],
      [],
      politics,
    );
    expect(ranked[0]?.title).toContain("India");
    expect(ranked[0]?.articles.some((a) => /chef/.test(a.title))).toBe(false);
  });
});
