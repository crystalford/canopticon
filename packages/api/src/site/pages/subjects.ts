// /videos/on and /videos/on/<subject> (2026-12-26, clips/subjects.ts): every
// subject with clips, and a page for each: its clips, newest first, who they
// are from, what is written here on it, and where to look further. A clip's
// page ends with the same thing, so nobody arrives at a clip and stops.

import { dayWords } from "../../clips/data";
import { type ClipCard, clipCardHtml, runTime } from "../../clips/shelf";
import { INDEX_FROM, type Subject, nextTo, subjectHref, subjects } from "../../clips/subjects";
import { catalog } from "../catalog";
import { esc, pageHead, shell } from "../layout";
import { placeTabs } from "../types";
import { type Entry, entryList } from "./entry";
import { collectionLd } from "./library";
import { clipRow } from "./stories";

const SITE = "https://canopticon.com";
const DEK = "The clips by what they are about, the subject with the newest clip first.";

const n = (k: number, one: string) => `${k.toLocaleString("en-CA")} ${one}${k === 1 ? "" : "s"}`;
/** "a, b and c". */
const listed = (l: string[]) =>
  l.length < 2 ? (l[0] ?? "") : `${l.slice(0, -1).join(", ")} and ${l.at(-1)}`;

/** Where a subject's clips come from, the most used first. */
function from(clips: ClipCard[]): string {
  const by = new Map<string, number>();
  for (const c of clips) {
    const w = c.outlet ?? c.where;
    by.set(w, (by.get(w) ?? 0) + 1);
  }
  const names = [...by].sort((a, b) => b[1] - a[1]).map(([w]) => w);
  return names.length > 4
    ? `${names.slice(0, 3).join(", ")} and ${names.length - 3} more`
    : listed(names);
}
const span = (s: Subject) =>
  s.first === s.last ? dayWords(s.last) : `${dayWords(s.first)} to ${dayWords(s.last)}`;

/** The pieces a subject's clips bear on, and its story's, newest first. */
function written(s: Subject): Entry[] {
  const routes = new Set([
    ...s.clips.flatMap((c) => c.related),
    ...(s.story?.pieces ?? []).map((p) => `/articles/${p}`),
  ]);
  return catalog({ signedIn: false })
    .filter((i) => routes.has(i.route) && i.entry)
    .map((i) => i.entry)
    .sort((a, b) => (b.date ?? "").localeCompare(a.date ?? ""));
}

const card = (c: ClipCard) => clipCardHtml(c);

function subjectRow(s: Subject): string {
  const top = s.clips[0] as ClipCard;
  return `<a href="${subjectHref(s)}" class="sy-row clip-sub"><span class="sy-i"><img src="/clips/${esc(top.id)}.jpg" alt="" loading="lazy" width="320" height="180"></span><span class="sy-b"><span class="sy-t">${esc(s.name)}</span><span class="sy-d">${esc(top.title)}</span><span class="sy-m">${n(s.clips.length, "clip")}, ${esc(dayWords(s.last))}</span></span></a>`;
}

/** The newest subjects as links, for Videos and the front page. */
export function subjectChips(most = 8, at = ""): string {
  const list = subjects().slice(0, most);
  if (list.length < 2) return "";
  return `<nav class="subj" aria-label="Subjects">${list
    .map(
      (s) =>
        `<a href="${subjectHref(s)}"${s.slug === at ? ' aria-current="page"' : ""}>${esc(s.name)} <small>${s.clips.length}</small></a>`,
    )
    .join("")}<a href="/videos/on">All ${subjects().length} subjects</a></nav>`;
}

export function renderSubjects(opts: { signedIn?: boolean } = {}): string {
  const all = subjects();
  return shell({
    title: "Videos by subject",
    description: DEK,
    path: "/videos/on",
    nav: "videos",
    signedIn: opts.signedIn ?? false,
    head: collectionLd("Canopticon videos by subject", DEK),
    body: `${pageHead({
      title: "Videos by subject",
      trail: [["Videos", "/videos"], ["Subjects"]],
      dek: DEK,
      after: placeTabs("/videos/on"),
    })}${
      all.length
        ? `<div class="sy-rows">${all.map(subjectRow).join("")}</div>`
        : '<p class="clip-none">A subject appears here once two clips are about it.</p>'
    }`,
  });
}

