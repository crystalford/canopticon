import { describe, expect, it } from "vitest";
import { EDITS } from "../src/clips/edits-state";
import { editsCard } from "../src/site/pages/clips-admin";

describe("automatic edits", () => {
  it("lists every edit the checks can start, each with a plain sentence", () => {
    expect(EDITS.map((e) => e.key).sort()).toEqual([
      "across",
      "roundup",
      "supercut",
      "thennow",
      "week",
    ]);
    for (const e of EDITS) expect(e.what.length).toBeGreaterThan(30);
  });
  it("draws a switch for each, saying what is on", () => {
    const html = editsCard(EDITS.map((e) => ({ ...e, on: e.key !== "week" })));
    expect(html).toContain("4 of 5 on");
    expect(html).toContain('action="/op/admin/clips/edits/toggle"');
    expect(html.match(/role="switch"/g)?.length).toBe(5);
    expect(html).toContain('aria-checked="false"');
  });
  it("draws nothing without the list", () => {
    expect(editsCard(undefined)).toBe("");
  });
});
