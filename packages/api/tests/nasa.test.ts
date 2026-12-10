import { describe, expect, it } from "vitest";
import { isHouse, roomsOf } from "../src/clips/data";
import { filesOf, isWorthy, itemsOf, parseSrt } from "../src/clips/nasa";
import { settingOf, sourceName } from "../src/clips/watch";

const ID = "KSC-20261023-VP-RTD01-001-ARTEMIS-ACCELERATION-CONFERENCE-PROGRAM-1080-M27955";

describe("NASA", () => {
  it("lists news conferences and briefings, not the 4K copies", () => {
    const items = itemsOf({
      collection: {
        items: [
          {
            data: [
              {
                nasa_id: ID,
                title: "Artemis Acceleration News Conference",
                date_created: "2026-10-23T00:00:00Z",
                description: "NASA leadership updates…",
              },
            ],
          },
          {
            data: [
              {
                nasa_id: ID.replace("1080", "4k"),
                title: "Artemis Acceleration News Conference",
                date_created: "2026-10-23T00:00:00Z",
              },
            ],
          },
          {
            data: [
              {
                nasa_id: "x1",
                title: "Sunrise over the Pacific",
                date_created: "2026-10-22T00:00:00Z",
              },
            ],
          },
        ],
      },
    });
    expect(items.map((i) => i.day)).toEqual(["2026-10-23", "2026-10-23", "2026-10-22"]);
    expect(items.filter(isWorthy).map((i) => i.id)).toEqual([ID]);
  });

  it("takes the 720p file and the captions, over https", () => {
    const base = `http://images-assets.nasa.gov/video/${ID}/${ID}`;
    const f = filesOf([
      `${base}~orig.mp4`,
      `${base}.srt`,
      `${base}~large.mp4`,
      `${base}~medium.mp4`,
      `${base}~thumb.jpg`,
    ]);
    expect(f.media).toBe(`https://images-assets.nasa.gov/video/${ID}/${ID}~medium.mp4`);
    expect(f.srt).toBe(`https://images-assets.nasa.gov/video/${ID}/${ID}.srt`);
  });

  it("reads SRT captions", () => {
    const cues = parseSrt(
      "﻿1\r\n00:00:15,015 --> 00:00:17,167\r\nFor over 250 years.\r\n\r\n2\r\n00:00:17,167 --> 00:00:20,286\r\nAmerica has led\r\nthe world.\r\n",
    );
    expect(cues).toEqual([
      { t: 15.015, end: 17.167, text: "For over 250 years." },
      { t: 17.167, end: 20.286, text: "America has led the world." },
    ]);
  });

  it("is held to the bar outside the House, in its own room", () => {
    expect(isHouse("nasa", "Artemis Acceleration News Conference")).toBe(false);
    expect(sourceName("nasa")).toBe("NASA");
    expect(settingOf("nasa", "Artemis")).toMatch(/name no speakers/);
    expect(
      roomsOf({ source: "nasa", source_title: "x", segments: null, source_id: "nasa:x" }),
    ).toEqual(["nasa"]);
  });
});
