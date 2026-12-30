// Starting a story, and choosing which one something found is kept for
// (2026-12-25, src/story/own.ts). Both are one short form: a name is all a
// story needs.

import type { MyStory } from "../../story/own";
import { esc, shell } from "../layout";
import { longDate } from "../theme";
import { adminFrame, adminHead } from "./admin-frame";

const page = (title: string, path: string, body: string) =>
  shell({
    title,
    description: "Admin: a project.",
    path,
    noindex: true,
    signedIn: true,
    app: true,
    mainClass: "adm-page",
    body: adminFrame("stories", body),
  });

const hidden = (o: Record<string, string>) =>
  Object.entries(o)
    .filter(([, v]) => v)
    .map(([k, v]) => `<input type="hidden" name="${k}" value="${esc(v)}">`)
    .join("");

export interface Typed {
  title: string;
  dek: string;
  names: string;
  /** The clipper's own name for it, whose clips are filed here. */
  clip: string;
  /** Something found, to keep for it from the start. */
  kind: string;
  ref: string;
  /** The search it was found with. */
  q: string;
  in: string;
}

const form = (t: Typed, first: boolean) =>
  `<form method="post" action="/op/stories/start" class="nst-f">${hidden({ clip: t.clip, kind: t.kind, ref: t.ref, q: t.q, in: t.in })}<label><b>What is the project?</b><input name="title" value="${esc(t.title)}" maxlength="90" required${first ? " autofocus" : ""} autocomplete="off" placeholder="The Brampton plant sale"></label><label><b>Names to look for</b> <span>Optional. Companies, people, bills or subjects, with commas between them. Payments, Question Period and the recordings are searched for each one.</span><input name="names" value="${esc(t.names)}" maxlength="900" autocomplete="off" placeholder="Stellantis, Roshel, Brampton plant"></label><label><b>What do you want to find out?</b><span>One line, if you know. The writer is given it.</span><input name="dek" value="${esc(t.dek)}" maxlength="240" autocomplete="off"></label><button type="submit" class="btn primary">Start the project</button></form>`;

const flash = (error: string | undefined) =>
  error ? `<div class="adm-flash bad" role="alert">${esc(error)}</div>` : "";

export function renderNewStory(t: Typed, error?: string): string {
  return page(
    "Start a project",
    "/admin/stories/new",
    `<p class="up-back"><a href="/admin/clips/stories">Projects</a></p>${adminHead("Start a project", "Only you can see it until you put it on the site.")}${flash(error)}<section class="adm-card nst">${form(t, true)}</section>`,
  );
}

/** Which story to keep something for. `found` is its words and its source. */
export function renderKeepFor(
  t: Typed,
  found: { title: string; about: string } | null,
  stories: MyStory[],
): string {
  const back = `/admin/search?${new URLSearchParams({ ...(t.q ? { q: t.q } : {}), ...(t.in ? { in: t.in } : {}) })}`;
  const head = `<p class="up-back"><a href="${esc(back)}">Search</a></p>${adminHead("Keep it for a project", "What you keep is what the writer is given.")}`;
  if (!found)
    return page(
      "Keep it for a project",
      "/admin/stories/keep",
      `${head}${flash("That is no longer in the record.")}`,
    );
  const words =
    found.title.length > 260
      ? `${found.title.slice(0, 260).replace(/\s+\S*$/, "")} …`
      : found.title;
  const pick = stories
    .map(
      (s) =>
        `<li><form method="post" action="/op/stories/${esc(s.slug)}/keep">${hidden({ from: "search", kind: t.kind, ref: t.ref, q: t.q, in: t.in })}<button type="submit"><b>${esc(s.title)}</b><span>${s.live ? "On the site" : "Only you"}</span></button></form></li>`,
    )
    .join("");
  return page(
    "Keep it for a project",
    "/admin/stories/keep",
    `${head}<section class="adm-card nst"><blockquote class="nst-q">${t.kind === "money" ? esc(words) : `“${esc(words)}”`}<cite>${esc(found.about.replace(/\d{4}-\d{2}-\d{2}/g, longDate))}</cite></blockquote>${pick ? `<div class="stp-h"><h2>Which project?</h2><a href="#new" class="btn sm">A new one</a></div><ul class="nst-l">${pick}</ul>` : ""}</section><section class="adm-card nst" id="new"><h2>${pick ? "Or start a new one" : "Start a project with it"}</h2>${form(t, false)}</section>`,
  );
}
