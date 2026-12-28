// Words the Studio's pages share: what was just done, and the made video.

import { esc } from "../layout";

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
  if (a.status === "recorded" || a.status === "rendering")
    return `<div class="st-empty busy"><p>The ${esc(a.noun)} is being made from your recording. It takes a few minutes and carries on if you leave this page.</p></div>`;
  return `<div class="st-empty"><p>Once you record, the ${esc(a.noun)} is made here, wide for the site and X and tall for TikTok and Shorts.</p></div>`;
}
