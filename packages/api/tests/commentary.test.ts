import { describe, expect, it } from "vitest";
import { wordCues } from "../src/clips/commentary";

describe("what he said, as captions", () => {
  it("makes caption lines from his words, ending at pauses and sentences", () => {
    const w = (word: string, start: number) => ({ word, start, end: start + 0.3 });
    const c = wordCues([
      w("The", 0),
      w("accounts", 0.3),
      w("show", 0.6),
      w("this.", 0.9),
      w("Then", 2.5),
      w("more", 2.8),
    ]);
    expect(c.map((x) => x.text)).toEqual(["The accounts show this.", "Then more"]);
  });
});
