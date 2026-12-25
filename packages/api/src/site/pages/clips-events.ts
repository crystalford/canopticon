// Admin's Events tab (2026-12-16, clips/events.ts): the event radar. What is on
// now, what is coming (each with what to watch, the sources that carry it and
// the angles to prepare, and a button that starts the research), the rate
// decisions as one table, and what each event of the last two months gave.

import {
  type ClipEvent,
  byStart,
  countdown,
  daysUntil,
  stateOf,
  whenWords,
} from "../../clips/events";
import { esc, shell } from "../layout";
import { adminFrame, adminHead } from "./admin-frame";
import { clipsTabs } from "./clips-tabs";

export interface EventsPage {
  events: ClipEvent[];
  /** Source key → its name, for the sources line. */
  names: Record<string, string>;
  off: Set<string>;
  /** Event id → the research conversation started for it. */
  prep: Record<string, string>;
  /** Event id → what the clipper read and cut in its window. */
  stats: Record<string, { recordings: number; read: number; cuts: number }>;
  flash: { error?: string | undefined; done?: string | undefined };
}

/** Rate decisions are shown as one table, not cards. */
const isRate = (e: ClipEvent) => e.kind === "Central bank";

function card(e: ClipEvent, a: EventsPage, now: Date): string {
  const state = stateOf(e, now);
  const srcs = e.sources
    .map((k) =>
      a.off.has(k)
        ? `<span class="ev-off" title="Switched off on Sources">${esc(a.names[k] ?? k)} (off)</span>`
        : esc(a.names[k] ?? k),
    )
    .join(", ");
  const list = (title: string, xs: string[]) =>
    xs.length
      ? `<div class="ev-sec"><h3>${title}</h3><ul>${xs.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></div>`
      : "";
  const st = a.stats[e.id];
  const harvest =
    st && (state === "on" || state === "harvest" || state === "past")
      ? `<p class="ev-stat">${st.recordings} recording${st.recordings === 1 ? "" : "s"} on it found, ${st.read} read, ${st.cuts} cut${st.cuts === 1 ? "" : "s"}.</p>`
      : "";
  const prep = a.prep[e.id]
    ? `<a class="btn sm" href="/admin/write/${esc(a.prep[e.id] ?? "")}">Open the research</a>`
    : state === "past"
      ? ""
      : `<form method="post" action="/op/admin/clips/events/prep"><input type="hidden" name="id" value="${esc(e.id)}"><button type="submit" class="btn sm${state === "soon" ? " primary" : ""}">Start the research</button></form>`;
  const chip = `<span class="ev-chip ev-${state}">${esc(countdown(e, now))}</span>`;
  return `<article class="adm-card ev-card" id="${esc(e.id)}"><div class="ev-top"><div><h2>${esc(e.name)}</h2><p class="ev-when">${esc(whenWords(e))}, ${esc(e.where)}</p></div>${chip}</div><p class="ev-why">${esc(e.why)}</p>${e.note ? `<p class="adm-q">${esc(e.note)}</p>` : ""}${harvest}<div class="ev-cols">${list("What to watch", e.watch)}${list("Angles to prepare", e.angles)}</div><p class="ev-src"><b>Sources:</b> ${srcs}${e.strong.length ? "" : ". On the calendar only: the clipper reads these sources as on any day."}</p><div class="ev-act">${prep}<a class="ulink" href="${esc(e.link)}" rel="noopener" target="_blank">Official page</a></div></article>`;
}

export function renderEventsPage(a: EventsPage, now = new Date()): string {
  const note = a.flash.error
    ? `<div class="adm-flash bad">${esc(a.flash.error)}</div>`
    : a.flash.done
      ? `<div class="adm-flash">${esc(a.flash.done)}</div>`
      : "";
  const all = byStart(a.events);
  const live = all.filter((e) => ["on", "harvest"].includes(stateOf(e, now)) && !isRate(e));
  const coming = all.filter(
    (e) => ["soon", "later"].includes(stateOf(e, now)) && !isRate(e) && daysUntil(e, now) <= 400,
  );
  const past = all
    .filter((e) => stateOf(e, now) === "past" && !isRate(e) && daysUntil(e, now) >= -60)
    .reverse();
  const rates = all.filter((e) => isRate(e) && stateOf(e, now) !== "past");
  const rateRows = rates
    .slice(0, 16)
    .map(
      (e) =>
        `<tr><td>${esc(whenWords(e))}</td><td>${esc(e.name)}</td><td>${esc(countdown(e, now))}</td></tr>`,
    )
    .join("");
  const section = (title: string, es: ClipEvent[], empty: string) =>
    `<h2 class="ev-h">${title}</h2>${es.length ? es.map((e) => card(e, a, now)).join("") : `<p class="adm-q">${empty}</p>`}`;
  const body = `${adminHead(
    "Coming up",
    "The dated events ahead: what to watch, the sources that carry them and the angles to prepare. While one is on, the clipper treats it as the day's biggest story.",
  )}${clipsTabs("events")}${note}${section("On now", live, "Nothing on the radar is on today.")}${section("Coming up", coming, "Nothing dated in the next year.")}<h2 class="ev-h">Rate decisions</h2><section class="adm-card"><p class="adm-k">The Bank of Canada and the US Federal Reserve. On each day the clipper reads the Governor's or the Chair's press conference first and plans it as an event.</p>${rateRows ? `<div class="sx-tw"><table class="sx-t"><thead><tr><th>When</th><th>What</th><th></th></tr></thead><tbody>${rateRows}</tbody></table></div>` : '<p class="adm-q">None dated.</p>'}</section>${past.length ? `<details class="ev-past"><summary>The last two months (${past.length})</summary>${past.map((e) => card(e, a, now)).join("")}</details>` : ""}`;
  return shell({
    title: "Events",
    description: "The event radar.",
    path: "/admin/clips/events",
    signedIn: true,
    noindex: true,
    app: true,
    mainClass: "adm-page",
    body: adminFrame("stories", body),
  });
}
