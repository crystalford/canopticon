// Follow in the top bar, and the not-found page (2026-12-02).

import { describe, expect, it } from "vitest";
import app from "../src/index";

const env = { LOG_LEVEL: "error" } as never;
const get = (path: string) => app.fetch(new Request(`http://test${path}`), env);

describe("the top bar", () => {
  it.each(["/", "/theories", "/articles/pay-on-proof", "/library", "/about"])(
    "%s carries Follow beside Search",
    async (path) => {
      const html = await (await get(path)).text();
      const header = html.slice(html.indexOf('<header class="hd-in">'), html.indexOf("</header>"));
      expect(header).toContain('<a href="/follow" class="hd-follow">Follow</a>');
      expect(header.indexOf("hd-search")).toBeLessThan(header.indexOf("hd-follow"));
    },
  );

  it("marks Follow as the current page on /follow", async () => {
    const html = await (await get("/follow")).text();
    expect(html).toContain('<a href="/follow" class="hd-follow" aria-current="page">Follow</a>');
  });
});

describe("the not-found page", () => {
  it("answers 404 with a search for the words in the address, the sections and the newest pieces", async () => {
    const res = await get("/articles/lithium-and-memory");
    expect(res.status).toBe(404);
    const html = await res.text();
    expect(html).toContain("Page not found");
    expect(html).toContain('name="q" value="lithium and memory"');
    for (const href of ["/library", "/theories", "/essays", "/research", "/methods", "/news"])
      expect(html).toContain(`<a href="${href}" class="btn">`);
    expect(html).toContain(">Newest</h2>");
    expect(html).toContain('content="noindex');
    expect(html).not.toContain("rebuilt");
  });
});
