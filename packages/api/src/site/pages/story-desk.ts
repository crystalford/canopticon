// Admin's story desk (2026-12-10): the running stories the clipper found in
// the last two weeks, best first, with what has been written on each and a
// button that starts a writing conversation seeded with everything the
// clipper holds on it (clips/desk.ts).

import { on } from "../../addons/state";
import { DESK_DAYS, DESK_MIN_SCORE, type DeskStory } from "../../clips/desk";
import { esc, shell } from "../layout";
import { adminFrame, adminHead } from "./admin-frame";
import { clipsTabs } from "./clips-tabs";

const dayWords = (d: string) => {
  const t = new Date(`${d}T12:00:00Z`);
  return Number.isNaN(t.getTime())
    ? d
    : t.toLocaleDateString("en-CA", { day: "numeric", month: "long", timeZone: "UTC" });
};

const span = (s: DeskStory) =>
  s.first === s.last ? dayWords(s.first) : `${dayWords(s.first)} to ${dayWords(s.last)}`;

function storyCard(s: DeskStory): string {
  const story = esc(s.story);
  const clips = s.clips
    .slice(0, 4)
    .map(
      (c) =>
        `<li><a href="/admin/clips/${esc(c.id)}" class="ulink">${esc(c.headline ?? c.speaker ?? "A clip")}</a> <span class="adm-k">${esc(dayWords(c.day))}, scored ${c.post_score ?? "?"}${s.unwritten.includes(c) ? "" : ", has a piece"}</span></li>`,
    )
    .join("");
  const more = s.clips.length > 4 ? `<li class="adm-k">and ${s.clips.length - 4} more</li>` : "";
  const written = s.pieces.length
    ? `<p class="adm-k">Written: ${s.pieces.map((p) => `<a href="/articles/${esc(p.slug)}" class="ulink">${esc(p.title)}</a>`).join(", ")}</p>`
    : `<p class="adm-k">Nothing written on it yet.</p>`;
  const file = s.file
    ? `<p class="adm-k">Story file: <a href="/files/${esc(s.file.slug)}" class="ulink">${esc(s.file.title)}</a></p>`
    : "";
  const hidden = `<input type="hidden" name="story" value="${story}">`;
  const started = s.draftId
    ? `<a href="/admin/write/${esc(s.draftId)}" class="btn sm primary">Open the conversation</a>`
    : `${on("pieces") ? `<form method="post" action="/op/admin/clips/stories/write">${hidden}<input type="hidden" name="mode" value="article"><button type="submit" class="btn sm primary">Write a piece</button></form>` : ""}${on("research") ? `<form method="post" action="/op/admin/clips/stories/write">${hidden}<input type="hidden" name="mode" value="research"><button type="submit" class="btn sm">Research it</button></form>` : ""}`;
  const follow = `<a href="/admin/stories/new?${esc(new URLSearchParams({ title: s.story, clip: s.story }).toString())}" class="btn sm">Start a project</a>`;
  const aside =
    s.status === "aside"
      ? `<form method="post" action="/op/admin/clips/stories/mark">${hidden}<input type="hidden" name="status" value="open"><button type="submit" class="btn sm ghost">Put it back</button></form>`
      : `<form method="post" action="/op/admin/clips/stories/mark">${hidden}<input type="hidden" name="status" value="aside"><button type="submit" class="btn sm ghost">Set aside</button></form>`;
  const count = s.unwritten.length
    ? `${s.unwritten.length} of ${s.clips.length} clip${s.clips.length === 1 ? "" : "s"} with no piece`
    : `${s.clips.length} clip${s.clips.length === 1 ? "" : "s"}, all with a piece`;
  return `<section class="adm-card sd"><div class="sd-h"><h2 class="sec-h">${story}</h2><span class="adm-k">${esc(span(s))}, ${count}, best score ${s.best}</span></div>${s.big ? `<p class="sd-big"><span class="adm-tag ok">Big today</span> One of today's biggest stories, carried by ${s.big.outlets} outlets: ${esc(s.big.title)}</p>` : ""}<ul class="sd-c">${clips}${more}</ul>${written}${file}<div class="cc-acts">${started}${follow}${aside}<a href="/admin/clips/stories/brief?story=${encodeURIComponent(s.story)}" class="btn sm ghost">See what it would be given</a></div></section>`;
}

export function renderStoryDesk(a: {
  stories: DeskStory[];
  flash: { error?: string | undefined; done?: string | undefined };
  /** The stories with a page of their own, as rows (pages/story-admin.ts). */
  doors?: string;
  /** What his clips are about that no story covers yet, drawn. */
  subjects?: string;
}): string {
  const note = a.flash.error
    ? `<div class="adm-flash bad">${esc(a.flash.error)}</div>`
    : a.flash.done
      ? `<div class="adm-flash">${esc(a.flash.done)}</div>`
      : "";
  const open = a.stories.filter((s) => s.status !== "aside" && s.unwritten.length);
  const covered = a.stories.filter((s) => s.status !== "aside" && !s.unwritten.length);
  const aside = a.stories.filter((s) => s.status === "aside");
  const fold = (title: string, list: DeskStory[]) =>
    list.length
      ? `<details class="sd-fold"><summary>${esc(title)} (${list.length})</summary>${list.map(storyCard).join("")}</details>`
      : "";
  const clips = on("clips")
    ? `<details class="sd-fold"><summary>Write or research from your clips (${a.stories.length})</summary><p class="adm-q">What the clips of the last ${DESK_DAYS} days scored ${DESK_MIN_SCORE} or more were about, those with nothing written on them first. Each button starts a chat that is given the clips and what is already on file.</p>${open.map(storyCard).join("") || '<section class="adm-card"><p class="adm-q">Every story in the last two weeks has a piece behind it.</p></section>'}${fold("Written about already", covered)}${fold("Set aside", aside)}</details>`
    : "";
  const body = `${adminHead(
    "Projects",
    "Everything you have on one thing, in one place: its research, what you kept and what you made. New clips, pieces and cards about it file themselves.",
    '<a href="/admin/stories/new" class="btn primary">Start a project</a>',
  )}${clipsTabs("stories")}${note}${a.doors ?? ""}${a.subjects ?? ""}${clips}`;
  return shell({
    title: "Projects",
    description: "What there is on each project.",
    path: "/admin/clips/stories",
    signedIn: true,
    noindex: true,
    app: true,
    mainClass: "adm-page",
    body: adminFrame("stories", body),
  });
}

/** The brief as it would be sent, to read before starting. */
export function renderStoryBrief(story: string, brief: string): string {
  const body = `${adminHead(
    story,
    "What a conversation started from this story is given as its first message.",
    `<a href="/admin/clips/stories" class="btn sm ghost">Back to the projects</a>`,
  )}<section class="adm-card"><pre class="sd-brief">${esc(brief)}</pre></section>`;
  return shell({
    title: `The brief: ${story}`,
    description: "A story's brief.",
    path: "/admin/clips/stories/brief",
    signedIn: true,
    noindex: true,
    app: true,
    mainClass: "adm-page",
    body: adminFrame("stories", body),
  });
}
