// The clipper (2026-12-08, src/clips/): ParlVU pages, turns and moments,
// caption lag, CPAC titles, the daily pick's checks, and X's signing.
import { describe, expect, it } from "vitest";
import { captionLag, cueLags, spokenAt } from "../src/clips/align";
import { groupCues, isEnglish, parseFeed } from "../src/clips/cpac";
import { clipTitle, setting } from "../src/clips/data";
import { parsePick } from "../src/clips/judge";
import {
  figuresIn,
  findMoments,
  headlineTerms,
  membersFromXml,
  pickDay,
  questionPeriod,
  recordTerms,
  turnsOf,
} from "../src/clips/moments";
import {
  archivedStream,
  parseEventList,
  parseEventPage,
  recordingStart,
  toCues,
} from "../src/clips/parlvu";
import { burnCues } from "../src/clips/watch";
import { oauthHeader } from "../src/clips/x";

const HLS =
  "https://parlvuvod01.azureedge.net/pvvodhoc-en/_definst_/mp4:azrhoc02/archives/PVHD/2026/2026-12-01/46200_HoC%20Sitting%20No.%20176_10-01-12_VH.mp4/playlist.m3u8?audioindex=1&wowzalanguage=eng";

const cc = (clock: string, text: string, len = 2) => {
  const [h, m, s] = clock.split(":").map(Number);
  const end = new Date(Date.UTC(2026, 11, 1, h ?? 0, m ?? 0, (s ?? 0) + len))
    .toISOString()
    .slice(11, 19);
  return { Begin: `2026-12-01T${clock}.000`, End: `2026-12-01T${end}.000`, Content: text };
};

const PAGE = `<html><script>var availableStreams = [{"AudioOnly":false,"Url":"${HLS}"},{"AudioOnly":true,"Url":"x"}];
var dataModel = { Manifest:{"id":"46200"},
  EventInfo: {"textTags":{"TITLE":{"id":"46200","text":"HoC Sitting No. 176"}}},
  ccItems: {"en":${JSON.stringify([
    cc("14:18:32", ">> Oral questions."),
    cc("14:18:35", "The honourable member for"),
    cc("14:18:37", "Edmonton Manning."),
    cc("14:18:40", ">> Mr. Speaker, the government promised $831 million"),
    cc("14:18:44", "and has recovered nothing. Why has the minister"),
    cc("14:18:48", "let Stellantis walk away from Brampton?"),
    cc("14:18:52", "Will she release the contract today?"),
    cc("14:18:58", "Canadians deserve to see it. It is a disgrace."),
    cc("14:19:04", ">> The honourable Minister of Industry."),
    cc("14:19:08", ">> Mr. Speaker, we sent a notice of default."),
    cc("14:19:12", "Stellantis is on the hook for hundreds of millions of dollars."),
    cc("14:19:17", "We will defend every job in Brampton and every dollar."),
    cc("14:19:24", "The Conservatives voted against the auto sector. [ Applause ]"),
    ...Array.from({ length: 20 }, (_, i) =>
      cc(
        `14:2${Math.floor(i / 6)}:${String((i % 6) * 9 + 10).padStart(2, "0")}`,
        i === 0 ? ">> Further remarks follow here." : "Further remarks follow here.",
      ),
    ),
  ])}}
};</script></html>`;

const MPS =
  "<ArrayOfMemberOfParliament><MemberOfParliament><PersonOfficialFirstName>Ziad</PersonOfficialFirstName><PersonOfficialLastName>Aboultaif</PersonOfficialLastName><ConstituencyName>Edmonton Manning</ConstituencyName><CaucusShortName>Conservative</CaucusShortName></MemberOfParliament></ArrayOfMemberOfParliament>";

describe("ParlVU", () => {
  it("reads the day's list with status", () => {
    const html = `<a href="/Harmony/en/PowerBrowser/PowerBrowserV2/20261208/-1/46265" title="HoC Sitting No. 181"> <div> <table class="eventTable"> <tr> <td> <span>HoC Sitting No. 181</span> <div class="eventStatus eventTableNotStarted">Not Started</div>`;
    expect(parseEventList(html)).toEqual([
      { id: "46265", date: "20261208", title: "HoC Sitting No. 181", status: "Not Started" },
    ]);
  });

  it("takes the archived English HD stream and its start clock", () => {
    expect(archivedStream([{ Url: HLS.replace("archives", "live") }, { Url: HLS }])).toBe(HLS);
    expect(recordingStart(HLS)).toEqual({ day: "2026-12-01", s: 10 * 3600 + 60 + 12 });
  });

  it("puts captions on the recording's clock, past midnight too", () => {
    const cues = toCues(
      [
        cc("10:01:22", "Hello."),
        { Begin: "2026-12-02T00:10:00.000", End: "2026-12-02T00:10:02.000", Content: "Late." },
      ],
      "2026-12-01",
      36072,
    );
    expect(cues[0]?.t).toBe(10);
    expect(cues[1]?.t).toBe(86400 + 600 - 36072);
  });

  it("parses an event page", () => {
    const r = parseEventPage(PAGE, "46200");
    expect("wait" in r).toBe(false);
    if ("wait" in r) return;
    expect(r.title).toBe("HoC Sitting No. 176");
    expect(r.media).toBe(HLS);
    expect(r.cues.length).toBeGreaterThan(20);
    expect(parseEventPage("<html></html>", "1")).toEqual({ wait: "no archived recording yet" });
  });
});

