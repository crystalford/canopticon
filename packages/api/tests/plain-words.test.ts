// Plain words in place of leftover colours (2026-12-02): fields carry no
// colours of their own anywhere, and the links at the end of a piece are
// links, not green pills.

import { describe, expect, it } from "vitest";
import app from "../src/index";
import { SITE_CSS } from "../src/site/styles";

const env = { LOG_LEVEL: "error" } as never;
const text = async (path: string) =>
  (await app.fetch(new Request(`http://test${path}`), env)).text();

// A theory's grades (Strong, Moderate, Proposed) keep their colours: there
// the colour is the meaning.
describe("no colour-coded fields or pills on public pages", () => {
  it.each([
    "/follow",
    "/search?q=lithium",
    "/topics/health",
    "/papers/false-quiet",
    "/articles/pay-on-proof",
  ])("%s sets no pill or chip in a colour of its own", async (path) => {
    const html = await text(path);
    expect(html).not.toMatch(/class="(?:pill|tpill|facet)[^"]*" style="[^"]*background:#/);
    expect(html).not.toMatch(/class="f-box" style=/);
  });

  it("names a field on Follow in plain words, with one colour for every box", async () => {
    const html = await text("/follow");
    expect(html).toContain('<span class="f-tn">Health</span>');
    expect(SITE_CSS).toContain(
      ".f-topic input:checked + .f-box, .f-topics:has([data-everything]:checked) .f-box { background: var(--cobalt);",
    );
  });

  it("sets the links at the end of a piece as links", () => {
    expect(SITE_CSS).toMatch(
      /\.based a, \.src-pill \{[^}]*background: none;[^}]*text-decoration: underline;/,
    );
  });
});
