import { describe, expect, it } from "vitest";
import { PLAIN_JS } from "../src/clips/plain-speech";

const { written, breaths } = new Function(`${PLAIN_JS};return {written,breaths}`)() as {
  written: (s: string) => string[];
  breaths: (s: string) => Array<{ t: string; end: boolean }>;
};
const FORD =
  "Why go back to 2020? In 2024 it was 98. Last year it was 52. This year it's 59. So it's up seven from last year, and it's down a lot from the year before that. Count from 2020 and you'd think it had been climbing the whole way.";

const TALKED =
  "So why is he comparing it to 2020? There are five years in between that he doesn't mention. In 2024 there were 98 home invasions in Peel. Then last year that went down to 52, so it was almost cut in half, and this year it's up a little, to 59.";

describe("a line he reads aloud", () => {
  it("says nothing about one written the way he talks", () => {
    expect(written(TALKED)).toEqual([]);
    expect(
      written(
        "Life in prison is already the maximum for breaking into somebody's home in Canada. It's in the Criminal Code now, section 348. So on that part, what he's asking for is a new name for the charge.",
      ),
    ).toEqual([]);
  });
  it.each([
    ["Furthermore, the number fell.", "“Furthermore”"],
    ["At the end of the day it's 59.", "wrap-up"],
    ["Here’s the thing. It was 98.", "hook"],
    ["Experts say it will fall.", "Name them"],
    ["It's not just a number, it's a pattern.", "second half"],
    ["This is not only about crime but about votes.", "second half"],
    ["He cut the budget, highlighting a wider trend.", "Cut it"],
  ])("%s", (s, said) => {
    expect(written(s).join(" ")).toContain(said);
  });
  it("catches a line squeezed until only the clever part is left", () => {
    expect(written(FORD).join(" ")).toContain("short sentences in a row");
    expect(written(FORD).join(" ")).toContain("Say what 98 is a count of.");
    expect(
      written("I looked at the numbers, and they don’t say what he says they say.").join(" "),
    ).toContain("hard to follow out loud");
  });
  it("counts the words of a sentence too long to say", () => {
    expect(written(`${"word ".repeat(46)}.`).join(" ")).toContain("One sentence is");
  });
  it("breaks where a breath goes, and loses no word", () => {
    for (const s of [
      FORD,
      "One.",
      "",
      "He said 1,200 people came, and then they all went home again without a word.",
    ]) {
      const b = breaths(s);
      expect(b.map((x) => x.t).join(" ")).toBe(s);
      for (const x of b) expect(x.t.split(" ").length).toBeLessThanOrEqual(9);
    }
    expect(breaths(FORD).slice(0, 3)).toEqual([
      { t: "Why go back to 2020?", end: true },
      { t: "In 2024 it was 98.", end: true },
      { t: "Last year it was 52.", end: true },
    ]);
  });
});
