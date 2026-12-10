import { describe, expect, it } from "vitest";
import { footageRows, ftsQuery, onceEach, stretchFor } from "../src/clips/library";
import { renderFootageLibrary } from "../src/site/pages/clips-library";

const cues = [
  { t: 10, end: 14, text: ">> Hon. Tony Loffreda: The bank has not said what the rate will do." },
  { t: 14, end: 20, text: "We are asking for the figures today." },
  { t: 21, end: 25, text: ">> The Chair: Thank you." },
  {
    t: 26,
    end: 31,
    text: ">> Senator Burey: Stellantis took the money and the jobs went to Illinois.",
  },
];

describe("the footage library", () => {
  it("keeps each sentence with its speaker and turn, and leaves out the chair", () => {
    const rows = footageRows("senvu:1", cues);
    expect(rows.map((r) => r.speaker)).toEqual(
      ["Hon. Tony Loffreda", "Hon. Tony Loffreda", "Senator Burey"].map((s) =>
        expect.stringContaining(s.split(" ").pop() ?? s),
      ),
    );
    expect(rows[0]?.text).toBe("The bank has not said what the rate will do.");
    expect(rows[0]?.turn_t0).toBe(10);
    expect(rows.some((r) => r.text === "Thank you.")).toBe(false);
    expect(rows.every((r) => r.source_id === "senvu:1")).toBe(true);
  });

  it("shows a sentence said once, once, from the Question Period recording", () => {
    const hit = (source_id: string, title: string, text: string) => ({
      source_id,
      title,
      text,
      day: "2026-12-08",
      speaker: "",
      party: "",
      t: 1,
      t_end: 2,
      turn_t0: 1,
      turn_t1: 2,
      source: "parlvu",
      page_url: null,
    });
    const rows = onceEach([
      hit("parlvu:46265", "HoC Sitting No. 181", "We will get to a deal."),
      hit("parlvu:46332", "Question Period for HoC Sitting No. 181", "We will get to a deal."),
      hit("parlvu:46265", "HoC Sitting No. 181", "Another line."),
    ]);
    expect(rows.map((r) => r.source_id)).toEqual(["parlvu:46332", "parlvu:46265"]);
  });

  it("reads a search as words and phrases only", () => {
    expect(ftsQuery('Stellantis "battery plant"')).toBe('"Stellantis" "battery plant"');
    expect(ftsQuery("rate OR NEAR(* -")).toBe('"rate" "OR" "NEAR"');
    expect(ftsQuery("  ")).toBeNull();
  });

  it("cuts a short turn whole, and a long one around the sentence", () => {
    expect(stretchFor({ t: 40, t_end: 45, turn_t0: 30, turn_t1: 90 })).toEqual({
      from: 30,
      to: 90,
    });
    const long = stretchFor({ t: 400, t_end: 406, turn_t0: 100, turn_t1: 900 });
    expect(long.from).toBe(395);
    expect(long.to - long.from).toBeLessThanOrEqual(115);
    expect(long.to).toBeGreaterThan(406);
  });

  it("shows each hit with who, where, when, and a button to cut it", () => {
    const html = renderFootageLibrary({
      q: "Stellantis",
      hits: [
        {
          source_id: "senvu:1",
          text: "Stellantis took the money.",
          speaker: "Senator Burey",
          party: "",
          t: 26,
          t_end: 31,
          turn_t0: 26,
          turn_t1: 60,
          title: "Senate sitting No. 40",
          day: "2026-12-09",
          source: "senvu",
          page_url: "https://senparlvu.parl.gc.ca/x",
        },
      ],
      size: { lines: 1200, recordings: 12 },
      flash: {},
    });
    expect(html).toContain("1,200 sentences from 12 recordings");
    expect(html).toContain("Senator Burey");
    expect(html).toContain("the Senate".replace(/^t/, "T"));
    expect(html).toContain("9 December 2026, at 0:26");
    expect(html).toContain('name="from" value="26"');
    expect(html).toContain("Cut this, 0:34");
  });
});
