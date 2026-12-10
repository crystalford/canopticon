import { describe, expect, it } from "vitest";
import { isSubstack, noteText, noteTop, piecesOf } from "../src/clips/substack";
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

  it("writes a Note: headline, the top, where to watch and read", () => {
    const t = noteText(
      { id: "abc123", headline: "Joly on the $831 million" },
      { slug: "a-piece", title: "A piece", body: "The top.\n\n## One\nx" },
    );
    expect(t).toBe(
      'Joly on the $831 million\n\nThe top.\n\nThe full exchange: https://canopticon.com/clips/abc123\n\nThe piece, "A piece": https://canopticon.com/articles/a-piece',
    );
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
});
