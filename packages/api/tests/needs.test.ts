import { describe, expect, it } from "vitest";
import type { Change } from "../src/chat/store";
import type { ClipRow } from "../src/clips/data";
import type { ClipRecord } from "../src/clips/record";
import type { AdminModel, AdminPiece } from "../src/site/admin-data";
import { NEEDS_SHOWN, lookedUp, needsList, needsOf, opening } from "../src/site/needs";

const piece = (o: Partial<AdminPiece> = {}): AdminPiece => ({
  id: "p1",
  slug: "strix",
  title: "Strix and the clean aircraft fund",
  status: "working-material",
  chars: 12_000,
  head: "# Strix\n\nThe fund pays for [aircraft](https://x.y) that burn less fuel, and **one** company has asked for most of it.\n\n| a | b |\n",
  createdAt: "2026-12-27T00:00:00Z",
  publishedAt: null,
  adminStatus: "waiting",
  sortedAs: "research",
  sortedWhy: "has sources",
  topic: "",
  filename: "strix.md",
  ...o,
});
const desk = (waiting: AdminPiece[]): AdminModel => ({
  waiting,
  failed: [],
  kept: [],
  published: [],
});
const env = {
  DB: {
    prepare: () => ({
      bind: () => ({
        first: async () => null,
        all: async () => ({ results: [] }),
        run: async () => ({}),
      }),
    }),
  },
} as never;
const none = { changes: [], desk: null, alerts: [], stale: [], clips: false };

describe("Needs you is settled where it stands (2026-12-27)", () => {
  it("publishes an upload, or puts it off, without a page to open", async () => {
    const html = needsList(await needsOf(env, { ...none, desk: desk([piece()]) }));
    expect(html).toContain('action="/op/admin/p1/publish"');
    expect(html).toContain('data-undo="/op/admin/p1/unpublish"');
    expect(html).toContain('action="/op/admin/p1/private"');
    // Its opening is there to read, as words.
    expect(html).toContain("The fund pays for aircraft that burn less fuel, and one company");
    // The title is not a link.
    expect(html).not.toMatch(/<a[^>]*>[^<]*Strix and the clean aircraft fund/);
  });

  it("never offers to publish something personal", async () => {
    const html = needsList(
      await needsOf(env, { ...none, desk: desk([piece({ sortedAs: "personal" })]) }),
    );
    expect(html).not.toContain("/publish");
    expect(html).toContain("Keep private");
  });

  it("shows a few and folds the rest away", async () => {
    const many = Array.from({ length: 7 }, (_, i) => piece({ id: `p${i}`, title: `Report ${i}` }));
    const html = needsList(await needsOf(env, { ...none, desk: desk(many) }));
    expect(html.split('<details class="ac-more">')[0]?.match(/data-need>/g)).toHaveLength(
      NEEDS_SHOWN,
    );
    expect(html).toContain("4 more");
    expect(needsList([])).toBe("");
  });

  it("answers a change from a chat there, with its Undo", async () => {
    const c = {
      id: "c1",
      chatId: "h1",
      edits: [{ route: "/articles/x", field: "title", was: "Old", says: "New <b>" }],
    } as unknown as Change;
    const html = needsList(await needsOf(env, { ...none, changes: [c] }));
    expect(html).toContain('action="/op/chat/change/c1/publish"');
    expect(html).toContain('data-undo="/op/chat/change/c1/undo"');
    expect(html).toContain("New &lt;b&gt;");
  });

  it("shows what was found behind a clip, to add or leave off", () => {
    const n = lookedUp(
      { id: "a".repeat(16), headline: "Carney on cash", text: "" } as unknown as ClipRow,
      {
        claims: [
          {
            who: "Mark Carney",
            quote: "Attacks are up tenfold",
            says: "The Cyber Centre counted 2,561 incidents.",
            standing: "none",
            passages: [
              { quote: "2,561", title: "Threat assessment", url: "https://example.org/a" },
            ],
          },
        ],
        background: [],
      } as unknown as ClipRecord,
    );
    expect(n.acts.map((x) => x.to)).toEqual([
      "/op/admin/clips/record/show",
      "/op/admin/clips/record/leave",
    ]);
    expect(n.inside).toContain("Attacks are up tenfold");
    expect(n.inside).toContain("https://example.org/a");
  });

  it("reads the opening of a document past its headings and tables", () => {
    expect(
      opening(`---\ntitle: x\n---\n# H\n\nToo short.\n\n${"word ".repeat(400)}`)[0]?.length,
    ).toBeLessThan(630);
  });
});
