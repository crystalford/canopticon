// Search federal payments, for anyone (2026-12-25, src/records/open.ts,
// site/pages/paid.ts): the payments, and beside them what was said.

import { describe, expect, it, vi } from "vitest";
import { CLIPS } from "../scripts/fixture-clips.mts";
import { fixtureRecords } from "../scripts/fixture-records.mts";
import { fixtureSaid } from "../scripts/fixture-said.mts";
import type { Env } from "../src/env";
import { mayAsk, namesSomething, paidToName } from "../src/records/open";
import { loaded, search } from "../src/records/store";
import { aroundHtml, paidHref, renderPaidRecord } from "../src/site/pages/paid";
import { renderSaid } from "../src/site/pages/said";
import site from "../src/site/routes";

const RECORDS = await fixtureRecords();
const env = { LOG_LEVEL: "error", RECORDS, DB: fixtureSaid(CLIPS) } as unknown as Env;
const get = async (path: string, e: Env = env) => {
  const res = await site.request(path, {}, e);
  return { status: res.status, text: await res.text() };
};

describe("what may be asked", () => {
  it("needs a name, a department or a large amount", () => {
    expect(namesSomething({ q: "NextStar" })).toBe(true);
    expect(namesSomething({ org: "dfatd-maecd" })).toBe(true);
    expect(namesSomething({ min: 1_000_000 })).toBe(true);
    for (const q of ["", "the", "of a", "government of Canada", "grant program"])
      expect(namesSomething({ q }), q).toBe(false);
  });

  it("stops one visitor who asks without end, and nobody when it cannot tell", async () => {
    const limit = vi.fn(async () => ({ success: false }));
    const e = { ...env, OPEN_SEARCH: { limit } } as unknown as Env;
    expect(await mayAsk(e, "203.0.113.9")).toBe(false);
    expect(await mayAsk(e, "")).toBe(true);
    expect(await mayAsk(env, "203.0.113.9")).toBe(true);
    const down = { ...env, OPEN_SEARCH: { limit: async () => Promise.reject(new Error("x")) } };
    expect(await mayAsk(down as unknown as Env, "203.0.113.9")).toBe(true);
  });
});

describe("the page", () => {
  it("is open to anyone, and is listed for search engines only before a search", async () => {
    const { status, text } = await get("/paid");
    expect(status).toBe(200);
    expect(text).toContain("<h1");
    expect(text).toContain("Search federal payments");
    expect(text).not.toContain('content="noindex');
    expect((await get("/sitemap.xml")).text).toContain("https://canopticon.com/paid<");
    expect((await get("/paid?q=climate")).text).toContain('content="noindex');
  });

  it("shows who got what, and says it is what was agreed", async () => {
    const at = await loaded(env);
    if (!at) throw new Error("the sample file is missing");
    const all = await search(env, at, { q: "climate" });
    const { text } = await get("/paid?q=climate");
    expect(all.count).toBeGreaterThan(0);
    expect(text).toContain("agreed</h2>");
    expect(text).toContain("which can be more than has been paid");
    expect(text).toContain('href="/paid/record?org=');
    // Nothing of Admin's shows.
    expect(text).not.toContain("/admin/records");
  });

  it("refuses what would match nearly everything, and says why", async () => {
    const { text } = await get("/paid?q=canada");
    expect(text).toContain("That would match most of the file");
    expect(text).not.toContain("agreed</h2>");
  });

  it("puts what was said beside what was paid, each way", async () => {
    const { text } = await get("/paid?q=NextStar");
    expect(text).toContain("Also on “NextStar”");
    expect(text).toContain("in Question Period");
    expect(text).toContain("/said?q=NextStar&amp;in=hansard");
    expect(await paidToName(env, "World Bank")).toMatchObject({ count: 1 });
    expect(await paidToName(env, "Nobody By This Name")).toBeNull();
    const said = renderSaid(
      { q: "World Bank", who: "", hansard: [], lines: [] },
      { paid: { count: 1, total: 180_000_000 } },
    );
    expect(said).toContain("$180 million in federal grants and contributions");
    expect(said).toContain("/paid?q=World%20Bank&amp;in=recipient");
    expect(aroundHtml({ house: null, video: null, pieces: [] }, "x")).toBe("");
  });

  it("keeps a search in the address, page by page", () => {
    expect(paidHref({ q: "a b", only: true, min: 1_000_000, sort: "newest" }, 2)).toBe(
      "/paid?q=a+b&in=recipient&min=1000000&sort=newest&page=2",
    );
    expect(paidHref({ q: "x", sort: "largest" }, 1)).toBe("/paid?q=x");
  });

  it("gives a record its page, with the government's own beside it", async () => {
    const at = await loaded(env);
    const first = at ? (await search(env, at, { q: "climate" })).rows[0] : undefined;
    if (!first) throw new Error("no sample record");
    const { status, text } = await get(
      `/paid/record?org=${encodeURIComponent(first.org)}&ref=${encodeURIComponent(first.ref)}`,
    );
    expect(status).toBe(200);
    expect(text).toContain("search.open.canada.ca/grants/record/");
    expect(text).toContain('content="noindex');
    expect((await get("/paid/record?org=x&ref=y")).status).toBe(404);
  });

  it("leaves out where a person lives", () => {
    const record = {
      org: "o",
      orgTitle: "A department",
      ref: "1",
      kind: "G",
      recipient: "Sample Person",
      recipientOp: "",
      recipientType: "P",
      country: "CA",
      province: "ON",
      city: "Sampletown",
      program: "",
      title: "",
      agreementNumber: "",
      value: 500,
      start: "2026-01-01",
      end: "",
      description: "",
      results: "",
      more: "",
      amendments: 0,
      firstValue: null,
      amended: "",
      history: [],
    };
    const page = (r: typeof record) =>
      renderPaidRecord({ at: null, record: r, same: [], around: null });
    expect(page(record)).not.toContain("Sampletown");
    expect(page({ ...record, recipientType: "N" })).toContain("Sampletown");
  });

  it("reads as text for an AI tool", async () => {
    const { text } = await get("/paid.md?q=climate");
    expect(text).toContain("Source: https://search.open.canada.ca/grants/record/");
    expect(text).toContain("which can be more than has been paid");
  });
});
