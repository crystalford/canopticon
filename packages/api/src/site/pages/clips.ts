// /clips and /clips/<id> (2026-12-08): one clip a day from Parliament and
// CPAC, chosen by the clipper (src/clips/), with the words as captioned, who
// said them, where and when, a link to the full recording, and the pieces on
// this site that bear on it. House video is reproduced under the Speaker's
// permission: accurate, not presented as official.

import { type ClipRow, clipTitle, dayWords, setting, sourceLink } from "../../clips/data";
import { esc, pageHead, shell } from "../layout";

const SPEAKER_NOTE =
  "House of Commons proceedings, reproduced under the Speaker's permission. This is not an official record; the official record is Hansard.";

const related = (r: ClipRow) => {
  try {
    return JSON.parse(r.related || "[]") as Array<{ route: string; title: string }>;
  } catch {
    return [];
  }
};

function card(r: ClipRow): string {
  return `<li class="clip-c"><a href="/clips/${r.id}" class="clip-a"><span class="clip-thumb"><img src="/clips/${r.id}.jpg" alt="" loading="lazy" width="320" height="180"></span><span class="clip-t">${esc(clipTitle(r))}</span>${r.quote ? `<span class="clip-q">“${esc(r.quote)}”</span>` : ""}</a></li>`;
}

export function renderClips(rows: ClipRow[], opts: { signedIn?: boolean } = {}): string {
  const body = `${pageHead({
    title: "Videos",
    label: "Videos",
    dek: "Clips from the House of Commons, its committees and CPAC's coverage, with the words as captioned and a link to the full recording.",
  })}<div class="col-wide">${
    rows.length
      ? `<div class="sec-h"><h2>From Parliament</h2></div><ul class="clip-grid">${rows.map(card).join("")}</ul>`
      : '<p class="clip-none">The first clip will appear here after the next sitting day.</p>'
  }<p class="clip-src">${esc(SPEAKER_NOTE)}</p></div>`;
  return shell({
    title: "Videos",
    description:
      "Clips from the House of Commons, its committees and CPAC, with the words as captioned and a link to the full recording.",
    path: "/videos",
    nav: "videos",
    signedIn: opts.signedIn ?? false,
    body,
  });
}

export function renderClip(r: ClipRow, opts: { signedIn?: boolean } = {}): string {
  const title = clipTitle(r);
  const src = sourceLink(r);
  const rel = related(r);
  const dur =
    r.clip_start !== null && r.clip_end !== null ? Math.round(r.clip_end - r.clip_start) : null;
  const ld = {
    "@context": "https://schema.org",
    "@type": "VideoObject",
    name: title,
    description: r.quote ?? r.text.slice(0, 200),
    uploadDate: r.day,
    contentUrl: `https://canopticon.com/clips/${r.id}.mp4`,
    thumbnailUrl: `https://canopticon.com/clips/${r.id}.jpg`,
    ...(dur ? { duration: `PT${dur}S` } : {}),
    transcript: r.text,
    publisher: { "@type": "Organization", name: "Canopticon", url: "https://canopticon.com" },
  };
  const body = `<article class="rpage clip-page"><header class="rp-head"><p class="kline"><a href="/videos">Videos</a>, ${esc(setting(r))}</p><h1 class="h-display">${esc(title)}</h1></header>
<div class="clip-v"><video controls playsinline preload="metadata" poster="/clips/${r.id}.jpg" src="/clips/${r.id}.mp4"></video></div>
<div class="col prose">
<h2>What was said</h2>
<p class="clip-words">${esc(r.text)}</p>
${r.context ? `<h2>What the record shows</h2><p>${esc(r.context)}</p>` : ""}
${rel.length ? `<h2>On this site</h2><ul>${rel.map((x) => `<li><a href="${esc(x.route)}" class="ulink">${esc(x.title)}</a></li>`).join("")}</ul>` : ""}
<h2>Source</h2>
<p>${esc(r.source === "cpac" ? r.source_title : `${r.source_title}, ${dayWords(r.day)}`)}.${src ? ` <a href="${esc(src.href)}" class="ulink" rel="noopener">${esc(src.label)}</a>.` : ""}</p>
<p class="clip-src">${r.source === "cpac" ? "Video from CPAC, shown for news reporting with the source named. Captions are CPAC's own, word for word." : `${esc(SPEAKER_NOTE)} Captions are the House's closed captions, word for word.`}</p>
</div></article>`;
  return shell({
    title,
    description: r.quote ? `“${r.quote}”` : title,
    path: `/clips/${r.id}`,
    nav: "videos",
    ogType: "article",
    signedIn: opts.signedIn ?? false,
    head: `<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, "\\u003c")}</script>
<meta property="og:video" content="https://canopticon.com/clips/${r.id}.mp4" />
<meta property="og:video:type" content="video/mp4" />`,
    body,
  });
}
