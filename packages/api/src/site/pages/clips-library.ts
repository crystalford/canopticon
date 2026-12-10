// Admin's footage library (2026-12-09): search every recording the clipper
// has read by what was said, see who said it, where and when, open the full
// recording at that moment, and cut the stretch as a clip of its own.

import { setting } from "../../clips/data";
import { type FootageHit, stretchFor } from "../../clips/library";
import { esc, shell } from "../layout";
import { adminFrame, adminHead } from "./admin-frame";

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
  if (h.source === "cpac") return `${h.page_url}&t=${Math.floor(h.t)}s`;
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

export function renderFootageLibrary(a: {
  q: string;
  hits: FootageHit[];
  size: { lines: number; recordings: number };
  flash: { error?: string | undefined; done?: string | undefined };
}): string {
  const note = a.flash.error
    ? `<div class="adm-flash bad">${esc(a.flash.error)}</div>`
    : a.flash.done
      ? `<div class="adm-flash">${esc(a.flash.done)}</div>`
      : "";
  const form = `<form method="get" action="/admin/clips/library" class="fl-form"><label class="vh" for="fl-q">Search what was said</label><input id="fl-q" type="search" name="q" value="${esc(a.q)}" placeholder="Words someone said, or a &quot;phrase in quotes&quot;" autocomplete="off"><button type="submit" class="btn sm primary">Search</button></form>`;
  const results = a.q
    ? a.hits.length
      ? `<ol class="fl-list">${a.hits.map((h) => hitRow(h, a.q)).join("")}</ol>`
      : `<p class="adm-q">Nothing said matches “${esc(a.q)}”. Try fewer words, or one name.</p>`
    : `<p class="adm-q">Search by a name, a subject or words someone said. Every recording the clipper reads is here: the House, the Senate, committees, the Fed, the UN, the European Commission, the Pentagon, NASA and CPAC.</p>`;
  const body = `${adminHead(
    "Footage library",
    `${a.size.lines.toLocaleString("en-CA")} sentences from ${a.size.recordings.toLocaleString("en-CA")} recordings, each with who said it and when.`,
    '<a href="/admin/clips" class="btn sm ghost">Back to Clips</a>',
  )}${note}
<section class="adm-card">${form}${results}</section>`;
  return shell({
    title: "Footage library",
    description: "Search every recording the clipper has read.",
    path: "/admin/clips/library",
    signedIn: true,
    noindex: true,
    app: true,
    mainClass: "adm-page",
    body: adminFrame("clips", body),
  });
}
