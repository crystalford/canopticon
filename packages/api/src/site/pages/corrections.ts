// /corrections: the corrections ledger (src/site/corrections.ts), newest
// first. A page outside the Library, like Privacy, with a plain label.

import { CORRECTIONS } from "../corrections";
import { esc, pageHead, shell } from "../layout";
import { longDate } from "../theme";

export function renderCorrections(opts: { signedIn?: boolean } = {}): string {
  const rows = CORRECTIONS.map((c) => {
    const title = c.route
      ? `<a href="${esc(c.route)}" class="ulink">${esc(c.title)}</a>`
      : esc(c.title);
    return `<li class="corr"><p class="corr-h"><span class="corr-k">${esc(c.kind)}</span>, ${esc(longDate(c.date))}</p><p class="corr-t">${title}</p><p>${esc(c.what)}</p></li>`;
  }).join("");
  const body = `${pageHead({
    title: "Corrections",
    label: "The site",
    dek: "Every published piece that has been corrected, replaced, retitled or withdrawn, with the date and what changed. Pieces that only gained material are not listed.",
  })}<div class="col prose"><ol class="corrs">${rows}</ol><p>To report an error, write to <a href="mailto:chris@canopticon.com" class="ulink">chris@canopticon.com</a>.</p></div>`;
  return shell({
    title: "Corrections",
    description:
      "Corrections, replacements, retitlings and withdrawals of pieces published on canopticon.com, with dates and what changed.",
    path: "/corrections",
    signedIn: opts.signedIn ?? false,
    body,
  });
}
