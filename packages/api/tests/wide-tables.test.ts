// Wide tables and reference lists (2026-12-02): a table of five or more
// columns takes the side column's width on a wide screen, and the numbered
// list under Sources is set as a reference list.

import { describe, expect, it } from "vitest";
import app from "../src/index";
import { articleHtml } from "../src/site/md";
import { SITE_JS } from "../src/site/script";
import { SITE_CSS } from "../src/site/styles";

const env = { LOG_LEVEL: "error" } as never;
const text = async (path: string) =>
  (await app.fetch(new Request(`http://test${path}`), env)).text();
const md = (src: string) => articleHtml(src, { docTitle: () => null }).html;

describe("tables", () => {
  it("marks a table of five or more columns wide, and leaves a narrower one", () => {
    const row = (n: number) => `| ${Array.from({ length: n }, (_, i) => `c${i}`).join(" | ")} |`;
    const sep = (n: number) => `| ${Array.from({ length: n }, () => "---").join(" | ")} |`;
    expect(md([row(5), sep(5), row(5)].join("\n"))).toContain('<figure class="tbl wide">');
    expect(md([row(4), sep(4), row(4)].join("\n"))).toContain('<figure class="tbl">');
  });

  it("keeps the download link and the anchor on a wide table", async () => {
    const html = await text("/articles/budget-2026-numbers-side-by-side");
    expect(html).toMatch(/<figure class="tbl wide" id="table-\d+">/);
    expect((html.match(/class="tbl-dl"/g) ?? []).length).toBe(
      (html.match(/<figure class="tbl(?: wide)?" id="table-/g) ?? []).length,
    );
  });

  it("widens only where the side column is beside it, and the list steps aside", () => {
    expect(SITE_CSS).toMatch(
      /@media \(min-width: 1180px\) \{\s*\.rr > \.col \.tbl\.wide \{[^}]*width: calc\(100% \+ 72px \+ var\(--rail\)\)/,
    );
    expect(SITE_CSS).toContain(".rail-sticky.aside { opacity: 0; pointer-events: none; }");
    expect(SITE_JS).toContain(".rr .tbl.wide");
  });
});

describe("sources", () => {
  it("sets the numbered list under Sources as a reference list, and no other list", () => {
    const html = md(
      "## Steps\n\n1. One\n2. Two\n\n## Sources\n\n1. A paper. https://doi.org/10.1/x\n",
    );
    expect(html).toContain('<ol class="srcs"><li>A paper.');
    expect(html).toContain("<ol><li>One</li>");
  });

  it("does so on a live brief", async () => {
    const html = await text("/articles/stiff-fingers-in-the-morning-after-heavy-manual-work");
    expect((html.match(/<ol class="srcs">/g) ?? []).length).toBe(1);
  });
});
