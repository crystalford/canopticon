// What people see while he talks, besides the clips and his face (2026-12-27,
// the one editor): a chart, somebody's words, or a picture. The video essay and
// the shot-by-shot page each had one of these and nothing else did; now any
// line of any video can. It is kept on the line (stack.ts `YouPart.show`) and
// drawn by the renderer's own chart, card and picture parts.

import type { Env } from "../env";
import { type StoryFile, allFiles, article, fileOfStory, storyFile } from "../site/content/store";
import { fileOfPiece, graphsOfPiece } from "./essay";
import { type StackPlan, type YouPart, planOf, stackById, writePlan } from "./stack";
import { newId } from "./watch";

export interface ChartItem {
  label: string;
  value: number;
  /** As it is written: "$673 million". */
  text: string;
  hot?: boolean;
  /** The words of his line this arrives on; `at` is when he says them, worked
   *  out from his recording (spoken.ts) and never kept. */
  on?: string;
  at?: number;
}
export interface Side {
  who: string;
  text: string;
}
export interface Moment {
  when: string;
  text: string;
  hot?: boolean;
  on?: string;
  at?: number;
}
/** Part of a thing cut in two, or a side of a choice. */
export interface Piece {
  label: string;
  text: string;
  hot?: boolean;
  on?: string;
  at?: number;
}
/** What a graphic can be a picture of (video-renderer draw.py `art`). */
export const THINGS = ["car", "sum"] as const;
export const CROSSERS = ["part", "goods"] as const;
export type Show =
  | { kind: "chart"; title: string; items: ChartItem[]; source?: string }
  /** A document's words; what stands before and after them on its page. */
  | {
      kind: "quote";
      quote: string;
      who: string;
      url?: string;
      before?: string;
      after?: string;
    }
  /** What somebody in it said, with the part he answers marked. */
  | { kind: "said"; quote: string; mark: string; who: string }
  /** What was said beside what the record says. */
  | { kind: "versus"; left: Side; right: Side }
  | { kind: "timeline"; title: string; items: Moment[]; source?: string }
  /** A thing cut in two, one side of it charged or counted, and what that
   *  comes to (2027-01-01). `share` is how much of it is the first part. */
  | {
      kind: "split";
      thing: (typeof THINGS)[number];
      title: string;
      share: number;
      parts: [Piece, Piece];
      items: ChartItem[];
      source?: string;
    }
  /** Something going over a border: once as it was, then charged. */
  | {
      kind: "cross";
      thing: (typeof CROSSERS)[number];
      title: string;
      from: string;
      to: string;
      items: Piece[];
      source?: string;
    }
  /** One in the middle, and two sides each with an offer or a claim on it. */
  | { kind: "fork"; title: string; middle: string; items: Piece[]; source?: string }
  | { kind: "picture"; key: string; mime: string; about?: string };

