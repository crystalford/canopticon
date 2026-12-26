// Settings → More networks (2026-12-11, clips/social.ts): each network the
// site posts clips to directly, connected or with its steps written out in
// full, plus why TikTok stays with Buffer and Rumble is uploaded by hand.
// The author asked for the steps "verbatim, step-by-step … in the system
// itself", so they are here and not in a chat.

import { type Network, SOCIAL_CALLBACK } from "../../clips/social";
import { esc } from "../layout";

export interface SocialArgs {
  connected: Partial<Record<Network, string>>;
  auto: Partial<Record<Network, boolean>>;
  /** When a connection runs out (milliseconds), where it does. */
  expires: Partial<Record<Network, number>>;
}

const mark = (on: boolean) =>
  `<span class="cl-mark${on ? " on" : ""}" aria-hidden="true">${on ? "✓" : "–"}</span>`;

const field = (name: string, placeholder: string) =>
  `<input name="${name}" type="text" placeholder="${esc(placeholder)}" required spellcheck="false" autocomplete="one-time-code" data-1p-ignore data-lpignore="true">`;

const code = (s: string) => `<code>${esc(s)}</code>`;

/** The Meta app all three Meta networks share, made once. */
const META_APP = `<li>Go to ${code("developers.facebook.com")} and sign in with the Facebook account that runs your Facebook Page (and that your Instagram is linked to). Press <strong>My Apps</strong>, then <strong>Create App</strong>.</li>
<li>Name it ${code("Canopticon Posting")} and give your email. When it asks for <strong>use cases</strong>, tick the ones for the networks you want: <strong>Manage messaging &amp; content on Instagram</strong>, <strong>Access the Threads API</strong>, <strong>Manage everything on your Page</strong>. When it asks about a business portfolio, choose <strong>I don't want to connect a business portfolio yet</strong>. Press <strong>Create app</strong>. If you already made this app for another of the three, skip this and open it from <strong>My Apps</strong>; add a missing use case from the app's <strong>Use cases</strong> page with <strong>Add use case</strong>.</li>
<li>Leave the app in <strong>Development</strong> mode. In development, the people with a role on the app (you) can use every permission without Meta's App Review. Nobody else will ever use it.</li>
<li>Under <strong>App settings → Basic</strong>, set <strong>Privacy policy URL</strong> to ${code("https://canopticon.com/privacy")} and <strong>App domains</strong> to ${code("canopticon.com")}, then <strong>Save changes</strong>.</li>`;

const STEPS: Record<
  Network,
  { title: string; steps: string; id: string; secret: string; note: string }
