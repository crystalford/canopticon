// The US Federal Reserve's press conferences as a clip source (2026-12-09):
// the calendar, the caption file, the speakers, and the signed address made
// fresh before each cut.

import { describe, expect, it } from "vitest";
import { setting, sourceLink } from "../src/clips/data";
import {
  markFedTurns,
  nameCase,
  parseCalendar,
  parseVtt,
  playable,
  streamOf,
  videoIdOf,
} from "../src/clips/fed";
import { turnsOf } from "../src/clips/moments";
import { settingOf, sourceName } from "../src/clips/watch";

const VTT = `WEBVTT
X-TIMESTAMP-MAP=LOCAL:00:00:00.000,MPEGTS:0

00:07.426 --> 00:09.806 align:middle
Transcript of Chairman Warsh's
Press Conference October 28,

00:10.066 --> 00:14.236 align:middle
2026 CHAIRMAN WARSH.

00:14.236 --> 00:17.586 align:middle
Good day. This morning,
the FOMC decided

00:17.586 --> 00:21.116 align:middle
to maintain the target rate.

06:50.000 --> 06:51.000 align:middle
MICHELLE SMITH. Colby.

06:51.000 --> 06:55.000 align:middle
COLBY SMITH. Thank you. Colby Smith
with the New York Times.

07:11.000 --> 07:14.000 align:middle
CHAIRMAN WARSH. So it's a good question.
`;

describe("the Fed's press conferences", () => {
  it("finds each press conference on the calendar, newest first, once", () => {
    const html = `<a href="/monetarypolicy/fomcpresconf20260128.htm">Press Conference</a>
      <a href="/monetarypolicy/fomcpresconf20261028.htm">Press Conference</a>
      <a href="/monetarypolicy/fomcpresconf20261028.htm">again</a>`;
    expect(parseCalendar(html).map((p) => p.date)).toEqual(["20261028", "20260128"]);
    expect(parseCalendar(html)[0]?.url).toBe(
      "https://www.federalreserve.gov/monetarypolicy/fomcpresconf20261028.htm",
    );
  });

  it("finds the page's video once it is posted", () => {
    expect(videoIdOf('<video-js data-video-id="6407552581112">')).toBe("6407552581112");
    expect(videoIdOf("<p>The video will be posted after the press conference.</p>")).toBeNull();
  });

  it("reads the captions as cues, minutes and seconds", () => {
    const cues = parseVtt(VTT);
    expect(cues[0]).toEqual({
      t: 7.426,
      end: 9.806,
      text: "Transcript of Chairman Warsh's Press Conference October 28,",
    });
    expect(cues.find((c) => c.text.startsWith("MICHELLE"))?.t).toBe(410);
  });

  it("names each speaker from the transcript's capitals, and drops the title line", () => {
    const cues = markFedTurns(parseVtt(VTT));
    expect(cues[0]?.text).toBe(">> Chairman Warsh:");
    const turns = turnsOf(cues).filter((t) => t.speaker);
    expect(turns.map((t) => t.speaker)).toEqual([
      "Chairman Warsh",
      "Michelle Smith",
      "Colby Smith",
      "Chairman Warsh",
    ]);
    expect(turns[0]?.text).toContain("Good day.");
    expect(nameCase("PEDRO DA COSTA")).toBe("Pedro da Costa");
  });

  it("cuts from the HLS stream, else the largest MP4, never a plain http address", () => {
    expect(
      streamOf({
        sources: [
          { src: "http://x/master.m3u8", type: "application/x-mpegURL" },
          { src: "https://x/360.mp4", container: "MP4", height: 360 },
          { src: "https://x/540.mp4", container: "MP4", height: 540 },
        ],
      }),
    ).toBe("https://x/540.mp4");
  });

  it("asks for a fresh address for a stored Brightcove video, and leaves others alone", async () => {
    const calls: string[] = [];
    const f = (async (u: string | URL | Request) => {
      const url = String(u);
      calls.push(url);
      if (url.includes("index.min.js")) return new Response('x={policyKey:"PK123"}');
      return Response.json({
        sources: [{ src: "https://cdn/master.m3u8?token=new", type: "application/x-mpegURL" }],
      });
    }) as typeof fetch;
    expect(await playable("brightcove:66043936001:6407552581112", f)).toBe(
      "https://cdn/master.m3u8?token=new",
    );
    expect(calls.some((c) => c.endsWith("/videos/6407552581112"))).toBe(true);
    expect(await playable("https://parlvu.parl.gc.ca/x.m3u8", f)).toBe(
      "https://parlvu.parl.gc.ca/x.m3u8",
    );
  });

  it("is named as the Federal Reserve on the page, in the video and to the editor", () => {
    expect(setting({ source: "fed", source_title: "FOMC Press Conference", reasons: "" })).toBe(
      "the US Federal Reserve's press conference",
    );
    expect(sourceName("fed")).toBe("Federal Reserve");
    expect(settingOf("fed", "FOMC Press Conference")).toMatch(/Federal Reserve/);
    expect(
      sourceLink({
        source: "fed",
        page_url: "https://www.federalreserve.gov/monetarypolicy/fomcpresconf20261028.htm",
      } as never)?.label,
    ).toMatch(/Federal Reserve/);
  });
});
