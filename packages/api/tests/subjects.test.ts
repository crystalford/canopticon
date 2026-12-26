// Clips by subject (src/clips/subjects.ts, src/site/pages/subjects.ts): each
// subject with two clips has a page, and a clip's page leads on to the others.

import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { ClipRow } from "../src/clips/data";
import { type ClipCard, setClipCards } from "../src/clips/shelf";
import { nextTo, onceEach, subjectsOf } from "../src/clips/subjects";
import app from "../src/index";
import { renderChatHome } from "../src/site/pages/chat";
import { daysOf, renderClip } from "../src/site/pages/clips";
import { subjectsFree } from "../src/site/pages/story-admin";

const env = { LOG_LEVEL: "error" };
const get = async (path: string) => {
  const r = await app.fetch(new Request(`http://test${path}`), env);
  return { status: r.status, html: await r.text() };
};
const id = (k: number) => k.toString(16).padStart(16, "0");
const clip = (k: number, o: Partial<ClipCard> = {}): ClipCard => ({
  id: id(k),
  title: `Clip ${k}`,
  dek: `What clip ${k} is about.`,
  where: "Question Period",
  day: `2026-12-${String(10 + k).padStart(2, "0")}`,
  seconds: 60,
  related: [],
  story: "Stellantis",
  ...o,
});

beforeEach(() =>
  setClipCards([
    clip(1),
    clip(2, { related: ["/articles/ottawas-battery-bet"] }),
    clip(3),
    clip(4, { story: "Bill C-39" }),
    clip(5, { story: "Bill C-39", where: "CBC News" }),
    clip(6, { story: "One of a kind" }),
    clip(7, { story: "This week in Parliament" }),
    clip(8, { story: "This week in Parliament" }),
  ]),
);
afterEach(() => setClipCards([]));

describe("subjects", () => {
  it("are those with two clips, the newest first, and no programme's name", () => {
    const s = subjectsOf([
      clip(1),
      clip(2),
      clip(4, { story: "bill c-39" }),
      clip(5, { story: "Bill C-39" }),
      clip(6, { story: null }),
      clip(7, { story: "This week in Parliament" }),
      clip(8, { story: "This week in Parliament" }),
    ]);
    expect(s.map((x) => [x.slug, x.clips.length])).toEqual([
      ["bill-c-39", 2],
      ["stellantis", 2],
    ]);
    expect(s[1]?.story?.slug).toBe("car-industry");
  });

  it("count two cuts of one exchange once, keeping the better", () => {
    const part = (from: number, to: number) => ({ of: "ctv:1", from, to });
    const list = [
      clip(1, { part: part(0, 100), score: 5 }),
      clip(2, { part: part(10, 95), score: 8 }),
      clip(3, { part: part(200, 300), score: 1 }),
    ];
    expect(onceEach(list).map((c) => c.id)).toEqual([id(2), id(3)]);
  });

  it("filed under two names are one page, and the other address leads to it", async () => {
    setClipCards([
      clip(1, { story: "G20" }),
      clip(2, { story: "G20 in Miami", where: "PM Carney Speaks in Doral", outlet: "CPAC" }),
    ]);
    const one = await get("/videos/on/g20");
    expect(one.html).toContain("2 clips on G20, from ");
    expect(one.html).toContain("CPAC");
    expect(one.html).not.toContain("from PM Carney Speaks");
    const r = await app.fetch(
      new Request("http://test/videos/on/g20-in-miami", { redirect: "manual" }),
      env,
    );
    expect(r.headers.get("location")).toBe("/videos/on/g20");
    expect(nextTo(id(2), "G20 in Miami").on?.slug).toBe("g20");
  });

  it("each have a page, listed, with the story and the pieces", async () => {
    const all = await get("/videos/on");
    expect(all.html).toContain('href="/videos/on/stellantis"');
    expect(all.html).not.toContain("One of a kind");
    const one = await get("/videos/on/stellantis");
    expect(one.status).toBe(200);
    expect(one.html).toContain("3 clips on Stellantis");
    expect(one.html).toContain('href="/stories/car-industry"');
    expect(one.html).toContain('href="/articles/ottawas-battery-bet"');
    expect(one.html).not.toContain('content="noindex');
    // Two clips are a page for a reader and too little for a search engine.
    expect((await get("/videos/on/bill-c-39")).html).toContain("noindex");
    expect((await get("/videos/on/nothing-here")).status).toBe(404);
  });
});

