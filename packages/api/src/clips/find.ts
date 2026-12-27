// Find this moment (2026-12-17, the author's "go" after a day of finding the
// best clips by hand from posts he saw on X: Carney on a "lopsided" India deal
// on autos, at 45:04 of a news conference transcribed to 45 minutes, and
// Carney's 3 November "We disclosed two things. One, yes.", in a CPAC
// episode the clipper had never read). He pastes the words he heard, and a
// link to the recording if he has one; this reads the recording when it is
// not read yet, finds the words in the footage library and cuts the stretch
// around them. One job, no model.

import type { Env } from "../env";
import { one, run } from "../lib/d1";
import { type FootageHit, searchFootage, stretchFor } from "./library";

type Fetch = typeof fetch;

/** The recording a link names, as the clipper's source id: a CPAC episode
 *  (`?id=<uuid>`), a YouTube or TikTok video, or a ParlVU event. Pure. */
export function linkSource(link: string): string | null {
  const s = link.trim();
  if (!s) return null;
  const cpac = /cpac\.ca\/.*[?&]id=([0-9a-f-]{36})/i.exec(s);
  if (cpac?.[1]) return `cpac:${cpac[1].toLowerCase()}`;
  const yt = /(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|live\/)|youtu\.be\/)([\w-]{11})/i.exec(
    s,
  );
  if (yt?.[1]) return `yt:${yt[1]}`;
  const tt = /tiktok\.com\/(?:@[\w.-]+\/video|v|embed(?:\/v2)?)\/(\d{15,20})/i.exec(s);
  if (tt?.[1]) return `tt:${tt[1]}`;
  const pv = /(sen)?parlvu\.parl\.gc\.ca\/.*\/(\d{4,6})(?:[/?#]|$)/i.exec(s);
  if (pv?.[2]) return `${pv[1] ? "senvu" : "parlvu"}:${pv[2]}`;
  return null;
}

const STOP = new Set(
  "the a an and or but of to in on at for with by from as is are was were be been it its this that these those i you he she we they our your their his her my me us them not no so if then than there here what which who whom how why when where do does did have has had will would can could should just very about into over also".split(
    " ",
  ),
);

/** Searches to try for the words, strictest first: the opening words as a
 *  phrase, then the longest words together, then fewer of them, since a
 *  machine transcript mishears a word or two. Pure. */
export function quoteSearches(quote: string): string[] {
  const words = (quote.match(/[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu) ?? []).map((w) =>
    w.replace(/['’]s$/i, ""),
  );
  const out: string[] = [];
  if (words.length >= 3) out.push(`"${words.slice(0, 6).join(" ")}"`);
  const long = [...new Set(words.filter((w) => w.length > 3 && !STOP.has(w.toLowerCase())))].sort(
    (a, b) => b.length - a.length,
  );
  if (long.length >= 4) out.push(long.slice(0, 4).join(" "));
  if (long.length >= 3) out.push(long.slice(0, 3).join(" "));
  if (long.length >= 2) out.push(long.slice(0, 2).join(" "));
  return [...new Set(out)];
}

/** The best hit for the words: in the linked recording when there is one,
 *  else the newest day. */
export function bestHit(hits: FootageHit[], source: string | null): FootageHit | null {
  const pool = source ? hits.filter((h) => h.source_id === source) : hits;
  if (!pool.length) return null;
  return [...pool].sort((a, b) => (b.day ?? "").localeCompare(a.day ?? ""))[0] ?? null;
}

export async function findMoment(
  env: Env,
  a: { quote: string; link?: string | undefined },
  f: Fetch = fetch,
  deps: {
    read?: (ids: string[]) => Promise<string[]>;
    cut?: (
      source: string,
      from: number,
      to: number,
    ) => Promise<{ ok: boolean; line: string; id?: string }>;
    search?: typeof searchFootage;
  } = {},
): Promise<{ ok: boolean; line: string; id?: string }> {
  const quote = a.quote.trim().slice(0, 600);
  const source = linkSource(a.link ?? "");
  if (a.link?.trim() && !source)
    return { ok: false, line: "That link is not a CPAC, YouTube, TikTok or ParlVU recording." };
  if (!quote && !source) return { ok: false, line: "Paste the words you heard." };
  const notes: string[] = [];
  if (source) {
    const row = await one<{ status: string; cues_key: string | null; page_url: string | null }>(
      env.DB,
      "SELECT status, cues_key, page_url FROM clip_sources WHERE id = ?",
      [source],
    ).catch(() => null);
    if (!row?.cues_key) {
      if (source.startsWith("yt:") || source.startsWith("tt:")) {
        if (!row || source.startsWith("tt:")) {
          // Not from a watched channel: ask for it all the same (outside.ts).
          const { askOutside } = await import("./outside");
          const r = await askOutside(env, source, { link: a.link }, f);
          return {
            ok: false,
            line: r.ok
              ? `${r.line}. Once your computer has it and it is read (usually within half an hour), press Find again.`
              : r.line,
          };
        }
        const { requestFetch } = await import("./homefetch");
        await run(env.DB, "UPDATE clip_sources SET status = 'seen' WHERE id = ?", [source]);
        await requestFetch(env, source, `https://www.youtube.com/watch?v=${source.slice(3)}`);
        return {
          ok: false,
          line: "Asked the home downloader for it. Once it is read (usually within half an hour), press Find again.",
        };
      }
      const read =
        deps.read ??
        (async (ids: string[]) => {
          const { runClipWatch } = await import("./watch");
          const { claim, release } = await import("./queue");
          const key = source.startsWith("cpac:")
            ? "cpac"
            : source.startsWith("senvu:")
              ? "senate"
              : "house";
          // One check at a time: a full check may be reading now.
          if (!(await claim(env, "watch", 25)))
            return ["A check is reading now; press Find again in a few minutes."];
          try {
            return (await runClipWatch(env, { f, ids, only: key as never })).lines;
          } finally {
            await release(env, "watch");
          }
        });
      notes.push(...(await read([source])));
      const after = await one<{ cues_key: string | null }>(
        env.DB,
        "SELECT cues_key FROM clip_sources WHERE id = ?",
        [source],
      ).catch(() => null);
      if (!after?.cues_key)
        return {
          ok: false,
          line: `Could not read that recording. ${notes.join(" ").slice(0, 300)}`,
        };
      notes.push("Read the recording.");
    }
  }
  if (!quote) return { ok: true, line: notes.join(" ") || "That recording is read." };
  const search = deps.search ?? searchFootage;
  let hit: FootageHit | null = null;
  for (const q of quoteSearches(quote)) {
    hit = bestHit(await search(env, q, 40).catch(() => []), source);
    if (hit) break;
  }
  if (!hit)
    return {
      ok: false,
      line: source
        ? "Read the recording, but those words are not in it. Try a few words you are sure of."
        : "Those words are not in any recording read so far. Add a link to the recording.",
    };
  const { from, to } = stretchFor(hit);
  const cut =
    deps.cut ??
    (async (s: string, a0: number, a1: number) => {
      const { cutStretch } = await import("./watch");
      return cutStretch(env, s, a0, a1, null, f);
    });
  const r = await cut(hit.source_id, from, to);
  return {
    ok: r.ok,
    ...(r.id ? { id: r.id } : {}),
    line: `${notes.join(" ")} Found it in ${hit.title}, ${hit.day}. ${r.line}`.trim(),
  };
}
