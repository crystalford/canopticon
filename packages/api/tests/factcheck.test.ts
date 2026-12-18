import { describe, expect, it } from "vitest";
import {
  type FactCheck,
  isMatch,
  matchesFor,
  overlapOf,
  queriesFor,
  ratingLine,
  searchClaims,
  surname,
  wordsOf,
} from "../src/clips/factcheck";
import { factChecksBlock } from "../src/site/pages/clips";
import { factcheckRow } from "../src/site/pages/settings";

const clip = {
  id: "a".repeat(16),
  speaker: "Rt. Hon. Mark Carney",
  text: "We have cut the capital gains tax and fast-tracked a trillion dollars of investment in major projects.",
  headline: "Carney on the capital gains tax and major projects",
  dek: null,
};

const claim = (text: string, claimant: string, url: string) => ({
  text,
  claimant,
  claimReview: [
    {
      publisher: { name: "FactsCan" },
      url,
      textualRating: "Misleading",
      reviewDate: "2026-02-01T00:00:00Z",
      languageCode: "en",
    },
  ],
});

describe("fact-checks", () => {
  it("names the speaker by surname", () => {
    expect(surname("Rt. Hon. Mark Carney")).toBe("Carney");
    expect(surname("Hon. Pierre Poilievre (Battle River—Crowfoot, CPC)")).toBe("Poilievre");
    expect(surname(null)).toBe(null);
  });

  it("asks about the speaker and the subject", () => {
    const q = queriesFor({ ...clip, story: "Capital gains" });
    expect(q[0]).toMatch(/^Carney capital gain/);
    expect(q.length).toBeLessThanOrEqual(2);
  });

  it("keeps only words that carry meaning", () => {
    const w = wordsOf("The government said that the capital gains tax was cut");
    expect(w.has("capital")).toBe(true);
    expect(w.has("gain")).toBe(true);
    expect(w.has("government")).toBe(false);
    expect(w.has("that")).toBe(false);
  });

  it("matches a claim about what was said, and not one that only shares a name", () => {
    const words = wordsOf(clip.text);
    expect(isMatch(overlapOf("Carney cut the capital gains tax", words), true)).toBe(true);
    expect(isMatch(overlapOf("Carney owns a home in London", words), true)).toBe(false);
    const found = matchesFor(clip, [
      claim("Carney says he cut the capital gains tax", "Mark Carney", "https://f.ca/1"),
      claim("Carney owns a home in London England", "Mark Carney", "https://f.ca/2"),
      claim(
        "A trillion dollars of investment in major projects was fast-tracked",
        "Mark Carney",
        "https://f.ca/3",
      ),
    ]);
    expect(found.map((f) => f.url).sort()).toEqual(["https://f.ca/1", "https://f.ca/3"]);
    expect(found[0]?.status).toBe("found");
  });

  it("asks Google with the key and says when the API is off", async () => {
    let asked = "";
    const ok = await searchClaims("KEY", "Carney", (async (u: string) => {
      asked = u;
      return new Response(JSON.stringify({ claims: [{ text: "x" }] }), { status: 200 });
    }) as typeof fetch);
    expect(ok.ok).toBe(true);
    expect(asked).toContain("key=KEY");
    expect(asked).toContain("languageCode=en");
    const off = await searchClaims(
      "KEY",
      "x",
      (async () => new Response("SERVICE_DISABLED", { status: 403 })) as typeof fetch,
    );
    expect(off.ok).toBe(false);
    if (!off.ok) expect(off.reason).toContain("Fact Check Tools API");
  });

  it("shows only what was chosen, as the publisher's rating", () => {
    const k: FactCheck = {
      clip_id: clip.id,
      url: "https://f.ca/1",
      claim: "Carney cut the capital gains tax",
      claimant: "Mark Carney",
      claim_date: null,
      publisher: "FactsCan",
      title: null,
      rating: "Misleading",
      review_date: "2026-02-01T00:00:00Z",
      overlap: 0.8,
      status: "shown",
    };
    expect(ratingLine(k)).toBe("FactsCan rated it: Misleading (February 1, 2026)");
    expect(factChecksBlock([])).toBe("");
    const html = factChecksBlock([k]);
    expect(html).toContain("Fact-checks by others");
    expect(html).toContain('href="https://f.ca/1"');
  });

  it("walks through getting a key and restricting it", () => {
    const html = factcheckRow(null);
    expect(html).toContain("Fact Check Tools API");
    expect(html).toContain("Restrict key");
    expect(html).toContain('action="/op/admin/factcheck/key"');
    expect(factcheckRow("…abcd")).toContain("Disconnect");
  });
});
