import { describe, expect, it } from "vitest";
import { isHouse, roomsOf } from "../src/clips/data";
import { englishWordShare, isWorthy, itemOf, longestOf, videoOf } from "../src/clips/eu";
import { settingOf, sourceName } from "../src/clips/watch";

const row = (reference: string, title: string, duration: number, open = true) => ({
  reference,
  titles: [{ language: "EN", content: `<p>${title}</p>` }],
  summaries: [{ language: "EN", content: "<p>Opening remarks</p>" }],
  startDateTime: "2026-12-09T14:43:21.840Z",
  duration,
  copyright: { year: "2026", holders: [{ language: "EN", content: "European Union" }] },
  ccBy: open ? [{ version: `${reference}-INT-1` }] : [],
});

describe("the European Commission", () => {
  it("reads a search result: title, day, length and whether it is the EU's under CC BY", () => {
    const it0 = itemOf(row("I-299254", "EC Press conference on the Animal Welfare package", 1921));
    expect(it0).toEqual({
      reference: "I-299254",
      title: "EC Press conference on the Animal Welfare package",
      summary: "Opening remarks",
      day: "2026-12-09",
      seconds: 1921,
      open: true,
    });
    expect(itemOf(row("I-1", "x", 300, false)).open).toBe(false);
  });

  it("keeps press conferences of some length, once each", () => {
    expect(
      isWorthy({ title: "College read-out / Press conference by Teresa RIBERA", seconds: 2566 }),
    ).toBe(true);
    expect(
      isWorthy({ title: "EC Press conference on the Animal Welfare package", seconds: 30 }),
    ).toBe(false);
    expect(isWorthy({ title: "Commissioner hosts the EuroChanukah ceremony", seconds: 954 })).toBe(
      false,
    );
    expect(isWorthy({ title: "TEST 2 press conference", seconds: 400 })).toBe(false);
    const items = [
      itemOf(row("I-1", "EC Press conference on X", 1025)),
      itemOf(row("I-2", "EC Press conference on X", 1921)),
    ];
    expect(longestOf(items).map((i) => i.reference)).toEqual(["I-2"]);
  });

  it("takes the video with the room's own sound", () => {
    const v = videoOf({
      titles: [{ language: "EN", content: "<p>EC Press conference</p>" }],
      duration: 1921,
      hls: [
        {
          videos: [
            { url: "https://vod.prd.commavservices.eu/14/299254/a/1080p.mp4" },
            { url: "https://vod.prd.commavservices.eu/14/299254/a/1080p-qaa.mp4" },
          ],
        },
      ],
    });
    expect(v.media).toBe("https://vod.prd.commavservices.eu/14/299254/a/1080p-qaa.mp4");
    expect(v.seconds).toBe(1921);
  });

  it("tells English speech from other languages, and is held to the bar outside the House", () => {
    expect(
      englishWordShare(
        "We have proposed this package and it will protect the welfare of animals in our union",
      ),
    ).toBeGreaterThan(0.2);
    expect(
      englishWordShare(
        "Nous avons proposé ce paquet qui va protéger le bien-être des animaux dans notre union",
      ),
    ).toBeLessThan(0.2);
    expect(isHouse("eu", "EC Press conference")).toBe(false);
    expect(sourceName("eu")).toMatch(/CC BY 4\.0/);
    expect(settingOf("eu", "EC Press conference")).toMatch(/only English speech/);
    expect(
      roomsOf({ source: "eu", source_title: "x", segments: null, source_id: "eu:I-1" }),
    ).toEqual(["eu"]);
  });
});
