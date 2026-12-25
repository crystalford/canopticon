// /said (2026-12-17): search what was said, for anyone. Words in, who said
// them out: Hansard's Question Period since 2016, and the lines of the
// recordings the clipper has read (clips/said.ts), each linked to our clip
// or to the recording at its source.

import { type SaidAnswer, excerpt, saidSourceName, searchedWords } from "../../clips/said";
import { esc, pageHead, shell } from "../layout";
import { placeTabs } from "../types";
import { money } from "./records";

const dayLong = (d: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(d)
    ? new Date(`${d}T12:00:00Z`).toLocaleDateString("en-CA", {
        day: "numeric",
        month: "long",
        year: "numeric",
        timeZone: "UTC",
      })
    : d;

/** Text, escaped, with the searched words marked. Pure. */
export function marked(text: string, words: string[]): string {
  let h = esc(text);
  for (const w of words)
    h = h.replace(
      new RegExp(`(?<![&#])\\b(${w.replace(/[^\p{L}\p{N}]/gu, "")}\\w*)`, "giu"),
      "<mark>$1</mark>",
    );
  return h;
}

const EXAMPLES = ["Telesat", "carbon tax", '"Article 2"', "tariffs steel", "housing starts"];

export function renderSaid(
  a: SaidAnswer | null,
  opts: {
    signedIn?: boolean;
    where?: string;
    /** Federal agreements with whoever the words name (records/open.ts). */
    paid?: { count: number; total: number } | null;
  } = {},
): string {
  const q = a?.q ?? "";
  const where = opts.where ?? "all";
  const form = `<form class="said-f" method="get" action="/said" role="search"><label class="said-q"><span>Words someone said</span><input type="search" name="q" value="${esc(q)}" placeholder="e.g. Telesat, or &quot;a phrase in quotes&quot;" required autocomplete="off"></label><label class="said-w"><span>Said by <small>(optional)</small></span><input type="text" name="who" value="${esc(a?.who ?? "")}" placeholder="e.g. Poilievre" autocomplete="off"></label><label class="said-in"><span>Where</span><select name="in">${[
    ["all", "Everywhere"],
    ["hansard", "Hansard only"],
    ["video", "Recordings only"],
  ]
    .map(([v, n]) => `<option value="${v}"${where === v ? " selected" : ""}>${n}</option>`)
    .join("")}</select></label><button type="submit" class="btn primary">Search</button></form>`;

  let results = "";
  if (!a) {
    results = `<section class="said-tips"><h2>Try</h2><p class="said-ex">${EXAMPLES.map(
      (e) => `<a href="/said?q=${encodeURIComponent(e)}" class="chipb">${esc(e)}</a>`,
    ).join(
      " ",
    )}</p><p>Put a phrase in quotation marks to find those words together. Add a surname under Said by to find only what one person said.</p></section>`;
  } else {
    const words = searchedWords(q);
    const lines = a.lines.length
      ? `<ol class="said-l">${a.lines
          .map((l) => {
            const links = [
              l.clip
                ? `<a href="/clips/${esc(l.clip.id)}" class="btn sm primary">Watch the clip</a>`
                : "",
              l.href
                ? `<a href="${esc(l.href)}" class="btn sm" rel="noopener">The full recording</a>`
                : "",
            ].join("");
            return `<li><blockquote>${marked(excerpt(l.text, words), words)}</blockquote><p class="said-m"><b>${esc(l.speaker || "Speaker not named")}</b> <span>${esc(saidSourceName(l.source))}, ${esc(dayLong(l.day))}</span></p><p class="said-t">${esc(l.title)}</p>${links ? `<div class="said-a">${links}</div>` : ""}</li>`;
          })
          .join("")}</ol>`
      : '<p class="said-none">Nothing in the recordings matches.</p>';
    const hansard = a.hansard.length
      ? `<ol class="said-l">${a.hansard
          .map(
            (h) =>
              `<li><blockquote>${marked(excerpt(h.text, words), words)}</blockquote><p class="said-m"><b>${esc(h.name)}</b> <span>${esc([h.detail, h.party].filter(Boolean).join(", "))}</span></p><p class="said-t">${esc(dayLong(h.day))}${h.subject ? `, on ${esc(h.subject)}` : ""}${h.lang === "FR" ? ". Said in French: this is Hansard's English translation" : ""}</p><div class="said-a"><a href="${esc(h.href)}" class="btn sm" rel="noopener">Read it in Hansard</a></div></li>`,
          )
          .join("")}</ol>`
      : '<p class="said-none">Nothing in Hansard matches.</p>';
    const parts =
      where === "hansard"
        ? [["Hansard", hansard]]
        : where === "video"
          ? [["In the recordings", lines]]
          : [
              ["In the recordings", lines],
              ["In Hansard, Question Period since 2016", hansard],
            ];
    const paid = opts.paid
      ? `<p class="said-p"><a href="/paid?q=${encodeURIComponent(q)}&amp;in=recipient"><b>${esc(money(opts.paid.total))} in federal grants and contributions</b><span>${opts.paid.count.toLocaleString("en-CA")} ${opts.paid.count === 1 ? "agreement" : "agreements"} with “${esc(q.replace(/["“”]/g, ""))}” in the recipient's name</span></a></p>`
      : "";
    results = `${paid}${parts
      .map(([h, body]) => `<section class="said-s"><h2>${h}</h2>${body}</section>`)
      .join("")}`;
  }

  const body = `${pageHead({
    title: "Search what was said",
    trail: [["Videos", "/videos"], ["What was said"]],
    after: placeTabs("/said"),
    dek: "Type the words and find who said them: every Question Period in the House of Commons since 2016, and the recordings of Parliament, the Prime Minister, the US government, the United Nations and others read for this site's videos.",
  })}<div class="col-wide said">${form}${results}<p class="clip-src">Hansard is the House of Commons' published record. The recordings' words are their own captions or a machine transcript, and can be wrong: check the recording before quoting it. House and Senate video is used under the Speakers' permission: shown accurately, not as an official record, and not for financial gain.</p></div>`;
  return shell({
    title: q ? `“${q}”: what was said` : "Search what was said",
    description:
      "Find who said it: search Question Period in the House of Commons since 2016, and recordings of Parliament, the US government and the United Nations, each linked to the video or the record.",
    path: "/said",
    nav: "videos",
    signedIn: opts.signedIn ?? false,
    noindex: Boolean(a),
    body,
  });
}
