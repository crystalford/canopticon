import { describe, expect, it } from "vitest";
import type { Figures } from "../src/site/content/store";
import { evidenceHtml, evidenceMarkdown, withFigures } from "../src/site/pages/figure";

// What it is good for (2026-11-29): each outcome rated by verdict and by how
// sure anyone can be, with what limits the research, and the limits counted.
const f: Figures = {
  evidence_title: "What it is good for",
  evidence_after: "What has been shown",
  evidence: [
    {
      outcome: "Anaemia",
      verdict: "helps",
      certainty: "low",
      finding: "Haemoglobin up",
      studies: "4 trials",
      limits: ["small", "one group"],
      refs: "5,record",
    },
    {
      outcome: "COVID-19",
      verdict: "none",
      certainty: "moderate",
      finding: "No difference",
      studies: "2 trials",
      limits: ["small"],
      refs: "record",
    },
    {
      outcome: "Sepsis",
      verdict: "harm",
      certainty: "moderate",
      finding: "More deaths",
      studies: "1 trial",
      limits: [],
      refs: "",
    },
  ],
};

describe("evidence grid", () => {
  const html = evidenceHtml(f);

  it("groups outcomes by verdict, what works first", () => {
    const helps = html.indexOf("ev-helps");
    const none = html.indexOf("ev-none");
    const harm = html.indexOf("ev-harm");
    expect(helps).toBeGreaterThan(0);
    expect(none).toBeGreaterThan(helps);
    expect(harm).toBeGreaterThan(none);
    expect(html).not.toContain("ev-might");
  });

  it("shows how sure as dots out of four, and its word", () => {
    const row = html.slice(html.indexOf("Anaemia"), html.indexOf("COVID-19"));
    expect(row.match(/<i class="on">/g)?.length).toBe(2);
    expect(row).toContain('<span>Low<span class="ev-cw"> certainty</span></span>');
    expect(html).toContain('<span class="ev-b ev-b-helps">Helps</span>');
  });

  it("names the limits and counts them over the rows", () => {
    expect(html).toContain('<span class="ev-chip">Small trials</span>');
    expect(html).toContain("What holds the evidence back");
    expect(html).toMatch(/Small trials<\/span>[\s\S]*?2 of 3/);
    expect(html).toMatch(/One research group<\/span>[\s\S]*?1 of 3/);
  });

  it("links numbered sources but not the record", () => {
    expect(html).toContain("[5]");
    expect(html).not.toContain("[record]");
  });

  it("is placed after the first paragraph of the named section", () => {
    const body = "<h2>What has been shown</h2><p>First.</p><p>Second.</p>";
    const out = withFigures(body, f);
    expect(out.indexOf('class="ev"')).toBeGreaterThan(out.indexOf("First."));
    expect(out.indexOf('class="ev"')).toBeLessThan(out.indexOf("Second."));
  });

  it("has a Markdown twin", () => {
    const md = evidenceMarkdown(f).join("\n");
    expect(md).toContain(
      "| Anaemia: Haemoglobin up | Helps | low | 4 trials | Small trials, One research group |",
    );
  });
});
