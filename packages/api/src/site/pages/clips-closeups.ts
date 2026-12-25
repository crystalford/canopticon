// Admin's Close-ups (2026-12-16): each close-up test beside the letterboxed
// vertical it would replace, to judge by looking before anything changes in
// what autopilot posts.

import type { CloseupTest } from "../../clips/closeup";
import { type ClipRow, clipHeadline } from "../../clips/data";
import { esc, shell } from "../layout";
import { adminFrame, adminHead } from "./admin-frame";
import { publishedBack } from "./clips-tabs";

const secs = (n: number | null) => (n === null ? "" : `${Math.round(n)} s`);

export function renderCloseups(tests: Array<CloseupTest & { clip: ClipRow | null }>): string {
  const cards = tests
    .map((t) => {
      const head = t.clip ? clipHeadline(t.clip) : t.id;
      if (t.error)
        return `<section class="adm-card"><h2 class="sec-h">${esc(head)}</h2><p class="pl-err">${esc(t.error)}</p></section>`;
      const letterbox = t.clip?.vertical_key
        ? `<figure><video controls playsinline preload="metadata" src="/clips/${esc(t.id)}-v.mp4"></video><figcaption><strong>As posted now</strong>The video across the middle on a blurred copy</figcaption></figure>`
        : "<figure><figcaption><strong>As posted now</strong>This clip has no vertical version.</figcaption></figure>";
      const found =
        t.found === 0
          ? "No person found in the frames looked at, so the crop is the middle."
          : `The speaker was found in ${t.found} of ${t.frames} frames looked at.`;
      return `<section class="adm-card"><h2 class="sec-h">${esc(head)}</h2><p class="adm-k">${esc(found)} <a href="/admin/clips/${esc(t.id)}" class="ulink">The clip in Admin</a></p><div class="cu-row">${letterbox}<figure><video controls playsinline preload="metadata" src="/clips/${esc(t.id)}-c.mp4"></video><figcaption><strong>Close-up</strong>${secs(t.seconds)}, as cut</figcaption></figure><figure><video controls playsinline preload="metadata" src="/clips/${esc(t.id)}-ct.mp4"></video><figcaption><strong>Close-up, pauses shortened</strong>${secs(t.tight)}${t.removed ? `, ${t.removed.toFixed(1)} s of silence taken out` : ", no long pauses found"}</figcaption></figure></div></section>`;
    })
    .join("");
  const body = `${publishedBack()}${adminHead(
    "Close-ups",
    "Tests of a vertical cut where the speaker fills the frame, with and without the long pauses. Nothing here is posted.",
  )}${cards || '<section class="adm-card"><p class="adm-q">No close-up tests yet.</p></section>'}<section class="adm-card"><h2 class="sec-h">How they are made</h2><p>A few frames across the cut go through object detection; the largest person in each is taken as the speaker, and the 9:16 window is centred on them for the whole cut. Shortening pauses takes out only silence: any pause longer than 0.7 seconds is cut down to 0.3 seconds, half after the last word and half before the next. Every word stays, at its own speed.</p></section>`;
  return shell({
    title: "Close-ups",
    description: "Close-up tests beside the letterboxed vertical.",
    path: "/admin/clips/closeups",
    signedIn: true,
    noindex: true,
    app: true,
    mainClass: "adm-page",
    body: adminFrame("published", body),
  });
}