describe("turns and moments", () => {
  const rec = parseEventPage(PAGE, "46200");
  const cues = "wait" in rec ? [] : rec.cues;
  const members = membersFromXml(MPS);

  it("names a turn from the Speaker's announcement, and ministers as the government", () => {
    const turns = turnsOf(cues, members).filter((t) => !t.chair);
    expect(turns[0]?.speaker).toBe("Ziad Aboultaif");
    expect(turns[0]?.party).toBe("Conservative");
    expect(turns[1]?.speaker).toBe("Minister of Industry");
    expect(turns[1]?.party).toBe("Liberal");
  });

  it("finds Question Period and a question with its answer", () => {
    expect(questionPeriod(cues)?.from).toBeCloseTo(cues[0]?.t ?? 0);
    const ms = findMoments(
      cues,
      {
        record: [{ term: "Stellantis", routes: [{ route: "/articles/x", title: "X" }] }],
        news: ["Brampton"],
      },
      members,
    );
    const ex = ms.find((m) => m.kind === "exchange");
    expect(ex).toBeTruthy();
    expect(ex?.reasons.join(" ")).toMatch(/figure/);
    expect(ex?.reasons.join(" ")).toMatch(/Covered on this site: Stellantis/);
    expect(ex?.reasons.join(" ")).toMatch(/In today's news: Brampton/);
    expect(ex?.reasons.join(" ")).toMatch(/applause/);
    expect(ex?.related).toEqual([{ route: "/articles/x", title: "X" }]);
    expect(ex?.text).not.toMatch(/\[/);
  });

  it("counts figures", () => {
    expect(figuresIn("about $831 million, 15% and 1,449 homes")).toEqual([
      "$831 million",
      "15%",
      "1,449",
    ]);
  });

  it("never lets party decide, but spreads the day's picks", () => {
    const m = (score: number, party: string, source: string, start: number) => ({
      score,
      party,
      source,
      start,
      end: start + 30,
    });
    const picks = pickDay([m(10, "A", "s1", 0), m(9.9, "A", "s2", 0), m(9, "B", "s3", 0)], 2);
    expect(picks.map((p) => p.party)).toEqual(["A", "B"]);
    // No overlap within one recording.
    expect(pickDay([m(10, "A", "s1", 0), m(9, "A", "s1", 10)], 2)).toHaveLength(1);
  });

  it("takes names and bills from headlines and pieces, not common words", () => {
    expect(
      headlineTerms([
        "Stellantis faces deadline over Brampton",
        "Joly says Stellantis owes C-39 money",
        "Brampton workers wait",
      ]),
    ).toEqual(["Stellantis", "Brampton"]);
    const t = recordTerms([{ route: "/a", title: "Ottawa's battery bet", tags: ["Stellantis"] }]);
    expect(t.map((x) => x.term)).toContain("Stellantis");
    expect(t.map((x) => x.term)).not.toContain("Ottawa");
  });
});

describe("caption lag", () => {
  it("measures how far captions trail the words", () => {
    const words = [
      "oral",
      "questions",
      "the",
      "prime",
      "minister",
      "wants",
      "to",
      "force",
      "canadians",
      "to",
      "pay",
    ].map((w, i) => ({
      word: ` ${w}`,
      start: 10 + i * 0.4,
      end: 10.3 + i * 0.4,
    }));
    const cues = [
      { t: 104.5, text: ">> Oral questions." },
      { t: 105.7, text: "The prime minister wants to" },
      { t: 107.1, text: "force Canadians to pay $150" },
    ];
    const r = captionLag(cues, words, 90);
    expect(r.matches).toBe(3);
    expect(r.lag).toBeCloseTo(4.5, 0);
    expect(captionLag(cues, [], 90)).toEqual({ lag: 4.5, matches: 0 });
  });

  it("finds where a sentence starts and ends among the spoken words", () => {
    const said = "sometimes i have to ask myself is the bloc speaking to real people".split(" ");
    const words = said.map((w, i) => ({ word: ` ${w}`, start: 2 + i * 0.3, end: 2.25 + i * 0.3 }));
    // Whisper heard "blood cubic" for "Bloc"; three of five words still match.
    words[8] = { word: " blood", start: 4.4, end: 4.65 };
    expect(
      spokenAt("Sometimes I have to ask myself, is the Bloc speaking?", words, 100, 108),
    ).toBeCloseTo(102);
    expect(spokenAt("Is the Bloc speaking to real people?", words, 100, 110, true)).toBeCloseTo(
      100 + 2.25 + 12 * 0.3,
    );
    expect(spokenAt("Nothing like this was said here", words, 100, 108)).toBeNull();
  });

  it("gives each caption line its own lag, filling the gaps between found lines", () => {
    const said = "one two three four five six seven eight nine ten eleven twelve".split(" ");
    const words = said.map((w, i) => ({ word: w, start: i, end: i + 0.5 }));
    const cues = [
      { t: 104, text: "one two three" },
      { t: 108, text: "zzz qqq xxx" },
      { t: 113, text: "seven eight nine" },
    ];
    const lags = cueLags(cues, words, 100, 4.5);
    expect(lags[0]).toBeCloseTo(4);
    expect(lags[2]).toBeCloseTo(7);
    expect(lags[1]).toBeCloseTo(5.5);
  });

  it("moves the burned captions by the lag and strips marks", () => {
    const out = burnCues(
      [
        { t: 100, end: 102, text: ">> The Speaker: Order. [ Applause ]" },
        { t: 102, end: 104, text: "We will act." },
      ],
      100,
      104,
      4,
      95,
    );
    expect(out[0]).toEqual({ t0: 1, t1: 3, text: "Order." });
    expect(out[1]?.text).toBe("We will act.");
  });
});

describe("CPAC", () => {
  it("reads the channel feed and keeps English titles", () => {
    const xml =
      "<feed><entry><yt:videoId>abc</yt:videoId><title>Ministers hold a news conference &amp; take questions</title><published>2026-12-08T13:49:35+00:00</published></entry></feed>";
    expect(parseFeed(xml)).toEqual([
      {
        id: "abc",
        title: "Ministers hold a news conference & take questions",
        published: "2026-12-08T13:49:35+00:00",
      },
    ]);
    expect(
      isEnglish(
        "Scarborough North Byelection: Liberal candidate delivers victory speech – December 7, 2026",
      ),
    ).toBe(true);
    expect(
      isEnglish(
        "Laurier–Sainte-Marie : discours de victoire de la candidate du NPD – 7 décembre 2026",
      ),
    ).toBe(false);
    expect(
      isEnglish(
        "Partielle dans Rosemont–La Petite-Patrie : Le candidat libéral s’adresse à ses partisans",
      ),
    ).toBe(false);
  });

  it("groups unpunctuated captions into lines of about eight seconds", () => {
    const g = groupCues([0, 3, 6, 9, 12].map((t) => ({ t, end: t + 3, text: "words here" })));
    expect(g).toHaveLength(2);
    expect(g[0]?.text).toMatch(/\.$/);
  });
});

describe("the daily pick", () => {
  const cand = {
    id: "m1",
    source: "ParlVU",
    sourceTitle: "HoC",
    day: "2026-12-08",
    speaker: null,
    party: null,
    reasons: [],
    sentences: [
      { n: 1, at: 0, text: "a" },
      { n: 2, at: 5, text: "b" },
    ],
    before: "",
    after: "",
    related: [],
  };
  it("refuses an unknown id or sentence numbers that are not there", () => {
    expect(parsePick({ id: "zz", first: 1, last: 2 }, [cand])).toMatch(/unknown/);
    expect(parsePick({ id: "m1", first: 2, last: 9 }, [cand])).toMatch(/range/);
    const ok = parsePick(
      {
        id: "m1",
        first: 1,
        last: 2,
        post: " P ",
        speaker: "",
        why: "",
        risk: "none",
        context: "",
        ranking: [],
      },
      [cand],
    );
    expect(typeof ok).toBe("object");
    if (typeof ok === "object") expect(ok.post).toBe("P");
  });
});

describe("titles", () => {
  const row = {
    speaker: "Ziad Aboultaif",
    source: "parlvu",
    source_title: "OGGO Meeting No. 64",
    reasons: "[]",
    day: "2026-12-08",
  } as never;
  it("names who, where and when", () => {
    expect(setting(row)).toBe("the Commons Government Operations committee");
    expect(clipTitle(row)).toBe(
      "Ziad Aboultaif, the Commons Government Operations committee, 8 December 2026",
    );
  });
});

describe("X signing", () => {
  it("matches X's published OAuth 1.0a example", async () => {
    const h = await oauthHeader(
      {
        apiKey: "xvz1evFS4wEEPTGEFPHBog",
        apiSecret: "kAcSOqF21Fu85e7zjz7ZN2U4ZRhfV3WpwPAoE3Z7kBw",
        token: "370773112-GmHxMAgYyLbNEtIKZeRNFsMKPR9EyMZeS9weJAEb",
        tokenSecret: "LswwdoUaIvS8ltyTt5jkRh4J50vUPVVHtR2YPi5kE",
      },
      "POST",
      `https://api.twitter.com/1.1/statuses/update.json?include_entities=true&status=${encodeURIComponent("Hello Ladies + Gentlemen, a signed OAuth request!")}`,
      "kYjzVBB8Y0ZFabxSWbWovY3uYSQ2pTgmZeNu2VS4cg",
      "1318622958",
    );
    expect(h).toContain(`oauth_signature="${encodeURIComponent("hCtSmYh+iHYCEqBWrE7C7hYmtUk=")}"`);
  });
});
