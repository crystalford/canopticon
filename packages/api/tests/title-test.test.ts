import { describe, expect, it } from "vitest";
import { halves, quoteTitleOf, titleStyle, titleWords } from "../src/clips/title-test";

const text =
  "Mr. Speaker, the IRGC is a terrorist organization. Kick them out of the country. Secondly, freeze their assets.";

describe("quote titles", () => {
  it("keeps a quote title whose words are in the cut", () => {
    expect(quoteTitleOf('Poilievre: "Kick them out of the country."', text)).toBe(
      'Poilievre: "Kick them out of the country."',
    );
    expect(quoteTitleOf("Poilievre: “the IRGC is a terrorist organization”", text)).toBe(
      'Poilievre: "the IRGC is a terrorist organization"',
    );
  });
  it("refuses words not said, a missing name, or too short", () => {
    expect(quoteTitleOf('Poilievre: "Throw them all out now."', text)).toBeNull();
    expect(quoteTitleOf('"Kick them out of the country."', text)).toBeNull();
    expect(quoteTitleOf('Poilievre: "Kick them"', text)).toBeNull();
    expect(quoteTitleOf("", text)).toBeNull();
  });
  it("splits clips with a quote title in half by id; without one, summary", () => {
    expect(titleStyle({ id: "aaaaaaaaaaaaaaa1", title_quote: 'A: "x y z"' })).toBe("quote");
    expect(titleStyle({ id: "aaaaaaaaaaaaaaa2", title_quote: 'A: "x y z"' })).toBe("summary");
    expect(titleStyle({ id: "aaaaaaaaaaaaaaa1", title_quote: null })).toBe("summary");
  });
  it("sets the halves side by side", () => {
    const h = halves([
      { style: "quote", views: 400 },
      { style: "quote", views: 10 },
      { style: "quote", views: 900 },
      { style: "summary", views: 300 },
    ]);
    expect(h[0]).toMatchObject({ style: "quote", n: 3, median: 400, flat: 1 });
    expect(titleWords(h)).toContain("Too few to tell yet");
  });
});