> = {
  instagram: {
    title: "Instagram",
    id: "Instagram app ID",
    secret: "Instagram app secret",
    note: "Posts a Reel from the clip's vertical version. Instagram allows 100 posts a day through its API. The connection lasts 60 days and renews itself each time it posts.",
    steps: `<li>Your Instagram must be a professional account. In the Instagram app: <strong>Settings and activity → Account type and tools → Switch to professional account → Creator</strong>. It is free and changes nothing for your followers.</li>
${META_APP}
<li>In the app, open <strong>Use cases → Manage messaging &amp; content on Instagram → Customize → API setup with Instagram login</strong>.</li>
<li>Under <strong>Set up Instagram business login</strong>, open <strong>Business login settings</strong>. Add ${code(SOCIAL_CALLBACK("instagram"))} as an <strong>OAuth redirect URI</strong> and save.</li>
<li>Open <strong>App roles → Roles → Add People</strong>, choose <strong>Instagram Tester</strong> and type your Instagram username. Then accept the invitation: on ${code("instagram.com")}, <strong>Settings → Apps and websites → Tester invites → Accept</strong>.</li>
<li>Back in <strong>API setup with Instagram login</strong>, copy the <strong>Instagram app ID</strong> and the <strong>Instagram app secret</strong> (they are different from the Facebook App ID). Paste them below and press <strong>Connect Instagram</strong>. Instagram asks you to allow it, then sends you back here.</li>`,
  },
  threads: {
    title: "Threads",
    id: "Threads app ID",
    secret: "Threads app secret",
    note: "Posts a video up to five minutes, the clip's vertical version. Threads allows 250 posts a day. The connection lasts 60 days and renews itself each time it posts.",
    steps: `${META_APP}
<li>In the app, open <strong>Use cases → Access the Threads API → Customize</strong>. Under <strong>Permissions</strong>, add <strong>threads_basic</strong> and <strong>threads_content_publish</strong>.</li>
<li>In the same use case's <strong>Settings</strong>, add ${code(SOCIAL_CALLBACK("threads"))} as a <strong>Redirect Callback URL</strong>. For the <strong>Uninstall</strong> and <strong>Delete</strong> callback URLs, which it requires, enter ${code("https://canopticon.com/privacy")}. Save.</li>
<li>Open <strong>App roles → Roles → Add People</strong>, choose <strong>Threads Tester</strong> and type your Threads username. Then accept it: in the Threads app, <strong>Settings → Account → Website permissions → Invites → Accept</strong>.</li>
<li>In the Threads use case's <strong>Settings</strong>, copy the <strong>Threads app ID</strong> and <strong>Threads app secret</strong>. Paste them below and press <strong>Connect Threads</strong>.</li>`,
  },
  facebook: {
    title: "Facebook",
    id: "App ID",
    secret: "App secret",
    note: "Posts to your Facebook Page: a Reel from the vertical for clips of 90 seconds or less, a Page video (the wide version) for longer ones. A personal profile cannot be posted to through the API.",
    steps: `<li>You need a Facebook Page. If you have none, make one at ${code("facebook.com/pages/create")} (Canopticon, category Media).</li>
${META_APP}
<li>In the app, open <strong>Use cases → Manage everything on your Page → Customize</strong>. Add the permissions <strong>pages_show_list</strong>, <strong>pages_read_engagement</strong>, <strong>pages_manage_posts</strong> and, if it is offered, <strong>business_management</strong>.</li>
<li>Open <strong>Facebook Login for Business → Settings</strong> (or <strong>Facebook Login → Settings</strong>) and add ${code(SOCIAL_CALLBACK("facebook"))} under <strong>Valid OAuth Redirect URIs</strong>. Save.</li>
<li>From <strong>App settings → Basic</strong>, copy the <strong>App ID</strong> and the <strong>App secret</strong> (press Show). Paste them below and press <strong>Connect Facebook</strong>. When Facebook asks which Pages the app may use, choose your Page.</li>`,
  },
  linkedin: {
    title: "LinkedIn",
    id: "Client ID",
    secret: "Primary Client Secret",
    note: "Posts the wide version to your own LinkedIn profile, videos up to ten minutes. LinkedIn's connection lasts 60 days and cannot be renewed by the site: Settings says when to connect it again.",
    steps: `<li>Go to ${code("linkedin.com/developers/apps")} and press <strong>Create app</strong>. Name it ${code("Canopticon Posting")}. LinkedIn requires the app to belong to a LinkedIn company Page: choose yours, or press <strong>Create a new LinkedIn Page</strong> and make one for Canopticon (free). Upload any logo (the Canopticon mark from the Brand page works), tick the agreement and press <strong>Create app</strong>.</li>
<li>Open the <strong>Products</strong> tab. Press <strong>Request access</strong> on <strong>Share on LinkedIn</strong> and on <strong>Sign In with LinkedIn using OpenID Connect</strong>. Both are granted at once.</li>
<li>Open the <strong>Auth</strong> tab. Under <strong>Authorized redirect URLs for your app</strong>, add ${code(SOCIAL_CALLBACK("linkedin"))} and save.</li>
<li>On the same tab, copy the <strong>Client ID</strong> and the <strong>Primary Client Secret</strong>. Paste them below and press <strong>Connect LinkedIn</strong>.</li>`,
  },
  bluesky: { title: "Bluesky", id: "", secret: "", note: "", steps: "" },
  mastodon: { title: "Mastodon", id: "", secret: "", note: "", steps: "" },
};

const dayWords = (ms: number) =>
  new Date(ms).toLocaleDateString("en-CA", { day: "numeric", month: "long", year: "numeric" });

function autoForm(n: Network, on: boolean): string {
  return `<form method="post" action="/op/admin/social/${n}/auto"><input type="hidden" name="on" value="${on ? "0" : "1"}"><button type="submit" class="btn sm ghost">${on ? "Autopilot posts here: turn off" : "Let autopilot post here"}</button></form>`;
}

function oauthRow(n: Network, a: SocialArgs): string {
  const s = STEPS[n];
  const name = a.connected[n];
  if (name) {
    const exp = a.expires[n];
    const soon = exp ? exp - Date.now() < 10 * 86400_000 : false;
    return `<li class="sh-acc">${mark(true)}<span class="sh-acc-n"><strong>${s.title}</strong> posts as <strong>${esc(name)}</strong>${n === "linkedin" && exp ? `. ${soon ? "Connect it again soon: it" : "It"} runs out on ${esc(dayWords(exp))}` : ""}. ${esc(s.note)}</span>${autoForm(n, !!a.auto[n])}<form method="post" action="/op/admin/social/${n}/drop"><button type="submit" class="btn sm ghost">Disconnect</button></form></li>`;
  }
  return `<li class="sh-acc">${mark(false)}<details class="sh-con"><summary><strong>${s.title}</strong> is not connected. <span class="ulink">Connect it</span></summary><p class="cl-p">${esc(s.note)}</p><ol class="cl-steps">${s.steps}</ol><form method="post" action="/op/admin/social/${n}/start" class="cl-keyform" autocomplete="off">${field("clientId", s.id)}${field("clientSecret", s.secret)}<button type="submit" class="btn primary">Connect ${s.title}</button></form></details></li>`;
}

