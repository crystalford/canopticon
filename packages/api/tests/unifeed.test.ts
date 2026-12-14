import { describe, expect, it } from "vitest";
import { roomsOf } from "../src/clips/data";
import { isHouse } from "../src/clips/data";
import {
  assetUrl,
  clockSeconds,
  datelineDay,
  isWorthy,
  parseList,
  parseStory,
  speakerStarts,
  usable,
  wordsToCues,
} from "../src/clips/unifeed";
import { settingOf, sourceName, storyTouches } from "../src/clips/watch";

const LIST = `
<a href="/unifeed/en/asset/d370/d3701648" class="t">00:02:06</a>
<a href="/unifeed/en/asset/d370/d3701648"><span>UN / CRIMINAL TRIBUNAL</span></a>
<a href="/unifeed/en/asset/d370/d3701648">View / Download</a>
<a href="/unifeed/en/asset/d369/d3699903">00:03:06</a>
<a href="/unifeed/en/asset/d369/d3699903">ABU DHABI / UN WATER CONFERENCE BROLL</a>`;

const STORY = `<html><head><title>UN / CRIMINAL TRIBUNAL | UNifeed</title></head><body>
<a href="https://s3.amazonaws.com/downloads.unmultimedia.org/tv/unifeed/00/2026/12/mp4/unifeed261209d_H264.mp4">download</a>
<p>STORY: UN / CRIMINAL TRIBUNAL</p><p>TRT: 02:06</p><p>SOURCE: UNIFEED</p><p>RESTRICTIONS: NONE</p>
<p>LANGUAGE: ENGLISH / NATS</p><p>DATELINE: 09 DECEMBER 2026, NEW YORK CITY / FILE</p>
<p>View more</p><p>Shotlist</p><p>1. Wide shot, Security Council</p>
<p>2. SOUNDBITE (English) Graciela Gatti Santana, Judge / President, International Residual Mechanism for Criminal Tribunals (IRMCT): “The Mechanism requires a Security Council resolution to enact this transformation.”</p>
<p>3. SOUNDBITE (French) Someone Else, Envoy: “Bonjour à tous.”</p>
</body></html>`;

describe("UNifeed", () => {
  it("lists stories once, with their length, and leaves out pictures alone", () => {
    const l = parseList(LIST);
    expect(l).toEqual([
      { id: "d3701648", title: "UN / CRIMINAL TRIBUNAL", seconds: 126 },
      { id: "d3699903", title: "ABU DHABI / UN WATER CONFERENCE BROLL", seconds: 186 },
    ]);
    expect(isWorthy(l[0]?.title ?? "")).toBe(true);
    expect(isWorthy(l[1]?.title ?? "")).toBe(false);
    expect(assetUrl("d3701648")).toBe("https://media.un.org/unifeed/en/asset/d370/d3701648");
    expect(clockSeconds("00:05:37")).toBe(337);
  });

  it("reads a story's file, terms, day and soundbites", () => {
    const s = parseStory(STORY);
    expect(s.title).toBe("UN / CRIMINAL TRIBUNAL");
    expect(s.media).toContain("unifeed261209d_H264.mp4");
    expect(s.seconds).toBe(126);
    expect(s.restrictions).toBe("NONE");
    expect(datelineDay(s.dateline)).toBe("2026-12-09");
    expect(s.soundbites.map((b) => b.language)).toEqual(["English", "French"]);
    expect(s.soundbites[0]?.who).toMatch(/^Graciela Gatti Santana, Judge/);
    expect(usable(s)).toBeNull();
    expect(usable({ ...s, restrictions: "NO ACCESS CANADA" })).toMatch(/Restrictions/);
    expect(usable({ ...s, soundbites: s.soundbites.slice(1) })).toMatch(/English/);
  });

  it("turns Whisper's words into lines and names the speakers the shotlist names", () => {
    const words =
      "Good morning. The Mechanism requires a Security Council resolution to enact this transformation."
        .split(" ")
        .map((word, i) => ({ word, start: i * 0.4, end: i * 0.4 + 0.3 }));
    const starts = speakerStarts(words, parseStory(STORY).soundbites);
    expect([...starts]).toEqual([[2, "Graciela Gatti Santana"]]);
    const cues = wordsToCues(words, starts);
    expect(cues[0]?.text).toBe("Good morning.");
    expect(cues[1]?.text).toMatch(/^>> Graciela Gatti Santana: The Mechanism requires/);
    expect(cues[1]?.t).toBeCloseTo(0.8);
  });

  it("is held to the bar outside the House, filed under the United Nations", () => {
    expect(isHouse("unifeed", "UN / CRIMINAL TRIBUNAL")).toBe(false);
    expect(sourceName("unifeed")).toBe("United Nations");
    expect(settingOf("unifeed", "UN / SUDAN UPDATE")).toMatch(/UNifeed story/);
    expect(
      roomsOf({
        source: "unifeed",
        source_title: "UN / SUDAN",
        segments: null,
        source_id: "unifeed:d1",
      }),
    ).toEqual(["un"]);
    expect(
      storyTouches("Fighting in Sudan and Stellantis", {
        record: [{ term: "Stellantis", routes: [] }] as never,
        news: ["Sudan", "Gaza"],
      }),
    ).toEqual(["Stellantis", "Sudan"]);
  });
});

describe("Whisper's loops", () => {
  it("drops a line said again and again, and a phrase said twice in one line", async () => {
    const { dropRepeats } = await import("../src/clips/unifeed");
    const line = "And so this is a completely different view from day one.";
    const out = dropRepeats([
      { t: 1, end: 2, text: "We have had that view from day one." },
      { t: 3, end: 4, text: line },
      { t: 3, end: 4, text: line },
      { t: 3, end: 5, text: line },
      {
        t: 6,
        end: 7,
        text: "And so this is a completely different view from day one, and so this is a completely different view from day one.",
      },
      { t: 8, end: 9, text: "Thank you very much." },
      { t: 8, end: 9, text: "Thank you very much." },
    ]);
    expect(out.map((c) => c.text)).toEqual([
      "We have had that view from day one.",
      line,
      "Thank you very much.",
    ]);
    expect(out[1]?.end).toBe(7);
  });

  it("says once a phrase looped inside one line", async () => {
    const { loopsOnce } = await import("../src/clips/unifeed");
    const loop = `is deregulation, and I'm going to go ahead and ${"I'm going to go ahead and ".repeat(60)}you pick up on it.`;
    expect(loopsOnce(loop)).toBe(
      "is deregulation, and I'm going to go ahead and you pick up on it.",
    );
    expect(loopsOnce("Thank you very much. Thank you very much. Thank you very much.")).toBe(
      "Thank you very much.",
    );
    // Said twice is speech, not a loop.
    expect(loopsOnce("We know, we know it. It is very very good.")).toBe(
      "We know, we know it. It is very very good.",
    );
  });
});
