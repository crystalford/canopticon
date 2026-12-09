// Admin's Settings (2026-12-08): every connection in one place. The author
// could not find where the X keys went (they were at the foot of the Clips
// page); each key is pasted here, tested at once, stored encrypted and never
// shown again.

import { esc, shell } from "../layout";
import type { ShareModel } from "../share-data";
import { adminFrame, adminHead } from "./admin-frame";
import { clipConnections } from "./clips-admin";
import { accountsSection } from "./share";

export interface SettingsArgs {
  claude: boolean;
  apify: string | null;
  x: string | null;
  /** Buffer's key hint: the short-video accounts it found when connected. */
  buffer: string | null;
  accounts: ShareModel["accounts"];
  email: { key: boolean; address: boolean };
  flash: { error?: string | undefined; done?: string | undefined };
}

const mark = (on: boolean) =>
  `<span class="cl-mark${on ? " on" : ""}" aria-hidden="true">${on ? "✓" : "–"}</span>`;

function bufferRow(hint: string | null): string {
  return hint
    ? `<ul class="sh-accs"><li class="sh-acc">${mark(true)}<span class="sh-acc-n"><strong>Buffer</strong> is connected${hint.includes(":") ? `: ${esc(hint)}` : ""}</span><form method="post" action="/op/admin/clips/keys/drop"><input type="hidden" name="name" value="buffer_token"><button type="submit" class="btn sm ghost">Disconnect</button></form></li></ul>`
    : `<ul class="sh-accs"><li class="sh-acc">${mark(false)}<details class="sh-con"><summary><strong>Buffer</strong> is not connected. <span class="ulink">Connect it</span></summary><p class="cl-p">In Buffer, connect your TikTok, YouTube and Instagram accounts (the free plan takes three), then open <strong>Settings → API</strong>, create a key and paste it here. Reconnect after adding an account in Buffer so the list here is current.</p><form method="post" action="/op/admin/clips/keys/buffer" class="cl-keyform" autocomplete="off"><input name="token" type="text" placeholder="Buffer API key" required spellcheck="false" autocomplete="one-time-code" data-1p-ignore data-lpignore="true"><button type="submit" class="btn primary">Connect and test</button></form></details></li></ul>`;
}

export function renderSettings(a: SettingsArgs): string {
  const flash = a.flash.error
    ? `<div class="adm-flash bad">${esc(a.flash.error)}</div>`
    : a.flash.done
      ? `<div class="adm-flash">${esc(a.flash.done)}</div>`
      : "";
  const emailOn = a.email.key && a.email.address;
  const email = `<ul class="sh-accs"><li class="sh-acc">${mark(emailOn)}<span class="sh-acc-n"><strong>Weekly email</strong> ${
    emailOn
      ? "sends through Resend from hello@canopticon.com"
      : `is not sending yet: ${[!a.email.key && "the Resend key", !a.email.address && "a mailing address"].filter(Boolean).join(" and ")} ${!a.email.key && !a.email.address ? "are" : "is"} missing. Both are repository secrets the deploy passes to the site.`
  }</span></li></ul>`;
  const claude = `<a href="/admin/claude" class="ulink">${a.claude ? "Test or change the key" : "Connect it"}</a>`;
  const section = (id: string, title: string, note: string, inner: string) =>
    `<section class="adm-card adm-set" aria-labelledby="set-${id}"><div class="adm-set-h"><h2 id="set-${id}">${esc(title)}</h2><p>${note}</p></div>${inner}</section>`;
  const body = `${adminHead("Settings", "Connections and keys. Each is tested when you paste it, stored encrypted and never shown again.")}${flash}
${section("clips", "Clips and research", `Claude reads each Question Period, plans the cuts and runs the writing workspace (${claude}). X posts the clips you or autopilot queue, at most four a weekday. Apify reads CPAC's YouTube videos, which YouTube will not serve to the site directly.`, clipConnections(a))}
${section("shorts", "Short videos", "Each clip is also cut tall (1080 by 1920). Buffer sends it to the TikTok, YouTube and Instagram accounts connected in Buffer when you press Send on a clip.", bufferRow(a.buffer))}
${section("share", "Posting new pieces", "Bluesky and Mastodon post a new piece from the Share page with one button.", accountsSection({ accounts: a.accounts }))}
${section("email", "Email", "The weekly email to readers who follow the site.", email)}`;
  return shell({
    title: "Settings",
    description: "Admin settings: connections and keys.",
    path: "/admin/settings",
    noindex: true,
    signedIn: true,
    app: true,
    mainClass: "adm-page",
    body: adminFrame("settings", body),
  });
}
