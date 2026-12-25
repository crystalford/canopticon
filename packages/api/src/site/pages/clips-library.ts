// Admin's footage library (2026-12-09): search every recording the clipper
// has read by what was said, see who said it, where and when, open the full
// recording at that moment, and cut the stretch as a clip of its own.

import { on } from "../../addons/state";
import { setting } from "../../clips/data";
import { type HansardHit, hansardLink } from "../../clips/hansard";
export { hansardLink };
import { type FootageHit, stretchFor } from "../../clips/library";
import { esc, shell } from "../layout";
import { adminFrame, adminHead } from "./admin-frame";
import { clipsTabs } from "./clips-tabs";

const clock = (s: number) => {
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = Math.floor(s % 60);
  return h
    ? `${h}:${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}`
    : `${m}:${String(sec).padStart(2, "0")}`;
};

const MONTHS =
  "January February March April May June July August September October November December".split(
    " ",
  );
const dayWords = (d: string) => {
  const [y, m, dd] = d.split("-").map(Number);
  return y && m && dd ? `${dd} ${MONTHS[m - 1]} ${y}` : d;
};

/** Where to watch the moment in the full recording, where the source's
 *  player takes a time. */
function watchAt(h: FootageHit): string | null {
  if (!h.page_url) return null;
  if (h.source === "cpac")
    return h.page_url?.includes("cpac.ca") ? h.page_url : `${h.page_url}&t=${Math.floor(h.t)}s`;
  return h.page_url;
}

function hitRow(h: FootageHit, q: string): string {
  const where = setting({ source: h.source, source_title: h.title, reasons: "" });
  const st = stretchFor(h);
  const at = watchAt(h);
  const who = h.speaker
    ? `${esc(h.speaker)}${h.party ? `, ${esc(h.party)}` : ""}`
    : "Speaker not named";
  return `<li class="fl-hit"><p class="fl-text">${esc(h.text)}</p><p class="adm-k">${who}. ${esc(where.charAt(0).toUpperCase() + where.slice(1))}, ${esc(dayWords(h.day))}, at ${clock(h.t)}.${at ? ` <a href="${esc(at)}" rel="noopener" class="ulink">Full recording</a>` : ""}</p>
<form method="post" action="/op/admin/clips/library/cut" class="fl-cut"><input type="hidden" name="source" value="${esc(h.source_id)}"><input type="hidden" name="from" value="${st.from}"><input type="hidden" name="to" value="${st.to}"><input type="hidden" name="q" value="${esc(q)}"><button type="submit" class="btn sm">Cut this, ${clock(st.to - st.from)}</button></form></li>`;
}

/** "[battery] plants" → the matched words in bold. */
const marked = (snippet: string) => esc(snippet).replace(/\[([^\]]*)\]/g, "<b>$1</b>");

function hansardRow(h: HansardHit, q: string): string {
  const who = `${esc(h.name)}${h.detail ? `, ${esc(h.detail)}` : ""}${h.party ? ` (${esc(h.party)})` : ""}`;
  const fr =
    h.lang === "FR" ? " Spoken in French; the words are Hansard's English translation." : "";
  const at = h.clock ? ` About ${esc(h.clock)}.` : "";
  return `<li class="fl-hit fl-han"><p class="fl-text">${marked(h.snippet)}</p><p class="adm-k">${who}. ${esc(h.subject || "Oral questions")}, ${esc(dayWords(h.day))}.${at}${fr} <a href="${esc(hansardLink(h))}" rel="noopener" class="ulink">Hansard</a></p><details class="fl-more"><summary>All of it</summary>${h.text
    .split("\n")
    .map((p) => `<p>${esc(p)}</p>`)
    .join("")}</details>${
    h.lang === "FR"
      ? ""
      : !on("clips")
        ? ""
        : `<form method="post" action="/op/admin/clips/library/hansard" class="fl-cut"><input type="hidden" name="item" value="${esc(h.item_id)}"><input type="hidden" name="q" value="${esc(q)}"><button type="submit" class="btn sm">Find the video</button></form>`
  }</li>`;
}

/** Find this moment (2026-12-17): the words he heard, and a link if he has
 *  one, cut in one go. */
