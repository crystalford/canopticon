import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { brandBook } from "../src/site/content/store";
import { renderBrand } from "../src/site/pages/brand";

describe("the brand book", () => {
  const book = brandBook();

  it("is in the store, newest first, every file in content/brand/files", () => {
    expect(book.entries.length).toBeGreaterThan(5);
    expect(book.lines.some((l) => l.text === "The watchtower, turned around.")).toBe(true);
    const have = new Set(readdirSync(join(__dirname, "../content/brand/files")));
    for (const e of book.entries)
      for (const f of e.files ?? []) expect(have.has(f.file)).toBe(true);
    const dates = book.entries.map((e) => e.date);
    expect([...dates].sort().reverse()).toEqual(dates);
  });

  it("draws the mark, the words by status, the timeline and the live strips", () => {
    const html = renderBrand(book, {
      covers: [],
      clips: [{ id: "abc123", headline: "Joly on Stellantis" }],
    });
    expect(html).toContain("Everything made");
    expect(html).toContain("On the banners");
    expect(html).toContain("An instrument for seeing what you live inside.");
    expect(html).toContain("/admin/brand/files/x-header-a-1500x500.png");
    expect(html).toContain('download="youtube-banner-c-2560x1440.png"');
    expect(html).toContain("/clips/abc123.jpg");
    expect(html).toContain('<details class="rw-f" id="made-banner">');
  });

  it("is copied to storage on deploy", () => {
    const wf = readFileSync(join(__dirname, "../../../.github/workflows/deploy-api.yml"), "utf8");
    expect(wf).toContain("content/brand/files");
    expect(wf).toContain("canopticon-files/brand/");
  });
});
