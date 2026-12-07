// Read next (2026-12-02): every reading page ends with three more pieces.

import { describe, expect, it } from "vitest";
import app from "../src/index";
import { readNextItems } from "../src/site/pages/read-next";

const env = { LOG_LEVEL: "error" } as never;
const text = async (path: string) =>
  (await app.fetch(new Request(`http://test${path}`), env)).text();

describe("read next", () => {
  it.each([
    "/articles/pay-on-proof",
    "/theories/the-buried-bottleneck",
    "/methods/descend-the-bill-of-materials",
    "/proposals/set-intake-by-capacity",
    "/probes/fire-as-a-dialogue",
    "/papers/false-quiet",
    "/p/horizon-collapse-and-open-fronts",
  ])("%s ends with three cards, none of them itself", async (path) => {
    const html = await text(path);
    const row = /<section class="rnext"[\s\S]*?<\/section>/.exec(html)?.[0] ?? "";
    expect(row).toContain("Read next");
    expect((row.match(/class="ent /g) ?? row.match(/<a [^>]*class="ent[" ]/g) ?? []).length).toBe(
      3,
    );
    expect(row).not.toContain(`href="${path}"`);
  });

  it("leads with the closest relative", () => {
    const first = (route: string) => readNextItems(route)[0]?.route;
    // A theory's method, a method's theory, an essay's theory.
    expect(first("/theories/the-buried-bottleneck")).toBe("/methods/descend-the-bill-of-materials");
    expect(first("/methods/descend-the-bill-of-materials")).toBe("/theories/the-buried-bottleneck");
    expect(first("/articles/four-immigration-questions")).toBe("/theories/headcount-growth");
    // A piece that cites another in its Sources.
    expect(first("/articles/pay-on-proof")).toBe("/articles/auto-subsidies-what-canada-gets-back");
  });

  it("offers probes after a probe and the newest piece last", () => {
    for (const i of readNextItems("/probes/fire-as-a-dialogue")) expect(i.type).toBe("probe");
    const items = readNextItems("/articles/pay-on-proof");
    const newest = [...items].sort((a, b) => b.date.localeCompare(a.date))[0];
    // Two pieces can share the newest date; the last card carries that date.
    expect(items[items.length - 1]?.date).toBe(newest?.date);
  });

  it("never offers a piece twice or more than three", () => {
    const items = readNextItems("/papers/false-quiet", ["/theories/ground-blindness"]);
    expect(items.length).toBe(3);
    expect(new Set(items.map((i) => i.route)).size).toBe(3);
    expect(items[0]?.route).toBe("/theories/ground-blindness");
  });
});