export function renderSubject(s: Subject, opts: { signedIn?: boolean } = {}): string {
  const path = subjectHref(s);
  const [top, ...rest] = s.clips as [ClipCard, ...ClipCard[]];
  const pieces = written(s);
  const others = subjects()
    .filter((x) => x.slug !== s.slug)
    .slice(0, 4);
  const dek = `${n(s.clips.length, "clip")} on ${s.name}, from ${from(s.clips)}.`;
  const ld = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    "@id": `${SITE}${path}`,
    url: `${SITE}${path}`,
    name: `${s.name}: videos`,
    description: dek,
    dateModified: s.last,
    hasPart: s.clips
      .slice(0, 30)
      .map((c) => ({ "@type": "VideoObject", name: c.title, url: `${SITE}/clips/${c.id}` })),
  };
  return shell({
    title: `${s.name}: videos`,
    description: dek,
    path,
    nav: "videos",
    noindex: s.clips.length < INDEX_FROM,
    signedIn: opts.signedIn ?? false,
    head: `<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, "\\u003c")}</script>`,
    body: `${pageHead({
      title: s.name,
      trail: [["Videos", "/videos"], ["Subjects", "/videos/on"], [s.name]],
      dek: esc(dek),
      facts: span(s),
    })}${s.story ? `<div class="based zoom"><span class="based-l">In the story</span><a href="/stories/${esc(s.story.slug)}">${esc(s.story.title)}</a></div>` : ""}<a href="/clips/${esc(top.id)}" class="clip-fp big clip-top"><span class="clip-thumb"><img src="/clips/${esc(top.id)}.jpg" alt="" width="640" height="360">${top.seconds ? `<span class="clip-dur">${runTime(top.seconds)}</span>` : ""}</span><span class="clip-fp-b"><span class="clip-m">The newest, ${esc(dayWords(top.day))}</span><span class="clip-t">${esc(top.title)}</span>${top.dek ? `<span class="clip-q">${esc(top.dek)}</span>` : ""}</span></a>${rest.length ? `<div class="entr-list">${rest.map(clipRow).join("")}</div>` : ""}${
      pieces.length
        ? `<section class="sec" aria-labelledby="sb-w"><div class="sec-h"><h2 id="sb-w">Written here</h2></div>${entryList(pieces.slice(0, 6))}</section>`
        : ""
    }${lookFurther(s.name)}${
      others.length
        ? `<section class="sec" aria-labelledby="sb-o"><div class="sec-h"><h2 id="sb-o">Other subjects</h2><a href="/videos/on" class="sec-a">All subjects</a></div><div class="sy-rows">${others.map(subjectRow).join("")}</div></section>`
        : ""
    }`,
  });
}

/** Ways to look for more under the same name. */
export function lookFurther(name: string, money = false): string {
  const q = encodeURIComponent(name);
  return `<section class="sec look" aria-labelledby="lk-h"><div class="sec-h"><h2 id="lk-h">Look further</h2></div><div class="look-l"><a href="/said?q=${q}"><b>What was said</b><span>“${esc(name)}” in Question Period and the recordings</span></a>${money ? `<a href="/paid?q=${q}"><b>What was paid</b><span>“${esc(name)}” in federal grants and contributions</span></a>` : ""}<a href="/search?q=${q}"><b>The whole site</b><span>Pieces, research and videos</span></a></div></section>`;
}

/** The end of a clip's page: what to watch next, and where more is. */
export function afterClip(id: string, story: string | null | undefined): string {
  const { on, clips } = nextTo(id, story);
  if (!clips.length) return "";
  const head = on
    ? `<h2 id="cm-h">More on ${esc(on.name)}</h2>${on.clips.length > 7 || on.clips.length > clips.length ? `<a href="${subjectHref(on)}" class="sec-a">All ${on.clips.length} clips</a>` : ""}`
    : '<h2 id="cm-h">Newest videos</h2><a href="/videos" class="sec-a">All videos</a>';
  return `<section class="sec clip-more" aria-labelledby="cm-h"><div class="sec-h">${head}</div><ul class="clip-grid">${clips.slice(0, 6).map(card).join("")}</ul></section>`;
}
