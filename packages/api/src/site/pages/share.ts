// Send it out (2026-12-03; on a piece's own page under Published since
// 2026-12-25). A post written from the piece's title and its one-sentence
// short version (no model), buttons that post it to the accounts connected
// here (Bluesky, Mastodon), and links that open X, LinkedIn, Threads, Reddit
// and Hacker News with the piece filled in. Nothing is posted until a button
// is pressed.

import { esc } from "../layout";
import { type SharePiece, X_LIMIT, countedLength, intents, longPost, shortPost } from "../share";
import { CHANNELS, type Channel } from "../share-accounts";
import type { ShareModel } from "../share-data";
import { shortDate } from "../theme";

/** Tall enough to show the post whole at the column's width. */
const rowsFor = (text: string) =>
  Math.min(
    12,
    text.split("\n").reduce((n, line) => n + Math.max(1, Math.ceil(line.length / 62)), 0) + 1,
  );

const idOf = (route: string) => route.replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "");

const CONNECT: Record<
  Channel,
  { how: string; a: string; aHint: string; b: string; bHint: string }
> = {
  bluesky: {
    how: "In Bluesky, open <strong>Settings → Privacy and security → App passwords</strong> and add one. An app password can post and cannot change the account; you can delete it there at any time. Never paste the account's own password.",
    a: "Handle",
    aHint: "name.bsky.social",
    b: "App password",
    bHint: "abcd-efgh-ijkl-mnop",
  },
  mastodon: {
    how: "On your Mastodon server, open <strong>Preferences → Development → New application</strong>, give it the scope <code>write:statuses</code> (and <code>read:accounts</code> so the site can check whose it is), save, and copy <strong>Your access token</strong>.",
    a: "Server",
    aHint: "mastodon.social",
    b: "Access token",
    bHint: "",
  },
};

/** The accounts posts can go to, shown on Settings. */
export function accountsSection(m: Pick<ShareModel, "accounts">): string {
  const rows = CHANNELS.map(({ id, name }) => {
    const as = m.accounts[id];
    const c = CONNECT[id];
    if (as)
      return `<li class="sh-acc"><span class="cl-mark on" aria-hidden="true">✓</span><span class="sh-acc-n"><strong>${name}</strong> posts as <code>${esc(as)}</code></span><form method="post" action="/op/admin/share/disconnect"><input type="hidden" name="channel" value="${id}"><button type="submit" class="btn sm ghost">Disconnect</button></form></li>`;
    return `<li class="sh-acc"><span class="cl-mark" aria-hidden="true">–</span><details class="sh-con"><summary><strong>${name}</strong> is not connected. <span class="ulink">Connect it</span></summary><p class="cl-p">${c.how} The site tests it at once, stores it encrypted and never shows it again.</p><form method="post" action="/op/admin/share/connect" class="cl-keyform" autocomplete="off"><input type="hidden" name="channel" value="${id}"><label class="vh" for="sh-${id}-a">${c.a}</label><input id="sh-${id}-a" name="a" type="text" placeholder="${esc(c.aHint || c.a)}" required spellcheck="false" autocapitalize="off" autocomplete="off"><label class="vh" for="sh-${id}-b">${c.b}</label><input id="sh-${id}-b" name="b" type="password" placeholder="${esc(c.bHint || c.b)}" required spellcheck="false" autocomplete="off"><button type="submit" class="btn primary">Connect and test</button></form></details></li>`;
  }).join("");
  return `<ul class="sh-accs">${rows}</ul><p class="cl-note">X, LinkedIn, Threads, Reddit and Hacker News are opened with the piece filled in; you press their own Post button.</p>`;
}

/** One piece's posts, on its page under Published. */
export function postCard(p: SharePiece, m: ShareModel): string {
  const id = idOf(p.route);
  const short = shortPost(p);
  const posted = (m.sends.get(p.route) ?? []).filter((s) => s.channel !== "done");
  const on = CHANNELS.filter((c) => m.accounts[c.id]);
  const buttons = on
    .map((c) => {
      const was = posted.some((s) => s.channel === c.id);
      return `<button type="submit" class="btn sm${was ? "" : " primary"}" name="channel" value="${c.id}">${was ? `Post to ${c.name} again` : `Post to ${c.name}`}</button>`;
    })
    .join("");
  const postedLines = posted
    .map((s) => {
      const name = CHANNELS.find((c) => c.id === s.channel)?.name ?? s.channel;
      const when = shortDate(s.at.slice(0, 10));
      return `<li>Posted to ${esc(name)}, ${esc(when)}${s.url ? `: <a href="${esc(s.url)}" class="ulink" rel="noopener">see it</a>` : ""}</li>`;
    })
    .join("");
  // A link whose words come from the box above carries the address it is
  // built on, so the page's script can rebuild it when the box is edited.
  const links = intents(p, short)
    .filter((i) => !(i.id === "bluesky" && m.accounts.bluesky))
    .map((i) => {
      const fromBox = i.carries === "the short post";
      const base = fromBox ? ` data-intent="${esc(i.href.replace(/text=.*$/, "text="))}"` : "";
      return `<a href="${esc(i.href)}" class="btn sm" target="_blank" rel="noopener"${base} title="Opens ${esc(i.name)} with ${esc(i.carries)}">${esc(i.name)}</a>`;
    })
    .join("");
  const done = (m.sends.get(p.route) ?? []).some((s) => s.channel === "done");
  return `<section class="adm-card sh-p" id="${id}"><h2>Send it out</h2><p class="adm-q">Written from its title and its one sentence. Change it, then post it. Nothing goes until you press a button.</p>
<form method="post" action="/op/admin/share/post" class="sh-f" data-share><input type="hidden" name="route" value="${esc(p.route)}"><div class="sh-l"><label for="${id}-t">The post</label><span class="sh-c" data-count-out>${countedLength(short)} of ${X_LIMIT}</span></div><textarea id="${id}-t" name="text" rows="${rowsFor(short)}" spellcheck="true" data-count>${esc(short)}</textarea><div class="sh-row">${buttons}<button type="button" class="btn sm" data-copy-target="${id}-t">Copy</button></div></form>${postedLines ? `<ul class="sh-was">${postedLines}</ul>` : ""}
<div class="sh-open"><span class="sh-open-l">Open it in</span>${links}</div>
<details class="sh-long"><summary>The longer post, for LinkedIn or a Reddit text post</summary><pre class="sh-pre" id="${id}-l">${esc(longPost(p))}</pre><button type="button" class="btn sm" data-copy-target="${id}-l">Copy</button></details>
${done ? `<form method="post" action="/op/admin/share/undo" class="sh-done"><input type="hidden" name="route" value="${esc(p.route)}"><span>Marked as sent.</span> <button type="submit" class="btn sm ghost">Take the mark off</button></form>` : `<form method="post" action="/op/admin/share/done" class="sh-done"><input type="hidden" name="route" value="${esc(p.route)}"><button type="submit" class="btn sm ghost">Mark as sent</button></form>`}</section>`;
}