export function findCard(): string {
  return `<section class="adm-card fl-find" id="find"><h2 class="adm-h">Find a moment you saw</h2><p class="adm-k">Paste the words someone said. Add the link to the recording if you have it (a CPAC episode, a YouTube video from a channel we watch, or ParlVU): it is read first if it has not been. The stretch around the words is cut and shows on the Clips page.</p>
<form method="post" action="/op/admin/clips/find" class="fl-findf"><label class="vh" for="fl-fq">The words</label><textarea id="fl-fq" name="quote" rows="2" placeholder="It's quite modest… trade agreements, one views in the round" class="st-text"></textarea><label class="vh" for="fl-fl">Link</label><input id="fl-fl" type="url" name="link" placeholder="Link to the recording, if you have it" autocomplete="off" class="st-input"><button type="submit" class="btn sm primary">Find and cut it</button></form></section>`;
}

export function renderFootageLibrary(a: {
  q: string;
  hits: FootageHit[];
  size: { lines: number; recordings: number };
  flash: { error?: string | undefined; done?: string | undefined };
  /** "video" (the clipper's recordings) or "hansard" (the record, 2016 on). */
  in?: "video" | "hansard";
  name?: string;
  hansard?: HansardHit[];
  hansardSize?: { sittings: number; items: number; first: string; last: string } | undefined;
}): string {
  const inH = a.in === "hansard";
  const note = a.flash.error
    ? `<div class="adm-flash bad">${esc(a.flash.error)}</div>`
    : a.flash.done
      ? `<div class="adm-flash">${esc(a.flash.done)}</div>`
      : "";
  const tabs =
    !on("recordings") || !on("hansard")
      ? ""
      : `<nav class="fl-tabs" aria-label="Where to search"><a href="/admin/clips/library?q=${encodeURIComponent(a.q)}"${inH ? "" : ' aria-current="page"'}>Video</a><a href="/admin/clips/library?in=hansard&amp;q=${encodeURIComponent(a.q)}"${inH ? ' aria-current="page"' : ""}>Hansard, 2016 on</a></nav>`;
  const form = `<form method="get" action="/admin/clips/library" class="fl-form">${inH ? '<input type="hidden" name="in" value="hansard">' : ""}<label class="vh" for="fl-q">Search what was said</label><input id="fl-q" type="search" name="q" value="${esc(a.q)}" placeholder="Words someone said, or a &quot;phrase in quotes&quot;" autocomplete="off">${inH ? `<label class="vh" for="fl-n">Member</label><input id="fl-n" class="fl-name" type="search" name="name" value="${esc(a.name ?? "")}" placeholder="Member, if you like" autocomplete="off">` : ""}<button type="submit" class="btn sm primary">Search</button></form>`;
  const hs = a.hansardSize;
  const hansardResults = a.q
    ? (a.hansard ?? []).length
      ? `<ol class="fl-list">${(a.hansard ?? []).map((h) => hansardRow(h, a.q)).join("")}</ol>`
      : `<p class="adm-q">Nothing in Question Period matches “${esc(a.q)}”${a.name ? ` from ${esc(a.name)}` : ""}. Try fewer words.</p>`
    : `<p class="adm-q">Search everything said in Question Period${hs?.items ? `, ${dayWords(hs.first)} to ${dayWords(hs.last)}` : ""}, by words, subject or member. Each answer links to its page in Hansard.</p>`;
  const results = inH
    ? hansardResults
    : a.q
      ? a.hits.length
        ? `<ol class="fl-list">${a.hits.map((h) => hitRow(h, a.q)).join("")}</ol>`
        : `<p class="adm-q">Nothing said matches “${esc(a.q)}”. Try fewer words, or one name.</p>`
      : `<p class="adm-q">Search by a name, a subject or words someone said. Every recording the clipper reads is here: the House, the Senate, committees, the Fed, the UN, the European Commission, the Pentagon, NASA and CPAC.</p>`;
  const sub = inH
    ? hs?.items
      ? `${hs.items.toLocaleString("en-CA")} questions and answers from ${hs.sittings.toLocaleString("en-CA")} sittings of the House, each with who said it, the subject and the day.`
      : "Hansard's Question Period has not been read in yet."
    : `${a.size.lines.toLocaleString("en-CA")} sentences from ${a.size.recordings.toLocaleString("en-CA")} recordings, each with who said it and when.`;
  const body = `${adminHead("What was said", sub)}${clipsTabs("library")}${note}
${on("clips") ? findCard() : ""}
<section class="adm-card">${tabs}${form}${results}</section>`;
  return shell({
    title: "What was said",
    description: "Search every recording the clipper has read.",
    path: "/admin/clips/library",
    signedIn: true,
    noindex: true,
    app: true,
    mainClass: "adm-page",
    body: adminFrame("search", body),
  });
}
