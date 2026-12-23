// List pages on a phone (2026-12-22): an intro keeps its first sentence and
// leaves the rest out, so the first piece comes sooner. Nothing is cut inside
// a sentence or a tag, and the whole intro is in the page either way.

import { describe, expect, it } from "vitest";
import { dekParts } from "../src/site/layout";
import { SITE_CSS } from "../src/site/styles";

describe("an index page's intro", () => {
  it("marks everything after its first sentence", () => {
    const out = dekParts(
      "The author's own arguments, short and long. Some take a few minutes to read. Seven are a series.",
    );
    expect(out).toBe(
      'The author\'s own arguments, short and long.<span class="ph-d2"> Some take a few minutes to read. Seven are a series.</span>',
    );
  });

  it("leaves a one-sentence intro as it is", () => {
    const one = "Everything on the site: the theories, the essays and the research they stand on.";
    expect(dekParts(one)).toBe(one);
  });

  it("never splits inside a link", () => {
    const out = dekParts(
      'Clips from Parliament and other public recordings, <a href="/said">Search what was said. Find who</a> said something. And more here.',
    );
    expect(out).toContain('</a> said something.<span class="ph-d2"> And more here.</span>');
  });

  it("is hidden only on a phone", () => {
    const phone = SITE_CSS.slice(SITE_CSS.lastIndexOf("Lists on a phone"));
    expect(phone).toContain(".ph-d2 { display: none; }");
    expect(SITE_CSS.slice(0, SITE_CSS.lastIndexOf("Lists on a phone"))).not.toContain(".ph-d2");
  });
});
