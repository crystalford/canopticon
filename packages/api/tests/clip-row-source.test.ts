import { describe, expect, it } from "vitest";
import { sourceLabel, sourceTags } from "../src/site/pages/clips-admin";

const base = { id: "a", source_id: "cpac:x", reasons: "", segments: null } as never;

describe("a clip row names its source (2026-12-13)", () => {
  it("shows the source's logo and short name", () => {
    const html = sourceTags({
      ...(base as object),
      source: "cpac",
      source_title: "PM Carney and Indian PM Modi Deliver Joint Statements",
    } as never);
    expect(html).toContain('src="/sources/logo/cpac.png"');
    expect(html).toContain(">CPAC</span>");
  });

  it("names the House, a committee, and every recording a joined cut draws on", () => {
    expect(sourceLabel("house")).toBe("House of Commons");
    expect(sourceLabel("senate")).toBe("Senate");
    expect(sourceLabel("cbc")).toBe("CBC News");
    const html = sourceTags({
      ...(base as object),
      source: "parlvu",
      source_id: "parlvu:1",
      source_title: "Question Period for HoC Sitting No. 180",
      segments: JSON.stringify([{ source: "parlvu:1" }, { source: "senvu:2" }]),
    } as never);
    expect(html).toContain("House of Commons");
    expect(html).toContain("Senate");
    const committee = sourceTags({
      ...(base as object),
      source: "parlvu",
      source_id: "parlvu:3",
      source_title: "FINA - Finance",
    } as never);
    expect(committee).toMatch(/Commons .* committee|FINA/);
  });
});
