import { describe, expect, it } from "vitest";
import {
  isSubstack,
  noteText,
  noteTop,
  piecesOf,
  plainLine,
  sentencesUpTo,
} from "../src/clips/substack";
import { allArticles } from "../src/site/content/store";

describe("Substack Notes", () => {
  it("knows a Substack channel by its service", () => {
    expect(isSubstack({ id: "1", name: "x", service: "substack" } as never)).toBe(true);
    expect(isSubstack({ id: "1", name: "x", service: "tiktok" } as never)).toBe(false);
  });

  it("takes the top of a piece, plain, cut at a paragraph", () => {
    const body =
      "First paragraph says what happened [1], with a [link](/x) and **bold**.\n\nSecond paragraph.\n\n## Point one\nBody.";
    expect(noteTop(body)).toBe(
      "First paragraph says what happened, with a link and bold.\n\nSecond paragraph.",
    );
    expect(noteTop(body, 70)).toBe("First paragraph says what happened, with a link and bold.");
  });

  it("writes a Note: what was said, the piece's opening, one address", () => {
    const t = noteText(
      {
        id: "abc123",
        headline: "Joly on the $831 million",
        dek: "Joly says **$831 million** is on the table [2].",
      },
      {
        slug: "a-piece",
        title: "A piece",
        body: "The top says what was found. More of it.\n\nSecond.\n\n## One\nx",
      },
      new Date("2026-12-11T20:00:00Z"),
    );
    expect(t).toBe(
      "Joly says $831 million is on the table.\n\nThe top says what was found. More of it.\n\nMore: https://canopticon.com/articles/a-piece",
    );
    expect(t.match(/https?:\/\//g)).toHaveLength(1);
  });

  it("leads with the piece's newest update when it is recent", () => {
    const piece = {
      slug: "p",
      title: "P",
      body: "The old state of things.\n\n## One\nx",
      updates: [
        { date: "2026-12-01", text: "An older update." },
        {
          date: "2026-12-11",
          text: "On 11 December the sale was dropped ([release](https://x.example)).",
        },
      ],
    };
    const now = new Date("2026-12-12T14:00:00Z");
    expect(noteText({ id: "c", headline: "H", dek: "Said." }, piece, now)).toContain(
      "On 11 December the sale was dropped (release).",
    );
    expect(noteText({ id: "c", headline: "H", dek: "Said." }, piece, now)).not.toContain(
      "old state",
    );
    // A month on, the opening leads again.
    expect(noteText({ id: "c", headline: "H" }, piece, new Date("2027-01-20T14:00:00Z"))).toBe(
      "H\n\nThe old state of things.\n\nMore: https://canopticon.com/articles/p",
    );
  });

  it("keeps whole sentences up to the limit", () => {
    expect(sentencesUpTo("One. Two two. Three three three.", 14)).toBe("One. Two two.");
    expect(sentencesUpTo("short", 14)).toBe("short");
    expect(plainLine("A [link](/x), **bold** and a ref [1, 2].")).toBe("A link, bold and a ref.");
  });

  it("finds a clip's live pieces from its related list, articles only", () => {
    const a = allArticles().find((x) => !x.withdrawn);
    if (!a) throw new Error("no article");
    const related = JSON.stringify([
      { route: `/articles/${a.slug}`, title: a.title },
      { route: "/theories/the-open-seam", title: "x" },
      { route: "/articles/no-such-piece", title: "y" },
    ]);
    expect(piecesOf(related).map((p) => p.slug)).toEqual([a.slug]);
    expect(piecesOf(null)).toEqual([]);
  });
  it("writes a Note for a clip with no piece behind it, pointing at the clip's page", () => {
    const t = noteText(
      {
        id: "abc",
        headline: "H",
        dek: "What was said.",
        background: "Why it matters. More detail here.",
      },
      null,
    );
    expect(t).toBe(
      "What was said.\n\nWhy it matters. More detail here.\n\nMore: https://canopticon.com/clips/abc",
    );
  });
});