const line = (v: unknown, max: number) =>
  String(v ?? "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);

const cue = (x: Record<string, unknown>) => (line(x.on, 60) ? { on: line(x.on, 60) } : {});
const chartItems = (v: unknown, max: number): ChartItem[] =>
  (Array.isArray(v) ? v : [])
    .slice(0, max)
    .map((x) => {
      const i = (x ?? {}) as Record<string, unknown>;
      return {
        label: line(i.label, 40),
        value: Number(i.value),
        text: line(i.text ?? i.value, 16),
        ...(i.hot ? { hot: true } : {}),
        ...cue(i),
      };
    })
    .filter((i) => i.label && Number.isFinite(i.value) && i.value >= 0);
const pieces = (v: unknown, text: number): Piece[] =>
  (Array.isArray(v) ? v : []).slice(0, 2).map((y) => {
    const x = (y ?? {}) as Record<string, unknown>;
    return {
      label: line(x.label, 40),
      text: line(x.text, text),
      ...(x.hot ? { hot: true } : {}),
      ...cue(x),
    };
  });
const among = <T extends string>(v: unknown, all: readonly T[]): T =>
  all.find((x) => x === v) ?? (all[0] as T);

/** One as sent, checked. A picture is only ever put there by its own upload,
 *  so an address of one is not taken from outside. Pure. */
export function cleanShow(raw: unknown): Show | null {
  const o = (raw ?? {}) as Record<string, unknown>;
  if (o.kind === "quote") {
    const quote = line(o.quote, 300);
    const who = line(o.who, 140);
    const url = String(o.url ?? "");
    const [before, after] = [line(o.before, 260), line(o.after, 260)];
    return quote
      ? {
          kind: "quote",
          quote,
          who,
          ...(/^https:\/\//.test(url) ? { url } : {}),
          ...(before ? { before } : {}),
          ...(after ? { after } : {}),
        }
      : null;
  }
  if (o.kind === "said") {
    const quote = line(o.quote, 300);
    const mark = line(o.mark, 300);
    return quote
      ? { kind: "said", quote, mark: quote.includes(mark) ? mark : "", who: line(o.who, 140) }
      : null;
  }
  if (o.kind === "versus") {
    const side = (v: unknown): Side => {
      const x = (v ?? {}) as Record<string, unknown>;
      return { who: line(x.who, 60), text: line(x.text, 220) };
    };
    const [left, right] = [side(o.left), side(o.right)];
    return left.text && right.text ? { kind: "versus", left, right } : null;
  }
  if (o.kind === "timeline") {
    const items = (Array.isArray(o.items) ? o.items : [])
      .slice(0, 5)
      .map((v) => {
        const x = (v ?? {}) as Record<string, unknown>;
        return {
          when: line(x.when, 24),
          text: line(x.text, 90),
          ...(x.hot ? { hot: true } : {}),
          ...cue(x),
        };
      })
      .filter((x) => x.when && x.text);
    const source = line(o.source, 80);
    return items.length > 1
      ? { kind: "timeline", title: line(o.title, 90), items, ...(source ? { source } : {}) }
      : null;
  }
  const named = {
    title: line(o.title, 90),
    ...(line(o.source, 80) ? { source: line(o.source, 80) } : {}),
  };
  if (o.kind === "split") {
    const [a, b] = pieces(o.parts, 40);
    const share = Number(o.share);
    return a?.label && b?.label && share > 0 && share < 1
      ? {
          kind: "split",
          thing: among(o.thing, THINGS),
          share,
          parts: [a, b],
          items: chartItems(o.items, 2),
          ...named,
        }
      : null;
  }
  if (o.kind === "cross" || o.kind === "fork") {
    const two = pieces(o.items, o.kind === "cross" ? 16 : 70);
    if (two.length < 2 || two.some((x) => !x.label || !x.text)) return null;
    if (o.kind === "fork") {
      const middle = line(o.middle, 28);
      return middle ? { kind: "fork", middle, items: two, ...named } : null;
    }
    const [from, to] = [line(o.from, 24), line(o.to, 24)];
    return from && to
      ? { kind: "cross", thing: among(o.thing, CROSSERS), from, to, items: two, ...named }
      : null;
  }
  if (o.kind !== "chart" || !Array.isArray(o.items)) return null;
  const items = chartItems(o.items, 6);
  if (!items.length) return null;
  const source = line(o.source, 80);
  return { kind: "chart", title: line(o.title, 90), items, ...(source ? { source } : {}) };
}

/** A chart typed as lines, "Alberta: 41" or "Alberta | $4.1 billion": the
 *  number is read out of what he wrote and shown as he wrote it. The longest
 *  bar is lit. Pure. */
export function chartFrom(title: string, text: string, source = ""): Show | null {
  const items = text.split("\n").flatMap((l) => {
    const m = /^(.+?)\s*(?:\||:|\t)\s*(.+)$/.exec(l.trim());
    const n = /-?\d[\d,]*(?:\.\d+)?/.exec(m?.[2] ?? "");
    if (!m || !n) return [];
    const by = /\btrillion\b/i.test(m[2] ?? "")
      ? 1e12
      : /\bbillion\b/i.test(m[2] ?? "")
        ? 1e9
        : /\bmillion\b/i.test(m[2] ?? "")
          ? 1e6
          : 1;
    return [
      {
        label: m[1],
        value: Math.round(Number(n[0].replace(/,/g, "")) * by * 100) / 100,
        text: m[2],
      },
    ];
  });
  const most = Math.max(...items.map((i) => i.value));
  return cleanShow({
    kind: "chart",
    title,
    source,
    items: items.map((i) => (i.value === most ? { ...i, hot: true } : i)),
  });
}

// ---- what is on hand ----------------------------------------------------------------

/** The pieces and story files a video draws on: those it was begun from, and
 *  the file of its story. */
export function behind(plan: Pick<StackPlan, "story" | "from">): {
  pieces: string[];
  files: StoryFile[];
} {
  const pieces = (plan.from ?? []).filter((s) => article(s));
  const files: StoryFile[] = [];
  const add = (f: StoryFile | null | undefined) => {
    if (f && !files.some((x) => x.slug === f.slug)) files.push(f);
  };
  for (const s of plan.from ?? []) {
    add(storyFile(s));
    add(fileOfPiece(s));
  }
  if (plan.story) {
    add(fileOfStory(plan.story));
    add(allFiles().find((f) => f.title === plan.story));
  }
  for (const f of files) for (const s of f.pieces) if (!pieces.includes(s)) pieces.push(s);
  return { pieces, files };
}

/** Everything written in them, for checking a line's figures against. */
export function sourceText(plan: Pick<StackPlan, "story" | "from">): string {
  if (!plan.from?.length) return "";
  const { pieces, files } = behind(plan);
  return [
    ...pieces.map((s) => article(s)?.body ?? ""),
    ...files.flatMap((f) => [
      f.body,
      ...f.figures.map((x) => `${x.figure} ${x.what}`),
      ...f.statements.map((x) => x.said),
    ]),
  ].join(" ");
}

/** Charts and people's own words there are to show, all of them already on the
 *  site. */
export function onHand(plan: Pick<StackPlan, "story" | "from">): Show[] {
  const { pieces, files } = behind(plan);
  const charts = pieces.flatMap((s) =>
    graphsOfPiece(s).map(
      (g): Show => ({ kind: "chart", title: g.title, items: g.items, source: g.source }),
    ),
  );
  const said = files.flatMap((f) =>
    f.statements.flatMap((s) => {
      const c = cleanShow({
        kind: "quote",
        quote: s.said,
        who: [s.who, s.role, s.when].filter(Boolean).join(", "),
      });
      // Words that would be cut short are not offered as somebody's words.
      return c && s.said.length <= 300 ? [c] : [];
    }),
  );
  return [...charts.slice(0, 8), ...said.slice(0, 24)];
}

/** Each of them with the name a button sends. */
export const pickable = (plan: StackPlan, p: YouPart): Array<{ id: string; show: Show }> => [
  ...(p.rests ?? []).flatMap((r, i) => {
    const show = r.unread
      ? null
      : cleanShow({ kind: "quote", quote: r.quote, who: r.title, url: r.url });
    return show ? [{ id: `rest-${i}`, show }] : [];
  }),
  ...onHand(plan).map((show, i) => ({ id: `have-${i}`, show })),
];

// ---- putting it on a line --------------------------------------------------------------

/** Show this while he says that line, or go back to the clip. */
export async function setShow(
  env: Env,
  id: string,
  part: string,
  show: Show | null,
): Promise<boolean> {
  const r = await stackById(env, id);
  if (!r) return false;
  const plan = planOf(r);
  if (!plan.parts.some((p) => p.id === part && p.kind === "you")) return false;
  plan.was = [...(plan.was ?? []), plan.parts].slice(-12);
  plan.parts = plan.parts.map((p) => {
    if (p.id !== part || p.kind !== "you") return p;
    const { show: _was, ...rest } = p;
    return show ? { ...rest, look: "show", show } : { ...rest, look: "pause" };
  });
  await writePlan(env, id, plan);
  return true;
}

/** Where a video's pictures are kept. */
export const picturePrefix = (id: string) => `commentary/${id}/pic-`;
const MAX_PICTURE = 15_000_000;

export async function keepPicture(
  env: Env,
  id: string,
  part: string,
  bytes: Uint8Array,
  about = "",
): Promise<{ ok: boolean; line: string }> {
  const { mimeOf } = await import("../productions/productions");
  if (!bytes.length || bytes.length > MAX_PICTURE)
    return { ok: false, line: "A picture up to 15 MB." };
  const mime = mimeOf(bytes);
  // Anything that is not one of these is called a JPEG there, so look.
  if (mime === "image/jpeg" && !(bytes[0] === 0xff && bytes[1] === 0xd8))
    return { ok: false, line: "Use a JPEG, PNG or WebP picture." };
  const key = `${picturePrefix(id)}${newId()}`;
  await env.FILES.put(key, bytes, { httpMetadata: { contentType: mime } });
  const text = line(about, 600);
  const ok = await setShow(env, id, part, {
    kind: "picture",
    key,
    mime,
    ...(text ? { about: text } : {}),
  });
  if (!ok) await env.FILES.delete(key);
  return ok ? { ok, line: "Your picture is in." } : { ok, line: "No such line." };
}

/** Draw a picture for a line from his description (job `picture`). */
export async function drawPicture(
  env: Env,
  id: string,
  part: string,
  what: string,
): Promise<{ ok: boolean; line: string }> {
  const { draw } = await import("../productions/productions");
  const r = await stackById(env, id);
  if (!r) return { ok: false, line: "No such video." };
  const plan = planOf(r);
  const d = await draw(env, [what, plan.style ?? ""].filter(Boolean).join("\n\n"));
  if (!d.bytes) return { ok: false, line: `No picture was made: ${d.why}` };
  const k = await keepPicture(env, id, part, d.bytes, what);
  return k.ok ? { ok: true, line: "The picture is in." } : k;
}

/** One line's picture, by the video's unlisted address. */
export async function pictureAt(
  env: Env,
  token: string,
  part: string,
): Promise<{ key: string; mime: string } | null> {
  const { one } = await import("../lib/d1");
  const r = await one<{ plan: string | null }>(
    env.DB,
    "SELECT plan FROM clip_commentaries WHERE token = ? AND kind = 'stack'",
    [token],
  ).catch(() => null);
  const p = r ? planOf(r).parts.find((x) => x.id === part) : null;
  return p?.kind === "you" && p.show?.kind === "picture"
    ? { key: p.show.key, mime: p.show.mime }
    : null;
}

/** One in a sentence, for a page or a chat. Pure. */
export const showWords = (s: Show): string =>
  s.kind === "chart"
    ? `Chart: ${s.title || s.items[0]?.label || ""}`
    : s.kind === "quote"
      ? `On a page: “${s.quote}”`
      : s.kind === "said"
        ? `Their words on screen, marked: “${s.mark || s.quote}”`
        : s.kind === "versus"
          ? `Side by side: ${s.left.who} and ${s.right.who}`
          : s.kind === "timeline"
            ? `Dates in a row: ${s.items.map((i) => i.when).join(", ")}`
            : s.kind === "picture"
              ? "A picture"
              : s.kind === "split"
                ? `Cut in two: ${s.title || s.parts.map((p) => p.label).join(" and ")}`
                : s.kind === "cross"
                  ? `Over the border: ${s.title || `${s.from} to ${s.to}`}`
                  : `Two sides: ${s.title || s.items.map((i) => i.label).join(" and ")}`;
