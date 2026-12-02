// /follow — the weekly email, topic picks, and feeds for readers who would
// rather not give an address. docs/blackbox/README.md §Follow,
// docs/blackbox/BACKEND.md. Email first; topics optional (the consent sentence
// names them); a preview of what this week's email would carry; then the feed
// and the agent panels.
//
// The form is a plain POST and works without script. /site.js keeps the
// consent sentence and the combined-feed address in step with the boxes as
// they are ticked; the server computes the same sentence from what was
// submitted and stores THAT as the consent wording (CASL).

import { fields, isWriting, libraryItems } from "../content/store";
import { listedArticles, writingFor } from "../data";
import { FOLLOW_KINDS, cleanKinds, kindsPhrase } from "../digest";
import { SUPPORT_URL, esc, pageHead, pill, shell } from "../layout";
import { kindColours, shortDate, topicColours, topicSlug } from "../theme";

/** The seven fields' own order (content/fields.json); anything else follows,
 *  biggest first. */
const ORDER = fields().map((f) => f.name);

/** Topics a reader can follow: those with at least one article, as on the
 *  prototype, each with its article and research counts. */
export function followTopics(): Array<{
  name: string;
  slug: string;
  articles: number;
  research: number;
}> {
  const map = new Map<string, { articles: number; research: number }>();
  for (const r of libraryItems()) {
    if (r.shelf === "investigation" || !r.topic || r.topic === "Other") continue;
    const e = map.get(r.topic) ?? { articles: 0, research: 0 };
    if (isWriting(r.kind)) e.articles++;
    else if (r.kind === "Research") e.research++;
    map.set(r.topic, e);
  }
  const rank = (n: string) => (ORDER.includes(n) ? ORDER.indexOf(n) : ORDER.length);
  return [...map]
    .filter(([, c]) => c.articles > 0)
    .map(([name, c]) => ({ name, slug: topicSlug(name), ...c }))
    .sort(
      (a, b) => rank(a.name) - rank(b.name) || b.articles + b.research - (a.articles + a.research),
    );
}

/** "anything on the site", one field by name, or "N fields". */
export function pickedPhrase(picks: string[]): string {
  if (!picks.length) return "anything on the site";
  if (picks.length === 1) return picks[0] ?? "";
  return `${picks.length} fields`;
}

/** What the email will cover, in words: topics, kinds, or both. */
export function coverage(picks: string[], kinds: string[] = []): string {
  const k = kindsPhrase(kinds);
  if (!k) return pickedPhrase(picks);
  return picks.length ? `${k} in ${pickedPhrase(picks)}` : k;
}

export function consentWording(picks: string[], kinds: string[] = []): string {
  return `By subscribing you agree to receive Canopticon's weekly email from Chris Telford, covering ${coverage(picks, kinds)}. You'll confirm by email first, and you can unsubscribe at any time with one click. Contact: canopticon.com`;
}