function shareRow(n: "bluesky" | "mastodon", a: SocialArgs): string {
  const title = n === "bluesky" ? "Bluesky" : "Mastodon";
  const name = a.connected[n];
  const note =
    n === "bluesky"
      ? "Posts the vertical (or the wide version) with the post's words, videos up to ten minutes and 100 MB."
      : "Posts the clip with the post's words and its link, videos up to about 99 MB on most servers.";
  return name
    ? `<li class="sh-acc">${mark(true)}<span class="sh-acc-n"><strong>${title}</strong> posts clips as <strong>${esc(name)}</strong>, the account kept for sharing pieces. ${esc(note)}</span>${autoForm(n, !!a.auto[n])}</li>`
    : `<li class="sh-acc">${mark(false)}<span class="sh-acc-n"><strong>${title}</strong> is not connected. It uses the same account as sharing pieces: connect it above, and clips can go there too.</span></li>`;
}

/** Which way to reach each network (2026-12-16, the author plans to set up
 *  Buffer for what cannot be connected directly, and everything else here).
 *  Autopilot uses a direct connection when there is one, else Buffer's. */
const ROUTES: Array<{ net: string; direct: string; buffer: string; pick: string }> = [
  {
    net: "X",
    direct: "Connected here (OAuth 2.0). Full control, views read back.",
    buffer: "Buffer can post to X too.",
    pick: "Direct",
  },
  {
    net: "YouTube, both channels",
    direct:
      "Connected here. Up to 100 uploads a day for the app, both channels together; views and watch time read back.",
    buffer: "Buffer refused a fourth YouTube post in a day.",
    pick: "Direct",
  },
  {
    net: "TikTok",
    direct: "Not possible for us: TikTok keeps an unaudited app's posts private.",
    buffer: "Works. About 15 posts a day from one account is TikTok's own limit.",
    pick: "Buffer",
  },
  {
    net: "Instagram",
    direct:
      "Possible: one Meta app in development mode, your account added as Instagram Tester. Steps below.",
    buffer: "Works: posted as a Reel, also shown in the feed.",
    pick: "Direct if you set up the Meta app, else Buffer",
  },
  {
    net: "Facebook Page",
    direct: "Possible with the same Meta app. The Page's key does not run out.",
    buffer: "Works: a Reel up to 90 seconds, a video post past that.",
    pick: "Direct if you set up the Meta app, else Buffer",
  },
  {
    net: "Threads",
    direct: "Possible with the same Meta app, your account a Threads Tester.",
    buffer: "Works.",
    pick: "Either",
  },
  {
    net: "Bluesky",
    direct: "Connected with an app password. Nothing expires.",
    buffer: "Works.",
    pick: "Direct",
  },
  {
    net: "Mastodon",
    direct: "An access token from your server's settings. Nothing expires.",
    buffer: "Works.",
    pick: "Direct",
  },
  {
    net: "LinkedIn",
    direct: "Possible, but LinkedIn's key lasts 60 days and you approve it again each time.",
    buffer: "Works.",
    pick: "Either",
  },
  {
    net: "Substack Notes",
    direct: "No API.",
    buffer: "Works: a Note with the clip and the piece behind it.",
    pick: "Buffer",
  },
  {
    net: "Rumble",
    direct: "No upload API.",
    buffer: "Not offered.",
    pick: "By hand, from Clips not on YouTube yet",
  },
];

export function routesTable(): string {
  return `<details class="rt-f"><summary>Which networks connect here, and which go through Buffer</summary><div class="ap-lh"><span class="adm-k">When a network is connected both ways, autopilot uses the direct one. Through Buffer a clip goes as the vertical version, three minutes at most (TikTok ten).</span></div><table class="tbl rt-t"><thead><tr><th scope="col">Network</th><th scope="col">Connected here</th><th scope="col">Through Buffer</th><th scope="col">Best</th></tr></thead><tbody>${ROUTES.map(
    (r) =>
      `<tr><th scope="row">${esc(r.net)}</th><td data-l="Connected here">${esc(r.direct)}</td><td data-l="Through Buffer">${esc(r.buffer)}</td><td data-l="Best">${esc(r.pick)}</td></tr>`,
  ).join("")}</tbody></table></details>`;
}

/** One network's row: connected, or its steps. */
export function socialRow(n: Network, a: SocialArgs): string {
  return `<ul class="sh-accs">${n === "bluesky" || n === "mastodon" ? shareRow(n, a) : oauthRow(n, a)}</ul>`;
}

/** Which way each network is reached, and the two that cannot be. */
export function networksNote(): string {
  return `${routesTable()}<ul class="sh-accs"><li class="sh-acc"><span class="sh-acc-n"><strong>TikTok</strong> stays with Buffer. TikTok keeps every app's posts private until the app passes TikTok's own audit, and its guidelines say it turns down tools that only post to their own accounts. Buffer has passed it. Buffer's paid plan lifts the free plan's limits.</span></li>
<li class="sh-acc"><span class="sh-acc-n"><strong>Rumble</strong> has no upload API: it offers only search and reading to its partners. Upload to Rumble by hand from <a href="/admin/clips/uploads" class="ulink">Clips not on YouTube yet</a>, where each clip's files, title and description are ready.</span></li></ul>
<p class="adm-k">A connected network shows a button on every clip. Autopilot posts to it as well when you let it, with the short-video lane: one clip at a time, the best first.</p>`;
}
