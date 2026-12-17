import { describe, expect, it } from "vitest";
import { episodeOf, floorTrack, isWorthy, secondsOf } from "../src/clips/cpacweb";
import { credited } from "../src/clips/data";
import { settingOf, sourceName } from "../src/clips/watch";

const item = {
  episodeId: "cd2d0cf5-2549-45be-9245-b8772e7476bb",
  url_en_s:
    "/headline-politics/episode/pm-carney-announces-launch-of-national-intelligence-strategy?id=cd2d0cf5-2549-45be-9245-b8772e7476bb",
  videoUrl:
    "https://cpac-vod.cdn.vustreams.com/cpac/vod/cd2d0cf5-2549-45be-9245-b8772e7476bb/cd2d0cf5_nodrm.ism/.m3u8",
  liveDateTime: "2026-12-10T00:00:00.000Z",
  videoDuration: "00:40:06",
  title_en_t: "PM Carney Announces Launch of National Intelligence Strategy",
  description_en_t: "<p>Prime Minister Mark Carney announces a national intelligence strategy.</p>",
};

describe("CPAC from its own site", () => {
  it("reads an episode from CPAC's list", () => {
    const e = episodeOf(item);
    expect(e?.id).toBe(item.episodeId);
    expect(e?.day).toBe("2026-12-10");
    expect(e?.seconds).toBe(2406);
    expect(e?.archived).toBe(true);
    expect(e?.page).toBe(`https://www.cpac.ca${item.url_en_s}`);
    expect(e?.description).toBe(
      "Prime Minister Mark Carney announces a national intelligence strategy.",
    );
    expect(episodeOf({ ...item, videoUrl: "https://example.com/x.m3u8" })).toBeNull();
    expect(secondsOf("00:38:57")).toBe(2337);
  });

  it("waits for the archive and skips parties and short items", () => {
    const e = episodeOf(item);
    expect(e && isWorthy(e)).toBe(true);
    const live = episodeOf({
      ...item,
      videoUrl:
        "https://cpac-ca-live.cdn.vustreams.com/groupa/live/x/live.isml/.m3u8?t=2026-12-10T20:42:51-2026-12-10T21:21:48",
    });
    expect(live && isWorthy(live)).toBe(false);
    expect(
      isWorthy({
        title: "PM Carney Speaks at Liberals’ Holiday Party",
        seconds: 2400,
        archived: true,
      }),
    ).toBe(false);
    expect(isWorthy({ title: "Minister speaks", seconds: 120, archived: true })).toBe(false);
  });

  it("transcribes the room's own sound, not the interpreter's", () => {
    const master = `#EXTM3U
#EXT-X-MEDIA:TYPE=AUDIO,GROUP-ID="a",LANGUAGE="en",NAME="English",DEFAULT=YES,URI="x-audio_eng=96000.m3u8"
#EXT-X-MEDIA:TYPE=AUDIO,GROUP-ID="a",LANGUAGE="fr",NAME="French",URI="x-audio_fre=96000.m3u8"
#EXT-X-MEDIA:TYPE=AUDIO,GROUP-ID="a",LANGUAGE="mul",NAME="Floor",URI="x-audio_mul=96000.m3u8"`;
    expect(floorTrack(master, "https://cdn.example/vod/a/b.ism/.m3u8")).toBe(
      "https://cdn.example/vod/a/b.ism/x-audio_mul=96000.m3u8",
    );
    expect(floorTrack("#EXTM3U\n", "https://cdn.example/m.m3u8")).toBe(
      "https://cdn.example/m.m3u8",
    );
  });

  it("names CPAC on screen, to the editor and in every post", () => {
    expect(sourceName("cpac")).toBe("CPAC");
    expect(settingOf("cpac", "Minister Hajdu Announces New EI Adoption Benefit")).toContain("CPAC");
    expect(credited("Hajdu on the new EI benefit.", { source: "cpac" })).toBe(
      "Hajdu on the new EI benefit.\n\nVideo: CPAC",
    );
    expect(credited("CPAC: Hajdu on EI.", { source: "cpac" })).toBe("CPAC: Hajdu on EI.");
    expect(credited("Poilievre on bail.", { source: "parlvu" })).toBe("Poilievre on bail.");
  });
});

describe("an older episode read from its page (2026-12-17)", () => {
  it("takes the list's fields from the page's data attributes", async () => {
    const { episodeFromPage } = await import("../src/clips/cpacweb");
    const id = "cc1680be-20b6-470c-bc6a-3853d2c70dd0";
    const html = `<meta name="description" content="Prime Minister Mark Carney speaks with reporters in St. John&#39;s."/>
      <div data-type="video"
         data-videourl="https://cpac-vod.cdn.vustreams.com/cpac/vod/${id}/${id}_nodrm_aa8c5027-d60e-4e23-862f-af93cc920551.ism/.m3u8"
         data-videoduration="00:18:06"
         data-livedatetime="2026-11-03T00:00:00.000Z"
         data-title_en_t="PM Carney Discusses Commonwealth Summit, New Investments and Trade Negotiations"></div>`;
    const e = episodeFromPage(html, id);
    expect(e?.day).toBe("2026-11-03");
    expect(e?.seconds).toBe(1086);
    expect(e?.archived).toBe(true);
    expect(e?.title).toContain("Commonwealth Summit");
    expect(e?.description).toContain("St. John's");
    expect(episodeFromPage("<html></html>", id)).toBeNull();
  });
});
