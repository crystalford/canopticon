// Send it out (2026-12-03): the posts for a newly published piece, written
// from the piece's own title and one-sentence short version, and the links
// that open another site's submit page with the piece filled in. No model is
// called: every piece already carries its sentence. Nothing here sends
// anything; the buttons are in site/pages/share.ts and the posting in
// site/share-accounts.ts.

import { type DigestItem, SITE, followItems } from "./digest";

export const X_LIMIT = 280;
/** X and Mastodon count any link as 23 characters. */
export const LINK_LENGTH = 23;
export const BLUESKY_LIMIT = 300;
export const MASTODON_LIMIT = 500;
/** Hacker News cuts a title at 80 characters. */
export const HN_TITLE = 80;

export interface SharePiece {
  /** The page's path on the site: "/articles/pay-on-proof". */
  route: string;
  url: string;
  title: string;
  /** The reader's word for what it is: Theory, Brief, News, Method. */
  label: string;
  topic: string;
  /** ISO date. */
  date: string;
  /** Its one-sentence short version, else its summary. */
  sentence: string;
}

const toPiece = (i: DigestItem): SharePiece => ({
  route: i.url.slice(SITE.length),
  url: i.url,
  title: i.title,
  label: i.label,
  topic: i.topic,
  date: i.date,
  sentence: i.summary.trim(),
});

/** Every piece a reader can follow, newest first. */
export function sharePieces(): SharePiece[] {
  return followItems().map(toPiece);
}

/** Pieces dated within `days` of `now`, newest first. */
export function recentPieces(now: Date = new Date(), days = 14): SharePiece[] {
  const from = new Date(now.getTime() - days * 86400000).toISOString().slice(0, 10);
  return sharePieces().filter((p) => p.date >= from);
}

/** The part of a title before its colon, when that stands alone. */
export function shortTitle(title: string): string {
  const head = title.split(/: /)[0] ?? title;
  return head.length >= 12 ? head : title;
}

const URL_RE = /https?:\/\/[^\s<>"']+/g;

/** Length as X and Mastodon count it: a link is 23 characters whatever its
 *  own length. */
export function countedLength(text: string): number {
  return [...text.replace(URL_RE, "x".repeat(LINK_LENGTH))].length;
}

/** Length in characters a reader would count (Bluesky's limit is on these). */
export function graphemes(text: string): number {
  const Seg = (Intl as unknown as { Segmenter?: typeof Intl.Segmenter }).Segmenter;
  if (!Seg) return [...text].length;
  let n = 0;
  for (const _ of new Seg("en", { granularity: "grapheme" }).segment(text)) n++;
  return n;
}

/** The first sentence of a summary that runs to several. */
export function firstSentence(text: string): string {
  const m = text.match(/^.*?[.?!](?=\s+[A-Z"“(])/s);
  return m && m[0].length >= 40 ? m[0] : text;
}

const firstFit = (candidates: string[], fits: (s: string) => boolean): string =>
  candidates.find(fits) ?? candidates[candidates.length - 1] ?? "";

/** The short post: fits X whole. A sentence is never cut: when the summary
 *  does not fit, its first sentence stands in, and failing that the title. */
export function shortPost(p: SharePiece): string {
  const s = p.sentence;
  const first = firstSentence(s);
  return firstFit(
    [
      ...(s ? [`${p.title}\n\n${s}\n\n${p.url}`, `${s}\n\n${p.url}`] : []),
      ...(first !== s ? [`${p.title}\n\n${first}\n\n${p.url}`, `${first}\n\n${p.url}`] : []),
      `${p.title}\n\n${p.url}`,
      `${shortTitle(p.title)}\n\n${p.url}`,
    ],
    (t) => countedLength(t) <= X_LIMIT,
  );
}

/** The longer post, for LinkedIn or a Reddit text post: title, sentence, link. */
export function longPost(p: SharePiece): string {
  return [p.title, p.sentence, p.url].filter(Boolean).join("\n\n");
}

/** A title Hacker News will show whole. */
export function hnTitle(p: SharePiece): string {
  return firstFit([p.title, shortTitle(p.title)], (t) => t.length <= HN_TITLE);
}

/** What Bluesky shows as the post's words when the link rides in a card: the
 *  post without the piece's own address. */
export function withoutLink(text: string, url: string): string {
  return text
    .split(url)
    .join("")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export interface Intent {
  id: string;
  /** The site's name, as the button says it. */
  name: string;
  href: string;
  /** What the other site's page will already hold. */
  carries: string;
}

const q = (params: Record<string, string>) => new URLSearchParams(params).toString();

/** Links that open another site's own submit page with the piece filled in.
 *  The post is still made by a person, signed in there, pressing its button:
 *  Reddit and Hacker News do not accept automated posts, and LinkedIn's
 *  sharing API needs an approved app. */
export function intents(p: SharePiece, short: string = shortPost(p)): Intent[] {
  return [
    {
      id: "x",
      name: "X",
      href: `https://x.com/intent/post?${q({ text: short })}`,
      carries: "the short post",
    },
    {
      id: "linkedin",
      name: "LinkedIn",
      href: `https://www.linkedin.com/sharing/share-offsite/?${q({ url: p.url })}`,
      carries: "the link; paste the longer post",
    },
    {
      id: "threads",
      name: "Threads",
      href: `https://www.threads.net/intent/post?${q({ text: short })}`,
      carries: "the short post",
    },
    {
      id: "bluesky",
      name: "Bluesky",
      href: `https://bsky.app/intent/compose?${q({ text: short })}`,
      carries: "the short post",
    },
    {
      id: "reddit",
      name: "Reddit",
      href: `https://www.reddit.com/submit?${q({ url: p.url, title: p.title })}`,
      carries: "the title and link; choose the community",
    },
    {
      id: "hn",
      name: "Hacker News",
      href: `https://news.ycombinator.com/submitlink?${q({ u: p.url, t: hnTitle(p) })}`,
      carries: "the title and link",
    },
    {
      id: "email",
      name: "Email",
      href: `mailto:?${q({ subject: p.title, body: longPost(p) }).replace(/\+/g, "%20")}`,
      carries: "the longer post",
    },
  ];
}

export interface Facet {
  index: { byteStart: number; byteEnd: number };
  features: Array<{ $type: "app.bsky.richtext.facet#link"; uri: string }>;
}

/** Bluesky marks a link by its byte range in the UTF-8 text. */
export function linkFacets(text: string): Facet[] {
  const enc = new TextEncoder();
  const out: Facet[] = [];
  for (const m of text.matchAll(URL_RE)) {
    const uri = m[0].replace(/[.,;:!?)]+$/, "");
    const byteStart = enc.encode(text.slice(0, m.index)).length;
    out.push({
      index: { byteStart, byteEnd: byteStart + enc.encode(uri).length },
      features: [{ $type: "app.bsky.richtext.facet#link", uri }],
    });
  }
  return out;
}
