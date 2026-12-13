// The studio (2026-12-09, the author: commentary "should actually be built
// like a SaaS system … user friendly and well designed like an app, not like
// a makeshift cobbled together sort of addon"). One frame for the pages where
// he records himself (commentary on a clip, the news package): where he is
// (Clips, the clip, this), what it is and where it stands, the steps in order
// with the one to do next lit, and each step as its own panel.

import { esc } from "../layout";

export interface StudioStep {
  id: string;
  name: string;
  state: "done" | "now" | "todo";
}

export interface StudioStatus {
  word: string;
  tone: "ok" | "busy" | "bad" | "idle";
}

const STATUS: Record<string, StudioStatus> = {
  draft: { word: "Not recorded yet", tone: "idle" },
  recording: { word: "Recording not finished", tone: "bad" },
  recorded: { word: "Making the video", tone: "busy" },
  rendering: { word: "Making the video", tone: "busy" },
  done: { word: "Made", tone: "ok" },
  failed: { word: "The video could not be made", tone: "bad" },
};

export const statusOf = (s: string): StudioStatus => STATUS[s] ?? { word: s, tone: "idle" };

/** The steps with their states: everything before the first not done is
 *  done, that one is now, the rest to do. */
export function stepsOf(names: Array<[string, string, boolean]>): StudioStep[] {
  let found = false;
  return names.map(([id, name, done]) => {
    if (done && !found) return { id, name, state: "done" as const };
    if (!found) {
      found = true;
      return { id, name, state: "now" as const };
    }
    return { id, name, state: done ? ("done" as const) : ("todo" as const) };
  });
}

export function studioHead(a: {
  kind: string;
  clipId: string;
  clipTitle: string;
  /** Where the middle crumb goes, when it is not a clip's page. */
  crumbHref?: string;
  title: string;
  status: StudioStatus;
  steps: StudioStep[];
  action?: string;
}): string {
  const steps = a.steps
    .map(
      (s, i) =>
        `<li class="st-step ${s.state}"><a href="#${s.id}"><span class="st-n" aria-hidden="true">${s.state === "done" ? "✓" : i + 1}</span><span>${esc(s.name)}</span></a></li>`,
    )
    .join("");
  return `<header class="st-head">
<nav class="st-crumbs" aria-label="Where you are"><a href="/admin/clips">Clips</a><span aria-hidden="true">/</span><a href="${a.crumbHref ?? `/admin/clips/${a.clipId}`}">${esc(a.clipTitle)}</a><span aria-hidden="true">/</span><span>${esc(a.kind)}</span></nav>
<div class="st-title"><div><h1>${esc(a.title)}</h1><p class="st-status ${a.status.tone}"><span class="st-dot" aria-hidden="true"></span>${esc(a.status.word)}</p></div>${a.action ? `<div class="st-act">${a.action}</div>` : ""}</div>
<ol class="st-steps">${steps}</ol>
</header>`;
}

/** One step's panel. */
export function studioPanel(
  n: number,
  id: string,
  title: string,
  lead: string,
  body: string,
): string {
  return `<section class="st-panel" id="${id}"><header class="st-ph"><span class="st-pn" aria-hidden="true">${n}</span><div><h2>${esc(title)}</h2>${lead ? `<p>${lead}</p>` : ""}</div></header><div class="st-pb">${body}</div></section>`;
}

export function studioFlash(flash: {
  error?: string | undefined;
  done?: string | undefined;
}): string {
  return flash.error
    ? `<div class="adm-flash bad">${esc(flash.error)}</div>`
    : flash.done
      ? `<div class="adm-flash">${esc(flash.done)}</div>`
      : "";
}

/** The made video, played where he is, with what to do next. */
export function studioResult(a: {
  status: string;
  error: string | null;
  token: string;
  outId: string | null;
  cid: string;
  again?: string;
  noun: string;
  /** A tall version was made too (2026-12-13): shown beside the wide one. */
  tall?: boolean;
}): string {
  if (a.status === "done" && a.outId) {
    const wide = `<video class="st-video" controls playsinline preload="metadata" src="/clips/rec/${a.token}/out.mp4" poster="/clips/${a.outId}.jpg"></video>`;
    const shapes = a.tall
      ? `<div class="st-shapes"><figure>${wide}<figcaption>Wide: the site, YouTube, X</figcaption></figure><figure class="tall"><video class="st-video tall" controls playsinline preload="metadata" src="/clips/rec/${a.token}/out-v.mp4"></video><figcaption>Tall: TikTok, Shorts, Instagram</figcaption></figure></div>`
      : wide;
    return `<div class="st-result">${shapes}<div class="st-result-a"><p>The ${esc(a.noun)} is made and is off the site. Open it to put it on the site and send it out.</p><div class="st-row"><a href="/admin/clips/${a.outId}" class="btn primary">Open it</a>${a.again ?? ""}</div></div></div>`;
  }
  if (a.status === "failed")
    return `<div class="st-empty bad"><p>${esc(a.error ?? "It could not be made.")}</p><form method="post" action="/op/admin/clips/commentary/render"><input type="hidden" name="cid" value="${a.cid}"><button type="submit" class="btn primary">Try making it again</button></form></div>`;
  if (a.status === "recorded" || a.status === "rendering")
    return `<div class="st-empty busy"><p>The ${esc(a.noun)} is being made from your recording. It takes a few minutes, and carries on if you leave; the bar in the side column shows how far it has got.</p></div>`;
  return `<div class="st-empty"><p>Once you record, the ${esc(a.noun)} is made here, wide for the site and X and tall for TikTok and Shorts.</p></div>`;
}