it("ends a clip's page with the others on its subject, else the newest", () => {
  expect(nextTo(id(1), "Stellantis").clips.map((c) => c.id)).toEqual([id(3), id(2)]);
  const alone = nextTo(id(6), "One of a kind");
  expect(alone.on).toBeNull();
  expect(alone.clips.length).toBeGreaterThan(0);
  expect(alone.clips.map((c) => c.id)).not.toContain(id(6));
  const row = {
    id: id(1),
    day: "2026-12-11",
    source: "cbc",
    source_title: "A broadcast",
    headline: "Clip 1",
    story: "Stellantis",
    text: "Words.",
    clip_start: 0,
    clip_end: 60,
  } as unknown as ClipRow;
  const html = renderClip(row);
  expect(html).toContain("More on Stellantis");
  expect(html).toContain('<a href="/videos/on/stellantis" class="kser">Stellantis</a>');
  // "From CBC News" once, not again beside itself.
  expect(html).not.toContain("<span>CBC News</span>");
});

it("puts videos and the way to what was said and paid in the site's search", async () => {
  const { html } = await get("/search?q=stellantis");
  expect(html).toContain('href="/videos/on/stellantis"');
  expect(html).toContain('href="/said?q=stellantis"');
  expect(html).toContain('href="/paid?q=stellantis"');
  expect(html).toContain(`href="/clips/${id(1)}"`);
});

it("pages the videos by whole days, so every clip can be reached", () => {
  const rows = [5, 5, 4, 4, 4, 3, 2].map(
    (d, i) => ({ id: id(i), day: `2026-12-0${d}` }) as ClipRow,
  );
  const a = daysOf(rows, "", 3);
  expect(a.rows).toHaveLength(5);
  expect(a.next).toBe("2026-12-04");
  const b = daysOf(rows, a.next, 3);
  expect(b.rows.map((r) => r.day)).toEqual(["2026-12-03", "2026-12-02"]);
  expect(b.next).toBe("");
});

describe("the same subjects in Admin", () => {
  it("are offered on Stories when no story covers them, and open those clips", () => {
    const free = subjectsFree(
      subjectsOf([
        clip(1),
        clip(2),
        clip(3),
        ...[4, 5, 6].map((k) => clip(k, { story: "Cyber attacks" })),
        ...[7, 8].map((k) => clip(k, { story: "Bill C-39" })),
      ]),
    );
    expect(free).toContain('href="/admin/clips?story=Cyber%20attacks"');
    // One with a story is above, and two clips are too few to offer.
    expect(free).not.toContain("Stellantis");
    expect(free).not.toContain("C-39");
    expect(subjectsFree([])).toBe("");
  });

  it("stand on Home beside the best clips, with where each has gone", () => {
    const r = (o: Partial<ClipRow>) =>
      ({
        id: id(1),
        day: "2026-12-26",
        source: "cbc",
        source_title: "A broadcast",
        headline: "Carney on cash",
        text: "",
        post_score: 8,
        post_timing: 1,
        ...o,
      }) as unknown as ClipRow;
    const html = renderChatHome({
      chats: [],
      waiting: [],
      monthCents: 0,
      route: "anthropic",
      best: [
        r({}),
        r({ id: id(2), buffer_sent: '[{"service":"tiktok","id":"t"}]', headline: "Another" }),
      ],
    });
    expect(html).toContain("Best clips, last two days");
    expect(html).toContain(`href="/admin/clips/${id(1)}"`);
    expect(html).toContain("<em>9</em>");
    expect(html.match(/Posted nowhere yet/g)).toHaveLength(1);
  });
});
