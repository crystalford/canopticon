// Stale marks (2026-12-03): a piece that quotes, links or rests on a research
// document is listed for a re-check when that document changes after the
// piece was last checked against it (content/checked-sources.json).

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { docHash, sourceDeps, staleMarks } from "../scripts/build-content.mjs";
import { staleMarks as storeStale } from "../src/site/content/store";
import { staleCard } from "../src/site/pages/admin";

const research = {
  a: { title: "Report A", body: "The first copy." },
  b: { title: "Report B", body: "Unchanged." },
};

describe("which documents a piece depends on", () => {
  it("finds quotes, pull quotes, document links and based_on", () => {
    const piece = {
      body: 'x <q doc="a" section="s">y</q> [see](doc:b) <figure data-kind="pull" doc="c">\n"z"\n</figure>',
      based_on: [{ id: "d", label: "D" }],
    };
    expect(sourceDeps(piece)).toEqual(["a", "b", "c", "d"]);
  });
});

describe("stale marks", () => {
  const pieces = [
    {
      route: "/articles/p",
      title: "P",
      piece: { body: '<q doc="a">x</q>', based_on: [{ id: "b" }] },
    },
  ];
  it("lists nothing when every document matches its record", () => {
    const record = { "/articles/p": { a: docHash("The first copy."), b: docHash("Unchanged.") } };
    expect(staleMarks(pieces, research, record)).toEqual({ stale: [], unrecorded: [] });
  });
  it("lists a piece whose document changed, naming only the changed one", () => {
    const record = { "/articles/p": { a: docHash("An older copy."), b: docHash("Unchanged.") } };
    expect(staleMarks(pieces, research, record).stale).toEqual([
      { route: "/articles/p", title: "P", docs: [{ id: "a", title: "Report A" }] },
    ]);
  });
  it("reports a piece with sources and no record", () => {
    expect(staleMarks(pieces, research, {}).unrecorded).toEqual(["/articles/p"]);
  });
  it("draws an Admin card only when something is stale", () => {
    expect(staleCard([])).toBe("");
    const html = staleCard([
      { route: "/articles/p", title: "P", docs: [{ id: "a", title: "Report A" }] },
    ]);
    expect(html).toContain("Sources changed");
    expect(html).toContain('href="/articles/p"');
    expect(html).toContain("Report A");
  });
});

describe("the record on disk", () => {
  it("covers today's content with nothing stale", () => {
    const record = JSON.parse(
      readFileSync(join(__dirname, "..", "content", "checked-sources.json"), "utf8"),
    );
    expect(Object.keys(record).length).toBeGreaterThan(30);
    expect(storeStale()).toEqual([]);
  });
});
