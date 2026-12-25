// Admin's This week in Parliament (2026-12-10): each week's programme, its
// stories, the joined video, and the written post drafted for Substack, to
// copy and publish there (Buffer posts Notes only; the week's video goes out
// as a Note on its own).

import type { WeekPlan, WeekRow } from "../../clips/week";
import { esc, shell } from "../layout";
import { adminFrame, adminHead } from "./admin-frame";
import { publishedBack } from "./clips-tabs";

export function renderWeekPage(a: {
  weeks: Array<WeekRow & { status?: string | null; substack?: string | null }>;
  flash: { error?: string | undefined; done?: string | undefined };
}): string {
  const note = a.flash.error
    ? `<div class="adm-flash bad">${esc(a.flash.error)}</div>`
    : a.flash.done
      ? `<div class="adm-flash">${esc(a.flash.done)}</div>`
      : "";
  const weeks = a.weeks
    .map((w, i) => {
      let plan: WeekPlan | null = null;
      try {
        plan = JSON.parse(w.plan) as WeekPlan;
      } catch {}
      const video = w.clip_id
        ? w.status === "cut"
          ? `<video controls playsinline preload="metadata" src="/clips/${esc(w.clip_id)}.mp4" class="wk-v"></video><p class="adm-k"><a href="/admin/clips/${esc(w.clip_id)}" class="ulink">The video's page in Admin</a>${w.substack ? " · Posted to Substack as a Note" : ""}</p>`
          : `<p class="adm-k">The video is ${w.status === "failed" ? "not cut: it failed. Open it to try again" : "being cut"}. <a href="/admin/clips/${esc(w.clip_id)}" class="ulink">Open it</a></p>`
        : "";
      const stories = plan
        ? `<ol class="wk-s">${plan.stories.map((s) => `<li><strong>${esc(s.heading)}</strong> <span class="adm-k">${s.segments.length} stretch${s.segments.length === 1 ? "" : "es"}</span><p>${esc(s.summary)}</p></li>`).join("")}</ol>`
        : "";
      const id = `wk-${esc(w.week)}`;
      return `<section class="adm-card wk"><h2 class="sec-h">This week in Parliament, ${esc(w.span)}${w.week.startsWith("test-") ? " (a test, off the site)" : ""}</h2>${plan?.intro ? `<p>${esc(plan.intro)}</p>` : ""}${video}${stories}<details class="wk-post"${i === 0 ? " open" : ""}><summary>The post for Substack</summary><p class="adm-k">Copy it into a new Substack post. The links point to each story's clip and the pieces behind it.</p><textarea id="${id}" rows="18" readonly>${esc(w.post)}</textarea><div class="cc-acts"><button type="button" class="btn sm" data-copy-target="${id}">Copy</button></div></details></section>`;
    })
    .join("");
  const body = `${publishedBack()}${adminHead(
    "This week in Parliament",
    "Every Friday after Question Period, the week's cuts are arranged into its stories: one video with a title at each story, and a post for Substack.",
    `<form method="post" action="/op/admin/clips/week"><button type="submit" class="btn sm">Arrange this week now</button></form>`,
  )}${note}${weeks || '<section class="adm-card"><p class="adm-q">No week arranged yet. The first is arranged on Friday after Question Period, or now with the button above.</p></section>'}`;
  return shell({
    title: "This week in Parliament",
    description: "The week's programme and its post.",
    path: "/admin/clips/week",
    signedIn: true,
    noindex: true,
    app: true,
    mainClass: "adm-page",
    body: adminFrame("published", body),
  });
}
