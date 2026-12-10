import { describe, expect, it } from "vitest";
import { roomsOf } from "../src/clips/data";
import { isWorthy, parseFeed, parsePage, tidyCaption } from "../src/clips/dvids";
import { settingOf, sourceName } from "../src/clips/watch";

const FEED = `<rss><channel><title>DVIDS Unit RSS Feed: War.gov</title><link>https://www.dvidshub.net</link>
<item><title>West Point and Naval Academy Pep Rally at Pentagon [Image 1 of 4]</title><pubDate>Tue, 08 Dec 2026 16:52:22 -0500</pubDate><link>https://www.dvidshub.net/image/10143968/west-point</link></item>
<item><title>Hegseth Speaks at Reagan National Defense Forum</title><pubDate>Sat, 05 Dec 2026 22:35:17 -0500</pubDate><link>https://www.dvidshub.net/video/1031888/hegseth-speaks-reagan-national-defense-forum</link></item>
<item><title>Hegseth Speaks at Reagan National Defense Forum</title><pubDate>Sat, 05 Dec 2026 16:17:59 -0500</pubDate><link>https://www.dvidshub.net/webcast/38771</link></item>
<item><title>DPAA Hosts Disinterment Ceremony at Pearl Harbor</title><pubDate>Mon, 07 Dec 2026 14:41:04 -0500</pubDate><link>https://www.dvidshub.net/video/1032026/dpaa-hosts-disinterment-ceremony-pearl-harbor</link></item>
</channel></rss>`;

describe("the Pentagon, from DVIDS", () => {
  it("lists the feed's videos with their Ottawa day, leaving out pictures and webcast pages", () => {
    expect(parseFeed(FEED)).toEqual([
      {
        id: "1031888",
        title: "Hegseth Speaks at Reagan National Defense Forum",
        day: "2026-12-05",
        url: "https://www.dvidshub.net/video/1031888/hegseth-speaks-reagan-national-defense-forum",
      },
      {
        id: "1032026",
        title: "DPAA Hosts Disinterment Ceremony at Pearl Harbor",
        day: "2026-12-07",
        url: "https://www.dvidshub.net/video/1032026/dpaa-hosts-disinterment-ceremony-pearl-harbor",
      },
    ]);
  });

  it("keeps people speaking and leaves out ceremonies and montages", () => {
    expect(isWorthy("Hegseth Speaks at Reagan National Defense Forum")).toBe(true);
    expect(isWorthy("Pentagon Press Secretary Holds Media Briefing")).toBe(true);
    expect(isWorthy("Secretary Testifies Before Senate Armed Services Committee")).toBe(true);
    expect(isWorthy("DPAA Hosts Disinterment Ceremony at Pearl Harbor")).toBe(false);
    expect(isWorthy("Freedom250 Reflective Moments of America's Military Week 49")).toBe(false);
  });

  it("takes the title and the MP4 from a video page, and tidies the captions' stops", () => {
    const page = `<title>DVIDS - Video - Pentagon Press Secretary Holds Media Briefing</title>
      <source src="https://d34w7g4gy10iej.cloudfront.net/video/2512/DOD_111411435/DOD_111411435.mp4" type="video/mp4">`;
    expect(parsePage(page)).toEqual({
      title: "Pentagon Press Secretary Holds Media Briefing",
      media: "https://d34w7g4gy10iej.cloudfront.net/video/2512/DOD_111411435/DOD_111411435.mp4",
    });
    expect(tidyCaption("Welcome . So good morning , and welcome .")).toBe(
      "Welcome. So good morning, and welcome.",
    );
  });

  it("has its own room, burned source and setting", () => {
    expect(
      roomsOf({
        source: "dvids",
        source_title: "x",
        segments: null,
        source_id: "dvids:1",
      } as never),
    ).toEqual(["pentagon"]);
    expect(sourceName("dvids")).toBe("US Department of War");
    expect(settingOf("dvids", "Hegseth Speaks")).toMatch(/name no speakers/);
  });
});
