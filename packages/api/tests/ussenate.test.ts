// US Senate committee hearings as a clip source (2026-12-11): the hearing
// pages, the player's file name, the roll-up captions and the speakers; and
// the news channels' political shows, asked for ahead of everything else.

import { describe, expect, it } from "vitest";
import { roomsOf, setting } from "../src/clips/data";
import { turnsOf } from "../src/clips/moments";
import { CLIP_SOURCES, keyOfRecording } from "../src/clips/source-registry";
import {
  US_COMMITTEES,
  dayOfFile,
  foldRollUp,
  hearingLinks,
  labelNames,
  markHearingTurns,
  parseHearingPage,
  parseVtt,
  streamBase,
} from "../src/clips/ussenate";
import { settingOf, sourceName } from "../src/clips/watch";
import { isPoliticsShow, newsWorthy } from "../src/clips/ytsrc";

const armed = US_COMMITTEES.find((c) => c.comm === "armed");

describe("US Senate hearings", () => {
  it("reads a day from the player's file name", () => {
    expect(dayOfFile("armedA111726")).toBe("2026-11-17");
    expect(dayOfFile("judiciary120326")).toBe("2026-12-03");
    expect(dayOfFile("armed")).toBeNull();
    expect(dayOfFile("x139926")).toBeNull();
  });

  it("finds hearing pages on a committee's list", () => {
    expect(armed).toBeTruthy();
    if (!armed) return;
    const html = `
      <a href="/hearings/to-receive-testimony-on-the-posture-of-the-navy">Navy</a>
      <a href="https://www.armed-services.senate.gov/hearings/to-receive-testimony-on-the-posture-of-the-navy">again</a>
      <a href="/hearings/business-meeting-on-nominations-december">meeting</a>
      <a href="https://www.youtube.com/hearings/elsewhere-on-another-site">other</a>
      <a href="/about">about</a>`;
    expect(hearingLinks(html, armed)).toEqual([
      `${armed.site}/hearings/to-receive-testimony-on-the-posture-of-the-navy`,
    ]);
  });

  it("reads a hearing page's player, title and day", () => {
    const html = `<html><head><title>Posture of the Navy | United States Senate Committee on Armed Services</title>
      <meta property="og:title" content="To Receive Testimony on the Posture of the Navy"></head>
      <body><main><p>Secretary Cao testified.</p>
      <iframe src="https://www.senate.gov/isvp/?comm=armed&amp;type=arch&amp;filename=armedA111726&amp;auto_play=false"></iframe>
      </main></body></html>`;
    const p = parseHearingPage(html);
    expect(p?.comm).toBe("armed");
    expect(p?.filename).toBe("armedA111726");
    expect(p?.day).toBe("2026-11-17");
    expect(p?.title).toBe("To Receive Testimony on the Posture of the Navy");
    expect(p?.text).toContain("Secretary Cao testified.");
    expect(parseHearingPage("<html>no player</html>")).toBeNull();
    expect(streamBase("armed", "armedA111726")).toContain("/armed/armedA111726");
  });

  it("folds roll-up captions into whole lines and marks the speakers", () => {
    const vtt = `WEBVTT

00:00:01.000 --> 00:00:02.000
SEN. REED: SECRETARY

00:00:02.000 --> 00:00:03.000
SEN. REED: SECRETARY CAO, THANK YOU.

00:00:03.000 --> 00:00:04.000
SEN. REED: SECRETARY CAO, THANK YOU.
CHAIR WICKER: THE SENATOR

00:00:04.000 --> 00:00:05.000
CHAIR WICKER: THE SENATOR FROM RHODE ISLAND.`;
    const lines = foldRollUp(parseVtt(vtt));
    expect(lines.map((l) => l.text)).toEqual([
      "SEN. REED: SECRETARY CAO, THANK YOU.",
      "CHAIR WICKER: THE SENATOR FROM RHODE ISLAND.",
    ]);
    expect(lines[0]?.t).toBe(1);
    expect(labelNames(lines).sort()).toEqual(["Reed", "Wicker"]);
    const marked = markHearingTurns(lines);
    expect(marked[0]?.text).toBe(">> Sen. Reed: SECRETARY CAO, THANK YOU.");
    expect(marked[1]?.text).toBe(">> Chair Wicker: THE SENATOR FROM RHODE ISLAND.");
    expect(turnsOf(marked).map((t) => t.speaker)).toEqual(["Sen. Reed", "Chair Wicker"]);
  });

  it("is a source with its own room, name and setting", () => {
    const src = CLIP_SOURCES.find((s) => s.key === "ussen");
    expect(src?.room).toBe("ussen");
    expect(keyOfRecording("ussen", "ussen:armed:armedA111726")).toBe("ussen");
    expect(sourceName("ussen")).toBe("US Senate");
    expect(settingOf("ussen", "Armed Services: Posture of the Navy")).toMatch(/US Senate/);
    expect(
      setting({
        source: "ussen",
        source_title: "Armed Services: Posture of the Navy",
        reasons: "",
      }),
    ).toBe("the US Senate Armed Services committee");
    expect(
      roomsOf({ source: "ussen", source_title: "x", segments: "[]", source_id: "ussen:armed:a" }),
    ).toContain("ussen");
  });
});

describe("the political shows", () => {
  it("knows the Sunday and evening shows by title", () => {
    for (const t of [
      "Question Period: Minister on the tariff talks",
      "The West Block – Dec 7, 2026",
      "Rosemary Barton Live: full show",
      "Power & Politics for Dec. 10, 2026",
      "Power and Politics: the panel",
      "Power Play with Vassy Kapelos",
    ])
      expect(isPoliticsShow(t)).toBe(true);
    for (const t of ["Toronto weather: snow on the way", "Leafs beat the Habs", "Ottawa news at 6"])
      expect(isPoliticsShow(t)).toBe(false);
  });

  it("is asked for even when the news rule would set it aside", () => {
    const title = "The West Block – full episode";
    expect(isPoliticsShow(title) || newsWorthy(title)).toBe(true);
  });
});

describe("choosing the news videos worth downloading", () => {
  it("leaves local newscasts out and puts people's own words first", async () => {
    const { newsRank, newsWorthy } = await import("../src/clips/ytsrc");
    expect(newsWorthy("A busy year | CTV News Montreal at Six for Friday, Dec. 11, 2026")).toBe(
      false,
    );
    expect(newsWorthy("Regina budget | CTV News Regina Dec. 11, 2026")).toBe(false);
    expect(newsWorthy("Mayor on taxes | CTV News Calgary Noon Update for Dec. 11, 2026")).toBe(
      false,
    );
    expect(newsWorthy("CTV News Channel: Carney on trade")).toBe(true);
    const quote = "‘This is what you do in a trade war’: Joly defends Stellantis deal";
    expect(newsRank(quote, 1)).toBeGreaterThan(newsRank("Modi arrives in Toronto", 1));
  });

  it("tells the editor, while the House is away, not to default to none", async () => {
    const { editorSystem, OUTSIDE_RECESS_BAR, OUTSIDE_BAR } = await import("../src/clips/editor");
    expect(editorSystem("a press conference", true, true)).toContain(OUTSIDE_RECESS_BAR);
    expect(editorSystem("a press conference", true, false)).toContain(OUTSIDE_BAR);
    expect(OUTSIDE_RECESS_BAR).toMatch(/never the anchor/);
  });
});
