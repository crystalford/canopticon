import { describe, expect, it } from "vitest";
import { hotIn, subjectWords, surnameOf, timingFor, timingOf } from "../src/clips/timing";

const heads = [
  "Ford says Toronto should not raise property taxes again",
  "Carney launches national intelligence strategy",
  "Bank of Canada raises its rate to 2.75%",
];

describe("the timing score", () => {
  it("finds who and what a cut is about", () => {
    expect(surnameOf("Ford tells Toronto council to stop raising taxes", null)).toBe("Ford");
    expect(
      surnameOf("Every question on the plant", "Pierre Poilievre (Battle River—Crowfoot)"),
    ).toBe("Poilievre");
    expect(surnameOf("The day in the Senate", "Minister of Industry")).toBeNull();
    expect(
      subjectWords("Toronto taxes", "Ford tells Toronto council to stop raising taxes", "Ford"),
    ).toEqual(["toronto", "taxes", "council", "stop"]);
  });

  it("counts today's headlines on the same subject", () => {
    expect(hotIn(["toronto", "taxes", "council"], heads)).toBe(1);
    expect(hotIn(["fisheries", "quota"], heads)).toBe(0);
  });

  it("adds two for a hot subject nobody has quoted, one for few, none for many or cold", () => {
    expect(timingOf(1, 0, "Ford").points).toBe(2);
    expect(timingOf(1, 2, "Ford").points).toBe(1);
    expect(timingOf(3, 9, "Ford").points).toBe(0);
    expect(timingOf(0, 0, "Ford").points).toBe(0);
    expect(timingOf(1, 0, "Ford").why).toContain("no story today quotes Ford");
  });

  it("asks today's news for the speaker on the subject", async () => {
    const seen: string[] = [];
    const f = (async (u: string) => {
      seen.push(String(u));
      return new Response("<rss><item></item></rss>");
    }) as unknown as typeof fetch;
    const t = await timingFor(
      {
        headline: "Ford tells Toronto council to stop raising taxes",
        story: "Toronto taxes",
        speaker: null,
      },
      heads,
      f,
    );
    expect(seen[0]).toContain("Ford%20toronto%20taxes%20when%3A1d");
    expect(t.points).toBe(1);
  });
});
