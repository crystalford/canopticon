import { describe, expect, it } from "vitest";
import { ORIGINALS, RELAYING, phraseOf } from "../src/clips/original";

describe("the original first", () => {
  it("looks for a sentence by the words in its middle", () => {
    expect(phraseOf("And let me speak directly to President Putin, quoting Article 1.")).toBe(
      '"me speak directly to president putin"',
    );
    expect(phraseOf("Thank you.")).toBeNull();
  });
  it("moves only the news outlets' cuts, and only to sources that carry events whole", () => {
    expect(RELAYING).toEqual(["cbc", "ctv", "global"]);
    for (const k of RELAYING) expect(ORIGINALS).not.toContain(k);
    expect(ORIGINALS).toContain("cpac");
    expect(ORIGINALS).toContain("pmo");
  });
});
