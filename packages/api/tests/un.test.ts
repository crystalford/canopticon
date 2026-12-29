// The UN Security Council as a clip source (2026-12-09): the listing, the
// transcript, and the turns the President's "I now give the floor to…" marks.

import { describe, expect, it } from "vitest";
import { setting, sourceLink } from "../src/clips/data";
import { turnsOf } from "../src/clips/moments";
import {
  floorName,
  isMeeting,
  markUnTurns,
  parseListing,
  parseVtt,
  streamFor,
} from "../src/clips/un";
import { settingOf, sourceName } from "../src/clips/watch";

const LISTING = `<article class="node media-asset"><a data-mfp-src="//cfvod.kaltura.com/p/2503451/sp/250345100/thumbnail/entry_id/1_5oysfcw4/version/1" href="/en/asset/k15/k15oysfcw4"><img alt="Peace and security in Africa - Security Council, 10286th meeting"></a><h3><a href="/en/asset/k15/k15oysfcw4">Peace and security in Africa - Security…</a></h3><time datetime="2026-12-08T12:00:00Z">08 Dec 2026</time></article>
<article class="node media-asset"><a data-mfp-src="//cfvod.kaltura.com/p/2503451/sp/250345100/thumbnail/entry_id/1_28q8jx4y/version/1" href="/en/asset/k12/k128q8jx4y"><img alt="Leonardo Santos Sim&#039;ão (UNOWAS) on peace and security in Africa - Security Council, 10286th meeting"></a><time datetime="2026-12-08T12:00:00Z">08 Dec 2026</time></article>`;

const VTT = `WEBVTT

00:02:58.000 --> 00:03:02.000
I thank Mr. Woods for his briefing. I now give the floor to the

00:03:02.100 --> 00:03:05.000
representative of the Russian Federation. Mr. President, I would like

00:03:05.100 --> 00:03:09.000
to thank the briefers. Russia believes this is important.

00:03:30.000 --> 00:03:34.000
I now give the floor to His Excellency, Mr. Stavros Lambrinidis, head of the delegation.

00:03:34.100 --> 00:03:38.000
Thank you, President. The European Union stands ready.
`;

describe("the UN Security Council", () => {
  it("lists whole meetings with their full titles, and leaves out one speaker's clip", () => {
    const all = parseListing(LISTING);
    expect(all.map((a) => a.entry)).toEqual(["1_5oysfcw4", "1_28q8jx4y"]);
    expect(all[0]).toMatchObject({
      title: "Peace and security in Africa - Security Council, 10286th meeting",
      day: "2026-12-08",
      url: "https://webtv.un.org/en/asset/k15/k15oysfcw4",
    });
    expect(all.filter((a) => isMeeting(a.title)).map((a) => a.entry)).toEqual(["1_5oysfcw4"]);
  });

  it("names who the President gives the floor to", () => {
    expect(floorName("the representative of the Russian Federation")).toBe(
      "Representative of the Russian Federation",
    );
    expect(floorName("His Excellency, Mr. Stavros Lambrinidis, head of the delegation")).toBe(
      "Mr. Stavros Lambrinidis",
    );
  });

  it("starts a turn at each giving of the floor, across caption lines", () => {
    const turns = turnsOf(markUnTurns(parseVtt(VTT))).filter((t) => t.speaker);
    expect(turns.map((t) => t.speaker)).toEqual([
      "The President",
      "Representative of the Russian Federation",
      "The President",
      "Mr. Stavros Lambrinidis",
    ]);
    expect(turns[1]?.text).toContain("Russia believes this is important.");
    expect(turns[0]?.text).toContain("I thank Mr. Woods for his briefing.");
  });

  it("cuts from Kaltura's own address for the recording", () => {
    expect(streamFor("1_amm4dsci")).toBe(
      "https://cdnapisec.kaltura.com/p/2503451/sp/250345100/playManifest/entryId/1_amm4dsci/defaultAudioLang/en/format/applehttp/protocol/https/a.m3u8",
    );
  });

  it("is named as the UN on the page, in the video and to the editor", () => {
    expect(setting({ source: "un", source_title: "x", reasons: "" })).toBe(
      "the UN Security Council",
    );
    expect(sourceName("un")).toBe("UN Web TV");
    expect(settingOf("un", "Myanmar - Security Council, 10283rd meeting")).toMatch(
      /Security Council.*interpretation/,
    );
    expect(sourceLink({ source: "un", page_url: "https://webtv.un.org/x" } as never)?.label).toBe(
      "The full meeting on UN Web TV",
    );
  });
});
