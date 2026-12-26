// /admin/digest (2026-12-01): the weekly email before it goes — the pieces it
// carries, how many readers get which, the email as a reader would see it,
// and the one Send button. Signed-in only.

import { digestHtml, digestSubject, subscriberLinks } from "../digest";
import { type DigestModel, perReader } from "../digest-data";
import { esc, shell } from "../layout";
import { shortDate } from "../theme";
import { adminFrame, adminHead } from "./admin-frame";
import { publishedBack } from "./clips-tabs";

/** Why it cannot go yet, for a person: the sender names the missing key. */
const blockedWords = (why: string) =>
  /MAILING_ADDRESS/.test(why)
    ? "It can't send yet. Canada's anti-spam law asks for a mailing address in every email, and there isn't one set."
    : /RESEND/.test(why)
      ? 'It can\'t send yet. The service that sends it, Resend, is not connected. The steps are under Email in <a href="/admin/settings" class="ulink">Accounts</a>.'
      : `It can't send yet: ${esc(why)}.`;

export function renderDigestPreview(m: DigestModel): string {
  const readers = perReader(m);
  const sample = digestHtml(m.items, subscriberLinks("reader@example.com", "preview"));
  const rows = m.items
    .map((i) => {
      const n = readers.filter((r) => r.items.includes(i)).length;
      return `<li><a href="${esc(i.url)}" class="ulink">${esc(i.title)}</a> <span class="muted">${esc(i.label)} · ${esc(i.topic)} · ${esc(shortDate(i.date))} · ${n} ${n === 1 ? "reader" : "readers"}</span></li>`;
    })
    .join("");
  const send = m.blocked
    ? `<p class="d-flash bad">${blockedWords(m.blocked)}</p>`
    : readers.length
      ? `<form method="post" action="/op/admin/digest/send"><button type="submit" class="btn primary">Send to ${readers.length} ${readers.length === 1 ? "reader" : "readers"}</button> <span class="muted">There is no undo once it goes.</span></form>`
      : `<p class="muted">No confirmed reader's picks include these pieces, so nothing would be sent.</p>`;
  const body = `${publishedBack()}${adminHead("Weekly email", "This week's email, before it goes to anyone.")}<div class="col prose"><p>Subject: <strong>${esc(digestSubject(m.items))}</strong></p><p>${m.subscribers.length} confirmed ${m.subscribers.length === 1 ? "subscriber" : "subscribers"}${m.pending ? `, ${m.pending} waiting to confirm` : ""}. Each reader gets only the pieces in the topics and kinds they picked.</p>${send}<h2>What it carries</h2><ul>${rows || "<li>Nothing new since the last email.</li>"}</ul><h2>As a reader who follows everything sees it</h2><iframe title="The email" srcdoc="${esc(sample)}" style="width:100%;height:900px;border:1px solid var(--hair);border-radius:14px;background:#fff"></iframe></div>`;
  return shell({
    title: "This week's email",
    description: "The weekly email before it is sent.",
    path: "/admin/digest",
    noindex: true,
    signedIn: true,
    app: true,
    mainClass: "adm-page",
    body: adminFrame("published", body),
  });
}