/** The combined feed's address for these picks, as the prototype builds it. */
export function feedAddress(picks: string[], kinds: string[] = []): string {
  const k = cleanKinds(kinds);
  if (!k.length) {
    if (!picks.length) return "canopticon.com/feed.xml";
    if (picks.length === 1) return `canopticon.com/feeds/${topicSlug(picks[0] ?? "")}.xml`;
  }
  const q = [
    ...(picks.length ? [`t=${picks.map(topicSlug).join(",")}`] : []),
    ...(k.length ? [`k=${k.join(",")}`] : []),
  ];
  return `canopticon.com/feed.xml?${q.join("&")}`;
}

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export function renderFollow(
  opts: {
    email?: string | undefined;
    topics?: string[];
    kinds?: string[];
    sent?: string | undefined;
    error?: string | undefined;
    signedIn?: boolean;
  } = {},
): string {
  const topics = followTopics();
  const picks = (opts.topics ?? []).filter((t) => topics.some((x) => x.name === t));
  const kinds = cleanKinds(opts.kinds ?? []);
  const sentTo = opts.sent;

  const form = sentTo
    ? `<div class="f-sent"><span>Check ${esc(sentTo)} and click the link to confirm. Nothing is sent until you do.</span><a href="/follow" class="f-change">Change</a></div>`
    : `${opts.error ? `<p class="f-error">${esc(opts.error)}</p>` : ""}<label for="follow-email" class="f-label">Email address</label><div class="form-row"><input id="follow-email" class="field f-field" type="email" name="email" required autocomplete="email" placeholder="you@example.com" value="${esc(opts.email ?? "")}" /><button type="submit" class="btn f-btn">Get the weekly email</button></div><p class="f-consent" data-consent>${esc(consentWording(picks, kinds))}</p><p class="f-priv"><a href="/privacy" class="ulink">How your address is kept</a></p>`;

  const latest = listedArticles().slice(0, 3).map(writingFor);
  const preview = `<div class="f-preview">${latest
    .map(
      (w, i) =>
        `<a href="${esc(w.route)}"${i ? ' class="b"' : ""}><span class="f-pv"><span class="pills">${pill(w.kind, kindColours(w.kind), "pill lg")}${pill(w.topic, topicColours(w.topic), "pill lg")}</span><span class="f-pt">${esc(w.title)}</span></span><span class="f-pd">${esc(shortDate(w.date))}</span></a>`,
    )
    .join("")}</div>`;

  const box = (fill: string) =>
    // The tick is drawn by CSS from the input's own :checked state (and, for a
    // topic, from Everything's), so the box tells the truth without script.
    `<span aria-hidden="true" class="f-box" style="--fill:${fill}"></span>`;
  const totals = {
    articles: libraryItems().filter((r) => isWriting(r.kind)).length,
    research: libraryItems().filter((r) => r.kind === "Research" && r.shelf !== "investigation")
      .length,
  };

  const everything = `<label class="f-topic"><input type="checkbox" name="everything" value="1"${picks.length ? "" : " checked"} data-everything />${box("#2f55c4")}<span class="f-tb"><span class="tpill" style="background:var(--tint);color:var(--ink);padding:3px 11px">Everything</span><span class="f-ts">Every new article and research document — ${count(totals.articles, "article", "articles")} and ${count(totals.research, "research document", "research documents")} so far.</span></span><a href="/feed.xml" class="f-rss">RSS</a></label>`;
  const topicRows = topics
    .map((t) => {
      const on = picks.includes(t.name);
      const [bg, fg] = topicColours(t.name);
      const sub = `${count(t.articles, "article", "articles")} · ${t.research} research`;
      return `<label class="f-topic"><input type="checkbox" name="topic" value="${esc(t.name)}"${on ? " checked" : ""} data-topic="${esc(t.slug)}" />${box(fg)}<span class="f-tb"><span class="tpill" style="background:${bg};color:${fg};padding:3px 11px">${esc(t.name)}</span><span class="f-ts">${esc(sub)}</span></span><a href="/feeds/${esc(t.slug)}.xml" class="f-rss">RSS</a></label>`;
    })
    .join("");

  const feedUrl = feedAddress(picks, kinds);

  // The four promises first (2026-12-01): everything, news, new methods, new
  // theories. Everything is ticked while no kind is; ticking one clears it
  // (CSS shows that without script; site.js keeps the box in step).
  const MAIN = ["news", "method", "theory"];
  const tile = (k: (typeof FOLLOW_KINDS)[number], label: string) =>
    `<label class="f-tile"><input type="checkbox" name="kind" value="${k.id}"${kinds.includes(k.id) ? " checked" : ""} data-kind="${k.id}" data-label="${esc(k.label.toLowerCase())}" /><span class="f-tn">${esc(label)}</span><span class="f-ts">${esc(k.sub)}</span></label>`;
  const mainTiles = [
    `<label class="f-tile"><input type="checkbox" name="allkinds" value="1"${kinds.length ? "" : " checked"} data-allkinds /><span class="f-tn">Everything</span><span class="f-ts">Whatever is new, in one email.</span></label>`,
    ...FOLLOW_KINDS.filter((k) => MAIN.includes(k.id)).map((k) =>
      tile(k, k.id === "news" ? "News" : `New ${k.label.toLowerCase()}`),
    ),
  ].join("");
  const moreRows = FOLLOW_KINDS.filter((k) => !MAIN.includes(k.id))
    .map(
      (k) =>
        `<label class="f-topic"><input type="checkbox" name="kind" value="${k.id}"${kinds.includes(k.id) ? " checked" : ""} data-kind="${k.id}" data-label="${esc(k.label.toLowerCase())}" />${box("#2f55c4")}<span class="f-tb"><span class="f-kn">${esc(k.label)}</span><span class="f-ts">${esc(k.sub)}</span></span></label>`,
    )
    .join("");
  const kindsBlock = `<h2 class="f-h2">What to send</h2><p class="f-sub">Everything, or only the kinds you want.</p><div class="f-tiles">${mainTiles}</div><details class="f-more"${kinds.some((k) => !MAIN.includes(k)) ? " open" : ""}><summary>More kinds: essays, research, proposals</summary><div class="f-topics f-kinds">${moreRows}</div></details>`;

  const col = `<div class="f-col"><form method="post" action="/follow" class="f-form" data-follow-form>${form}${kindsBlock}<h2 class="f-h2">Choose fields <span>· optional</span></h2><p class="f-sub">Leave it on Everything, or narrow the email to the fields you care about.</p><div class="f-topics">${everything}<div class="f-or">Or choose fields</div>${topicRows}</div><h2 class="f-h2">What this week's email would include</h2>${preview}</form></div>`;

  const support = SUPPORT_URL
    ? `<div class="card f-card"><h2>Support the work</h2><p>Canopticon is independent and free to read. If it is useful to you, you can buy Chris a coffee.</p><a href="${esc(SUPPORT_URL)}" class="btn">Buy me a coffee</a></div>`
    : "";
  const rail = `<aside class="f-rail">${support}<div class="card f-card" id="feeds"><h2>Prefer a feed reader?</h2><p>Your choices as one RSS feed. Each field and each <a href="/tags" class="ulink">tag</a> also has its own.</p><div class="cite-row" style="padding:8px 8px 8px 12px;align-items:center"><code class="cite-t f-code" data-cite-text data-feed-url>${esc(feedUrl)}</code><button type="button" class="btn sm" data-copy-cite><span>Copy</span></button></div></div><div class="card f-card"><h2>For AI tools and agents</h2><p>llms.txt lists every document in plain text so AI tools and agents can find it. To search and read the site from Claude, ChatGPT or another AI tool, add this address as a connector:</p><div class="pills"><a href="/llms.txt" class="tpill" style="background:#e4ecf7;color:#1f4e8c;font-size:13px;padding:3px 11px">llms.txt</a><code class="f-code" style="display:block;margin:0 0 10px">canopticon.com/mcp</code><a href="/about#use" class="tpill" style="background:var(--tint);color:var(--ink);font-size:13px;padding:3px 11px">How it works</a></div></div></aside>`;

  return shell({
    title: "Follow",
    description:
      "One email a week, sent only when something new is published — or follow by RSS, one feed or one per topic.",
    path: "/follow",
    signedIn: opts.signedIn ?? false,
    body: `${pageHead({ title: "New work, once a week", label: "The site", dek: "One email a week, sent only when something new is published. Take everything, or only the news, the new methods or the new theories, in the fields you choose. Free." })}<div class="f-wrap">${col}${rail}</div>`,
  });
}
