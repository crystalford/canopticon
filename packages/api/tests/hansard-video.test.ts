import { describe, expect, it } from "vitest";
import {
  isCaps,
  lexiconOf,
  locateIntervention,
  questionPeriodEvent,
  recase,
  sentenceCase,
  turnStart,
} from "../src/clips/hansard-video";
import type { Cue } from "../src/clips/parlvu";

describe("a Hansard answer's video", () => {
  it("picks the sitting's Question Period recording, else the whole sitting", () => {
    const ev = [
      { id: "1", date: "20220301", title: "HoC Sitting No. 38", status: "" },
      { id: "2", date: "20220301", title: "Question Period for HoC Sitting No. 38", status: "" },
      { id: "3", date: "20220301", title: "FINA Meeting No. 12", status: "" },
    ];
    expect(questionPeriodEvent(ev, 38)?.id).toBe("2");
    expect(questionPeriodEvent(ev.slice(0, 1), 38)?.id).toBe("1");
    expect(questionPeriodEvent(ev, 39)).toBeNull();
  });

  it("sets captions in capitals back in ordinary case with the record's spelling", () => {
    const lex = lexiconOf(
      [
        "We stand with Ukraine. The people of Ukraine, and Ukraine again. The Minister of Public Safety spoke about safety and safety again.",
      ],
      ["Justin Trudeau"],
    );
    expect(lex.get("ukraine")).toBe("Ukraine");
    expect(lex.has("safety")).toBe(false);
    expect(
      sentenceCase("RT. HON. JUSTIN TRUDEAU: I THINK UKRAINE IS SAFE. AND CANADA", lex, true),
    ).toBe("Rt. Hon. Justin Trudeau: I think Ukraine is safe. And Canada");
    const cues: Cue[] = [
      { t: 0, end: 2, text: "MR. SPEAKER, THE PEOPLE OF" },
      { t: 2, end: 4, text: "UKRAINE NEED HELP." },
      { t: 4, end: 6, text: "WILL THE GOVERNMENT ACT?" },
    ];
    expect(
      isCaps([...cues, ...cues, ...cues, ...cues, ...cues, ...cues, ...cues, ...cues, ...cues]),
    ).toBe(true);
    expect(recase(cues, lex).map((c) => c.text)).toEqual([
      "Mr. Speaker, the people of",
      "Ukraine need help.",
      "Will the government act?",
    ]);
  });

  it("finds an intervention among the captions near its clock time", () => {
    const filler = Array.from({ length: 60 }, (_, i) => ({
      t: i * 3,
      end: i * 3 + 3,
      text: "the member opposite should answer for the record today",
    }));
    const said: Cue[] = [
      { t: 400, end: 403, text: ">> Mr. Speaker, Russia's unprovoked attack on" },
      { t: 403, end: 406, text: "Ukraine is a direct challenge to democracy." },
      { t: 406, end: 409, text: "That is why sanctions were imposed on oligarchs" },
      { t: 409, end: 412, text: "and banks, and we will keep standing with Ukrainians." },
      { t: 412, end: 415, text: ">> The Speaker: The honourable member." },
    ];
    const text =
      "Mr. Speaker, Russia's egregious and unprovoked attack on Ukraine is a direct challenge to democracy. That is why sanctions were imposed on oligarchs and banks, and we will keep standing with Ukrainians.";
    // The recording starts at 14:00:00; the clock mark says 14:05.
    const at = locateIntervention([...filler, ...said], 14 * 3600, { clock: "14:05", text });
    expect(at).not.toBeNull();
    expect(at?.from).toBeGreaterThan(395);
    expect(at?.from).toBeLessThan(402);
    expect(at?.to).toBeGreaterThan(410);
    expect(at?.to).toBeLessThan(416);
    expect(locateIntervention(filler, 14 * 3600, { clock: "14:05", text })).toBeNull();
  });

  it("starts on the turn, not on a stray word from the answer before", () => {
    const cues: Cue[] = [
      { t: 380, end: 384, text: ">> Rt. Hon. Justin Trudeau: we will keep working" },
      { t: 384, end: 388, text: "to bring inflation down, yes." },
      { t: 388, end: 392, text: ">> The Speaker: The honourable leader of the opposition." },
      { t: 392, end: 396, text: "Mr. Speaker, inflation is up and rates" },
      { t: 396, end: 400, text: "are crushing families with mortgages they cannot renew." },
      {
        t: 400,
        end: 404,
        text: "When will the Prime Minister stop the deficits that drive inflation?",
      },
    ];
    const text =
      "Mr. Speaker, inflation is up and rates are crushing families with mortgages they cannot renew. When will the Prime Minister stop the deficits that drive inflation?";
    const at = locateIntervention(cues, 14 * 3600, { clock: "14:05", text });
    expect(at?.from).toBeGreaterThanOrEqual(391);
    expect(at?.from).toBeLessThan(393);
    expect(turnStart(cues, 393)).toBe(392);
  });
});
