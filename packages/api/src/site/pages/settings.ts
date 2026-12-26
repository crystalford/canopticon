// Admin's Settings (2026-12-08): every connection in one place. The author
// could not find where the X keys went (they were at the foot of the Clips
// page); each key is pasted here, tested at once, stored encrypted and never
// shown again.

import { type AgentStatus, agentOnline, agoWords } from "../../clips/homefetch";
import { esc, shell } from "../layout";
import type { ShareModel } from "../share-data";
import { adminFrame, adminHead } from "./admin-frame";
import { clipConnections } from "./clips-admin";
import { clipsTabs } from "./clips-tabs";
import { type SocialArgs, socialSection } from "./settings-social";
import { accountsSection } from "./share";

export interface SettingsArgs {
  claude: boolean;
  apify: string | null;
  x: string | null;
  /** Buffer's key hint: the short-video accounts it found when connected. */
  buffer: string | null;
  /** The YouTube channel connected for direct uploads (2026-12-11). */
  youtube?: string | null;
  /** The second YouTube channel's name, when connected (2026-12-12). */
  youtube2?: string | null;
  /** The Kino Casino channel (kino.ts). */
  youtube3?: string | null;
  /** Whether the main channel's key may read YouTube Analytics (2026-12-15):
   *  null when not known yet. */
  ytAnalytics?: boolean | null;
  /** The same for the second channel's key (2026-12-16): each channel is
   *  reconnected on its own, so the fold stays until both can read. */
  ytAnalytics2?: boolean | null;
  /** Whether each channel's key may make playlists (2026-12-17). */
  ytPlaylists?: boolean | null;
  ytPlaylists2?: boolean | null;
  /** The Fact Check Tools key's hint (2026-12-17, clips/factcheck.ts). */
  factcheck?: string | null;
  /** Google Analytics (2026-12-17, site/traffic.ts): the property read and
   *  the ones the approved account can choose from; null when not connected. */
  ga?: {
    property: string | null;
    propertyName: string | null;
    properties: Array<{ id: string; name: string; account: string }>;
    /** Why the last look for properties failed, in Google's words. */
    error?: string | null;
    /** Search Console on the same key (2026-12-17). */
    sc?: { granted: boolean; site: string | null; error: string | null };
    /** Google Trends on the same key (2026-12-18, clips/trends.ts). */
    trends?:
      | { granted: boolean; at: string | null; error: string | null; terms: number }
      | undefined;
  } | null;
  /** The home downloader (2026-12-11): its status, and its install command
   *  right after it is set up. */
  fetcher?: { status: AgentStatus; hasToken: boolean; setup?: string | null };
  /** More networks posted to directly (2026-12-11, clips/social.ts). */
  social?: SocialArgs;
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

/** The home downloader (clips/homefetch.ts): whether it is running, what it
 *  fetched, and how to install it on the author's Windows computer. */
export function fetcherRow(f: NonNullable<SettingsArgs["fetcher"]>): string {
  const on = agentOnline(f.status);
  const st = f.status;
  const recent = st.recent.length
    ? `<details class="sh-con"><summary>Recent downloads</summary><ul class="cl-steps">${st.recent
        .map(
          (r) =>
            `<li>${esc(r.status === "done" ? "Done" : r.status === "failed" ? "Failed" : r.status === "claimed" ? "Downloading" : "Waiting")}: <a href="${esc(r.url)}" class="ulink" rel="noopener">${esc(r.source_id)}</a>${r.error && r.status !== "done" ? ` (${esc(r.error)})` : ""}</li>`,
        )
        .join("")}</ul></details>`
    : "";
  const cmd = (t: string) =>
    `powershell -NoProfile -ExecutionPolicy Bypass -Command "irm 'https://canopticon.com/fetcher/install.ps1?t=${t}' | iex"`;
  const setup = f.setup
    ? `<div class="adm-flash"><p><strong>Install it:</strong> on your Windows computer, open <strong>PowerShell</strong> (Start menu, type PowerShell), paste this line and press Enter. It installs into your own folder, needs no administrator rights, and starts by itself at sign-in.</p><p><code class="cl-cmd" id="fetcher-cmd">${esc(cmd(f.setup))}</code></p><p><button type="button" class="btn sm" data-copy-target="fetcher-cmd">Copy the line</button></p><p class="adm-k">This line holds the downloader's key, so it is shown only now. To see it again, make a new key below (the old one stops working).</p></div>`
    : "";
  const status = f.hasToken
    ? `${mark(on)}<span class="sh-acc-n"><strong>Home downloader</strong> ${on ? `is running (asked for work ${esc(agoWords(st.seenAt))}, version ${esc(st.version ?? "?")})` : st.seenAt ? `last asked for work ${esc(agoWords(st.seenAt))}: is the computer on?` : "is set up but has not asked for work yet"}. This week: ${st.done} downloaded, ${st.queued} waiting${st.failed ? `, ${st.failed} failed` : ""}.</span>`
    : `${mark(false)}<span class="sh-acc-n"><strong>Home downloader</strong> is not set up. It runs on your Windows computer and downloads the YouTube videos the clipper asks for (YouTube refuses cloud servers), for free.</span>`;
  return `<ul class="sh-accs"><li class="sh-acc">${status}<form method="post" action="/op/admin/fetcher/setup"><button type="submit" class="btn sm${f.hasToken ? " ghost" : " primary"}">${f.hasToken ? "Make a new key" : "Set it up"}</button></form></li></ul>${setup}${recent}<p class="adm-k">To remove it from the computer: <code>powershell -NoProfile -ExecutionPolicy Bypass -Command "irm https://canopticon.com/fetcher/uninstall.ps1 | iex"</code></p>`;
}

/** The Kino Casino channel (2026-12-20, clips/kino.ts): a third channel
 *  under the same Google login, for Kino Casino's clips only. */
export function kinoChannelRow(
  main: string | null | undefined,
  kino: string | null | undefined,
): string {
  if (kino)
    return `<ul class="sh-accs"><li class="sh-acc">${mark(true)}<span class="sh-acc-n"><strong>Kino Casino channel</strong>: <strong>${esc(kino)}</strong> takes Kino Casino's clips, and nothing else goes there</span><form method="post" action="/op/admin/clips/keys/drop"><input type="hidden" name="name" value="youtube3_oauth"><button type="submit" class="btn sm ghost">Disconnect</button></form></li></ul>`;
  if (!main)
    return `<ul class="sh-accs"><li class="sh-acc">${mark(false)}<span class="sh-acc-n"><strong>Kino Casino channel</strong>: connect the main YouTube channel first; the Kino channel uses the same Google app.</span></li></ul>`;
  return `<ul class="sh-accs"><li class="sh-acc">${mark(false)}<details class="sh-con"><summary><strong>Kino Casino channel</strong> is not connected, so Kino Casino's clips wait in Admin. <span class="ulink">Connect it</span></summary>
<ol class="cl-steps">
<li>In YouTube, make the channel if it is not made yet: signed in with the same Google account as ${esc(main)}, open your picture, then <strong>Settings → Add or manage your channels → Create a channel</strong>, and give it its name. (Or rename a channel you already have, under YouTube Studio's <strong>Customisation → Basic info</strong>.)</li>
<li>Back here, press <strong>Connect the Kino channel</strong>. Google's screen lists your own account and then each channel: pick the Kino channel, not ${esc(main)} or the second channel. Press Advanced and Go to canopticon.com if Google warns, tick every permission and press Continue.</li>
<li>Settings then shows the channel's name and @handle so you can check it is the right one. Nothing to paste: it uses the Google app you already connected.</li>
</ol>
<form method="post" action="/op/admin/clips/youtube/start"><input type="hidden" name="kino" value="1"><button type="submit" class="btn sm primary">Connect the Kino channel</button></form></details></li></ul>`;
}

/** Direct YouTube uploads (clips/youtube.ts): connected, or how to connect. */
export function youtubeRow(
  channel: string | null | undefined,
  second: string | null | undefined = null,
  analytics: boolean | null = true,
  analytics2: boolean | null = true,
  playlists: boolean | null = true,
  playlists2: boolean | null = true,
): string {
  // Each channel's key is approved on its own (2026-12-16: the fold had
  // gone once the main channel was reconnected, taking the second's button).
  const need1 = analytics !== true;
  const need2 = !!second && analytics2 !== true;
  // Watch time (2026-12-15): YouTube Analytics needs its own API switched on
  // in the Google project and a fresh approval with the new permission.
  const watchRow =
    channel && (need1 || need2)
      ? `<li class="sh-acc">${mark(false)}<details class="sh-con"${need1 ? "" : " open"}><summary><strong>Watch time</strong>: ${need1 ? "the site can't read how long people watch yet" : `read for ${esc(channel)}; ${esc(second ?? "the second channel")} still needs reconnecting`}. <span class="ulink">${need1 ? "Turn it on" : "Reconnect it"}</span></summary>
<ol class="cl-steps">
<li>Go to <strong>console.cloud.google.com</strong>, signed in with the account that owns the channel, and pick the project you made for Canopticon at the top of the page.</li>
<li>Open <strong>APIs &amp; Services → Library</strong>, search for <strong>YouTube Analytics API</strong>, open it and press <strong>Enable</strong>. (This is a different API from the YouTube Data API you enabled before.)</li>
<li>Come back here and press <strong>Reconnect YouTube</strong>. On Google's screen pick <strong>${esc(channel)}</strong>, press Advanced and Go to canopticon.com if Google warns, tick every permission (including <strong>View YouTube Analytics reports</strong>) and press Continue.</li>
${second ? `<li>Then press <strong>Reconnect the second channel</strong> and pick <strong>${esc(second)}</strong> the same way.</li>` : ""}
</ol>
<div class="sh-btns">${need1 ? '<form method="post" action="/op/admin/clips/youtube/start"><input type="hidden" name="reconnect" value="1"><button type="submit" class="btn sm primary">Reconnect YouTube</button></form>' : ""}${need2 ? `<form method="post" action="/op/admin/clips/youtube/start"><input type="hidden" name="reconnect" value="2"><button type="submit" class="btn sm${need1 ? "" : " primary"}">Reconnect the second channel</button></form>` : ""}</div></details></li>`
      : channel
        ? `<li class="sh-acc">${mark(true)}<span class="sh-acc-n"><strong>Watch time</strong> is read from YouTube Analytics for each upload, for the editor and the YouTube page</span></li>`
        : "";
  // Playlists by story (2026-12-17, clips/yt-playlists.ts): the plain
  // youtube permission, granted by a fresh approval. No new API to enable.
  const p1 = playlists !== true;
  const p2 = !!second && playlists2 !== true;
  const playlistRow =
    channel && (p1 || p2)
      ? `<li class="sh-acc">${mark(false)}<details class="sh-con" open><summary><strong>Playlists by story</strong>: ${p1 ? "YouTube needs one more permission before the site can make them" : `on for ${esc(channel)}; ${esc(second ?? "the second channel")} still needs reconnecting`}. <span class="ulink">Reconnect</span></summary>
<p class="cl-p">Once a story has two uploads on a channel, the site makes a playlist for it there and files each new upload on that story in it. It needs YouTube's permission to manage the channel's playlists. Nothing new to switch on in Google Cloud: the YouTube Data API is already on.</p>
<ol class="cl-steps">
${p1 ? `<li>Press <strong>Reconnect YouTube</strong>. On Google's screen pick <strong>${esc(channel)}</strong>, press Advanced and Go to canopticon.com if Google warns, tick every permission (including <strong>Manage your YouTube account</strong>) and press Continue.</li>` : ""}
${p2 ? `<li>Press <strong>Reconnect the second channel</strong> and pick <strong>${esc(second ?? "")}</strong> the same way.</li>` : ""}
<li>The uploads already made are filed into their playlists at the next check.</li>
</ol>
<div class="sh-btns">${p1 ? '<form method="post" action="/op/admin/clips/youtube/start"><input type="hidden" name="reconnect" value="1"><button type="submit" class="btn sm primary">Reconnect YouTube</button></form>' : ""}${p2 ? `<form method="post" action="/op/admin/clips/youtube/start"><input type="hidden" name="reconnect" value="2"><button type="submit" class="btn sm${p1 ? "" : " primary"}">Reconnect the second channel</button></form>` : ""}</div></details></li>`
      : channel
        ? `<li class="sh-acc">${mark(true)}<span class="sh-acc-n"><strong>Playlists by story</strong>: once a story has two uploads on a channel, they are filed in a playlist for it</span></li>`
        : "";
  // The second channel (2026-12-12): same Google app, picked on Google's
  // channel screen; its key uploads only there.
  const secondRow = second
    ? `<li class="sh-acc">${mark(true)}<span class="sh-acc-n"><strong>Second channel</strong>: <strong>${esc(second)}</strong> takes the clips scored 5 or 6, and the 7s and up once ${esc(channel ?? "the main channel")} has had its 10 for the day</span><form method="post" action="/op/admin/clips/keys/drop"><input type="hidden" name="name" value="youtube2_oauth"><button type="submit" class="btn sm ghost">Disconnect</button></form></li>`
    : `<li class="sh-acc">${mark(false)}<span class="sh-acc-n"><strong>Second channel</strong> for the clips scored 5 or 6, which skip ${esc(channel ?? "the main channel")}. Press Connect, then on Google's screen pick the other channel, not ${esc(channel ?? "the main one")}. Google's screen lists your own account (your name) and then each extra channel, sometimes under a name it had before you renamed it; count down your channels in YouTube's Switch account list to tell which is which. Settings then shows the channel's @handle so you can check.</span><form method="post" action="/op/admin/clips/youtube/start"><input type="hidden" name="second" value="1"><button type="submit" class="btn sm primary">Connect a second channel</button></form></li>`;
  return channel
    ? `<ul class="sh-accs"><li class="sh-acc">${mark(true)}<span class="sh-acc-n"><strong>YouTube</strong> uploads directly to <strong>${esc(channel)}</strong>, so YouTube no longer goes through Buffer</span><form method="post" action="/op/admin/clips/keys/drop"><input type="hidden" name="name" value="youtube_oauth"><button type="submit" class="btn sm ghost">Disconnect</button></form></li>${secondRow}${watchRow}${playlistRow}</ul>`
    : `<ul class="sh-accs"><li class="sh-acc">${mark(false)}<details class="sh-con"><summary><strong>YouTube</strong> is not connected directly, so YouTube goes through Buffer (three a day). <span class="ulink">Connect it</span></summary>
<ol class="cl-steps">
<li>Go to <strong>console.cloud.google.com</strong>, signed in with the Google account that owns the channel, and create a project (any name, such as Canopticon).</li>
<li>Under <strong>APIs &amp; Services → Library</strong>, find <strong>YouTube Data API v3</strong> and press <strong>Enable</strong>.</li>
<li>Open <strong>Google Auth Platform</strong> (in the menu, or APIs &amp; Services → OAuth consent screen) and press <strong>Get started</strong>: app name Canopticon, your email as the support email, audience <strong>External</strong>, your email as the contact, agree, and <strong>Create</strong>.</li>
<li>Open <strong>Branding</strong> and fill in: application home page <code>https://canopticon.com</code>, privacy policy <code>https://canopticon.com/privacy</code>, authorised domain <code>canopticon.com</code>, and your email as the developer contact. Leave the logo empty (a logo sends the app to Google for review). <strong>Save</strong>. Until this page is saved, Publish app stays greyed out.</li>
<li>Open <strong>Audience</strong>, press <strong>Publish app</strong> and <strong>Confirm</strong>, so it says <strong>In production</strong>: while it says Testing, Google ends the connection every seven days.</li>
<li>Open <strong>Clients</strong>, press <strong>Create client</strong>, choose <strong>Web application</strong>, and under Authorised redirect URIs press <strong>Add URI</strong> and paste <code>https://canopticon.com/op/admin/clips/youtube/callback</code>. Press <strong>Create</strong>, then copy the <strong>Client ID</strong> and <strong>Client secret</strong> at once: Google shows the secret in full only now.</li>
<li>Paste them into the boxes below and press <strong>Connect YouTube</strong>. Google asks you to choose the account and channel. It then warns that Google hasn't verified the app, which is expected for an app only you use: press <strong>Advanced</strong>, then <strong>Go to canopticon.com</strong>, tick the permissions and press <strong>Continue</strong>. It sends you back here.</li>
<li>In <strong>YouTube Studio → Settings → Channel → Feature eligibility</strong>, verify the channel if it offers it: YouTube caps how many videos an unverified channel can upload in a day.</li>
</ol>
<form method="post" action="/op/admin/clips/youtube/start" class="cl-keyform" autocomplete="off"><input name="clientId" type="text" placeholder="Client ID" required spellcheck="false" autocomplete="one-time-code" data-1p-ignore data-lpignore="true"><input name="clientSecret" type="text" placeholder="Client secret" required spellcheck="false" autocomplete="one-time-code" data-1p-ignore data-lpignore="true"><button type="submit" class="btn primary">Connect YouTube</button></form></details></li></ul>`;
}

/** Google Analytics: connect, choose the property, disconnect. Every step
 *  Google needs first is written out (the author has found steps skipped). */
export function gaRow(ga: SettingsArgs["ga"], youtube: boolean): string {
  const steps = `<ol class="cl-steps"><li>Open <a href="https://console.cloud.google.com/apis/library" class="ulink" rel="noopener">Google Cloud → APIs &amp; Services → Library</a> and pick the same project as YouTube (the project menu at the top).</li><li>Search <strong>Google Analytics Data API</strong>, open it and press <strong>Enable</strong>.</li><li>Back in the Library, search <strong>Google Analytics Admin API</strong> and press <strong>Enable</strong> (it lists your properties).</li><li>Come back here and press <strong>Connect Google Analytics</strong>. On Google's screen pick the Google account that owns canopticon.com's Analytics property (it can differ from the YouTube channel's).</li><li>If Google says the app isn't verified, press <strong>Advanced</strong>, then <strong>Go to</strong> the app, as you did for YouTube. Tick the box to let it see your Analytics data, then <strong>Continue</strong>.</li></ol>`;
  if (!ga)
    return `<ul class="sh-accs"><li class="sh-acc">${mark(false)}<details class="sh-con" open><summary><strong>Google Analytics</strong> is not connected. <span class="ulink">How to connect it</span></summary>${steps}${
      youtube
        ? '<form method="post" action="/op/admin/ga/start"><button type="submit" class="btn primary">Connect Google Analytics</button></form>'
        : '<p class="adm-q">Connect YouTube first, under Short videos: Analytics uses the same Google app.</p>'
    }</details></li></ul>`;
  if (!ga.property && !ga.properties.length)
    return `<ul class="sh-accs"><li class="sh-acc">${mark(false)}<details class="sh-con" open><summary><strong>Google Analytics</strong> is connected, but no Analytics property was found yet.</summary>${ga.error ? `<p class="adm-q">Google said: ${esc(ga.error)}</p>` : ""}<p class="cl-p">Usually one of the two APIs below is not switched on yet. Check both, then press <strong>Look again</strong>.</p>${steps.replace(/<li>Come back here[\s\S]*$/, "</ol>")}<p class="cl-p">If both are on and it still finds nothing, the property belongs to a different Google account: press Disconnect, then Connect again and pick that account on Google's screen.</p><div class="sh-btns"><form method="post" action="/op/admin/ga/look"><button type="submit" class="btn sm primary">Look again</button></form><form method="post" action="/op/admin/clips/keys/drop"><input type="hidden" name="name" value="ga_oauth"><button type="submit" class="btn sm ghost">Disconnect</button></form></div></details></li></ul>`;
  const choose =
    ga.properties.length > 1 || (!ga.property && ga.properties.length)
      ? `<form method="post" action="/op/admin/ga/property" class="cl-keyform"><select name="property" aria-label="Analytics property">${ga.properties
          .map(
            (p) =>
              `<option value="${esc(p.id)}"${p.id === ga.property ? " selected" : ""}>${esc(p.name)}${p.account ? ` (${esc(p.account)})` : ""}</option>`,
          )
          .join(
            "",
          )}</select><button type="submit" class="btn${ga.property ? "" : " primary"}">Read this one</button></form>`
      : "";
  return `<ul class="sh-accs"><li class="sh-acc">${mark(!!ga.property)}<span class="sh-acc-n"><strong>Google Analytics</strong> ${
    ga.property
      ? `is connected: reading ${esc(ga.propertyName ?? ga.property)}. <a href="/admin/traffic" class="ulink">See the traffic</a>`
      : ga.properties.length
        ? "is connected. Choose which property is canopticon.com's."
        : "is connected, but that account can read no Analytics property. Disconnect and connect with the account that owns it."
  }</span><form method="post" action="/op/admin/clips/keys/drop"><input type="hidden" name="name" value="ga_oauth"><button type="submit" class="btn sm ghost">Disconnect</button></form></li>${scRow(ga.sc)}${trendsRow(ga.trends)}</ul>${choose}`;
}

/** Google Trends through BigQuery, on the same Google key (2026-12-18).
 *  Pure. */
export function trendsRow(
  t: { granted: boolean; at: string | null; error: string | null; terms: number } | undefined,
): string {
  const steps = `<ol class="cl-steps"><li>Open <a href="https://console.cloud.google.com/apis/library/bigquery.googleapis.com" class="ulink" rel="noopener">Google Cloud → APIs &amp; Services → Library → BigQuery API</a>, in the same project as YouTube (the project menu at the top), and press <strong>Enable</strong>. It may already say Manage: then it is on.</li><li>Open <a href="https://console.cloud.google.com/bigquery" class="ulink" rel="noopener">BigQuery</a> once in that project, so Google sets up its free sandbox if the project has no billing. Nothing needs doing there; close it when it has loaded.</li><li>Press <strong>Reconnect Google</strong> below and pick the same account as before. Google asks for one more permission, to view your data in Google BigQuery: tick it and press <strong>Continue</strong>. (If it says the app isn't verified, press <strong>Advanced</strong>, then <strong>Go to</strong> the app.)</li><li>Back here, press <strong>Read now</strong>. The searches show on Clips → YouTube.</li></ol><p class="cl-p">Each read scans a few days of Google's public Trends tables, twice a day, inside BigQuery's free terabyte a month; a single read is capped so it can never run large.</p>`;
  const reconnect =
    '<form method="post" action="/op/admin/ga/start"><button type="submit" class="btn sm primary">Reconnect Google</button></form>';
  const read =
    '<form method="post" action="/op/admin/trends/read"><button type="submit" class="btn sm primary">Read now</button></form>';
  if (!t?.granted)
    return `<li class="sh-acc">${mark(false)}<details class="sh-con"><summary><strong>Google Trends</strong> is not added yet: what Canadians search on Google, to rank clips. <span class="ulink">How to add it</span></summary>${steps}${reconnect}</details></li>`;
  if (!t.terms)
    return `<li class="sh-acc">${mark(false)}<details class="sh-con" open><summary><strong>Google Trends</strong> is approved${t.error ? ", but the last read failed." : ", and nothing is read yet."}</summary>${t.error ? `<p class="adm-q">Google said: ${esc(t.error)}</p>` : ""}${steps.replace(/<li>Press <strong>Reconnect[\s\S]*?<\/li>/, "")}<div class="sh-btns">${read}</div></details></li>`;
  return `<li class="sh-acc">${mark(true)}<span class="sh-acc-n"><strong>Google Trends</strong> is connected: ${t.terms} Canadian searches${t.at ? `, read ${esc(t.at)}` : ""}. <a href="/admin/clips/youtube#searches" class="ulink">See them</a></span>${read.replace("btn sm primary", "btn sm ghost")}</li>`;
}

/** Search Console, on the same Google key (2026-12-17). Pure. */
export function scRow(
  sc: { granted: boolean; site: string | null; error: string | null } | undefined,
): string {
  const steps = `<ol class="cl-steps"><li>Open <a href="https://search.google.com/search-console" class="ulink" rel="noopener">Search Console</a> with the same Google account you used for Analytics. If canopticon.com is not listed there, add it (Add property → URL prefix → <code>https://canopticon.com/</code>; choose the Google Tag Manager or Google Analytics way to verify, since the site already carries your tag).</li><li>Open <a href="https://console.cloud.google.com/apis/library/searchconsole.googleapis.com" class="ulink" rel="noopener">Google Cloud → APIs &amp; Services → Library → Google Search Console API</a>, in the same project as YouTube, and press <strong>Enable</strong>.</li><li>Press <strong>Reconnect Google</strong> below and pick the same account. Google now asks for one more permission, to see and manage your Search Console data: tick it and press <strong>Continue</strong>. (If it says the app isn't verified, press <strong>Advanced</strong>, then <strong>Go to</strong> the app.)</li></ol>`;
  const reconnect =
    '<form method="post" action="/op/admin/ga/start"><button type="submit" class="btn sm primary">Reconnect Google</button></form>';
  if (!sc?.granted)
    return `<li class="sh-acc">${mark(false)}<details class="sh-con"><summary><strong>Search Console</strong> is not added yet. <span class="ulink">How to add it</span></summary>${steps}${reconnect}</details></li>`;
  if (!sc.site)
    return `<li class="sh-acc">${mark(false)}<details class="sh-con" open><summary><strong>Search Console</strong> is approved, but no property for canopticon.com was found.</summary>${sc.error ? `<p class="adm-q">Google said: ${esc(sc.error)}</p>` : ""}${steps.replace(/<li>Press <strong>Reconnect[\s\S]*$/, "</ol>")}<div class="sh-btns"><form method="post" action="/op/admin/sc/look?back=settings"><button type="submit" class="btn sm primary">Look again</button></form></div></details></li>`;
  return `<li class="sh-acc">${mark(true)}<span class="sh-acc-n"><strong>Search Console</strong> is connected: reading ${esc(sc.site)}. <a href="/admin/traffic#search" class="ulink">See searches</a></span></li>`;
}

/** The Fact Check Tools key (2026-12-17, clips/factcheck.ts). Pure. */
export function factcheckRow(hint: string | null): string {
  if (hint)
    return `<ul class="sh-accs"><li class="sh-acc">${mark(true)}<span class="sh-acc-n"><strong>Fact-checks</strong> are connected. Each new clip is looked up once; matches wait on the clip's Admin page.</span><form method="post" action="/op/admin/clips/keys/drop"><input type="hidden" name="name" value="factcheck_key"><button type="submit" class="btn sm ghost">Disconnect</button></form></li></ul>`;
  return `<ul class="sh-accs"><li class="sh-acc">${mark(false)}<details class="sh-con"><summary><strong>Fact-checks</strong> are not connected. <span class="ulink">How to connect them</span></summary><ol class="cl-steps"><li>Open <a href="https://console.cloud.google.com/apis/library/factchecktools.googleapis.com" class="ulink" rel="noopener">Google Cloud → APIs &amp; Services → Library → Fact Check Tools API</a>, in the same project as YouTube, and press <strong>Enable</strong>.</li><li>Open <a href="https://console.cloud.google.com/apis/credentials" class="ulink" rel="noopener">APIs &amp; Services → Credentials</a>, press <strong>Create credentials</strong>, then <strong>API key</strong>. Google shows the key: copy it.</li><li>Press <strong>Edit API key</strong> (or open the key from the list). Under <strong>API restrictions</strong> choose <strong>Restrict key</strong>, tick <strong>Fact Check Tools API</strong> only, and press <strong>Save</strong>. The key then can do nothing else.</li><li>Paste it here and press <strong>Connect and test</strong>.</li></ol><form method="post" action="/op/admin/factcheck/key" class="cl-keyform" autocomplete="off"><input name="key" type="text" placeholder="Fact Check Tools API key" required spellcheck="false" autocomplete="one-time-code" data-1p-ignore data-lpignore="true"><button type="submit" class="btn primary">Connect and test</button></form></details></li></ul>`;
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
  const body = `${adminHead("Accounts", "What Canopticon is connected to. Each key is tested when you paste it, stored encrypted and never shown again.")}${clipsTabs("connections")}${flash}
${section("clips", "Clips and research", `Claude reads each Question Period, plans the cuts and runs the writing workspace (${claude}). X posts the clips you or autopilot queue, at most four a weekday. Apify reads CPAC's YouTube videos, which YouTube will not serve to the site directly.`, clipConnections(a))}
${section("shorts", "Short videos", "Each clip is also cut tall (1080 by 1920). Buffer sends it to the TikTok, YouTube and Instagram accounts connected in Buffer when you press Send on a clip. Connected directly, YouTube takes Shorts and longer videos from the site itself.", bufferRow(a.buffer) + youtubeRow(a.youtube, a.youtube2, a.ytAnalytics ?? null, a.ytAnalytics2 ?? null, a.ytPlaylists ?? null, a.ytPlaylists2 ?? null) + kinoChannelRow(a.youtube, a.youtube3))}
${a.social ? section("networks", "More networks", "Clips posted straight to each network from the site, without Buffer. Each one's steps are written out in full; open one to connect it.", socialSection(a.social)) : ""}
${a.fetcher ? section("fetcher", "Home downloader", "A small program on your Windows computer that downloads what the cloud cannot: YouTube videos for the clipper. It asks for work once a minute while the computer is on.", fetcherRow(a.fetcher)) : ""}
${section("factcheck", "Fact-checks", "Published fact-checks from newsrooms, looked up for each new clip. A match waits on the clip's Admin page until you choose to show it.", factcheckRow(a.factcheck ?? null))}
${section("traffic", "Site traffic", "Visitors, pages read and where readers came from, read from Google Analytics for the Traffic page.", gaRow(a.ga ?? null, !!a.youtube))}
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
