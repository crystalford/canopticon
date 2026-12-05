// The weekly email (2026-12-01): what a reader can follow, and the email
// itself, built from what was published. Pure functions over the content
// store; the sending is in lib/email.ts and the button in Admin, because
// nothing here sends on a schedule (standing rule 4).
//
// A reader follows topics, kinds, or both. Kinds follow the site's sections
// (a brief is Research, a paper is an Essay, a piece with `news: true` is
// News), so what a reader ticks matches what they browse.

import {
  allMethods,
  allPapers,
  allProposals,
  allTheories,
  libraryItems,
  researchDoc,
} from "./content/store";
import { listedArticles, topicOf } from "./data";
import { esc } from "./layout";

export const SITE = "https://canopticon.com";

export type FollowKind = "theory" | "method" | "news" | "essay" | "research" | "proposal";

export const FOLLOW_KINDS: ReadonlyArray<{ id: FollowKind; label: string; sub: string }> = [
  {
    id: "theory",
    label: "Theories",
    sub: "New ideas stated formally, with the studies they rest on.",
  },
  {
    id: "method",
    label: "Methods",
    sub: "Procedures you can paste into Claude or ChatGPT and run.",
  },
  { id: "news", label: "News", sub: "Current stories, worked through to what the figures show." },
  { id: "essay", label: "Essays", sub: "Longer arguments, the papers among them." },
  {
    id: "research",
    label: "Research",
    sub: "Briefs that answer one question, and the full reports behind them.",
  },
  { id: "proposal", label: "Proposals", sub: "Ideas argued in full, some with a working demo." },
];

const KIND_IDS = new Set<string>(FOLLOW_KINDS.map((k) => k.id));

/** Only known kind ids, in the page's order. */
export function cleanKinds(kinds: readonly string[]): FollowKind[] {
  const set = new Set(kinds.filter((k) => KIND_IDS.has(k)));
  return FOLLOW_KINDS.map((k) => k.id).filter((id) => set.has(id));
}

/** "theories", "theories and methods", or "3 kinds of piece". */
export function kindsPhrase(kinds: readonly string[]): string {
  const labels = cleanKinds(kinds).map(
    (id) => FOLLOW_KINDS.find((k) => k.id === id)?.label.toLowerCase() ?? id,
  );
  if (!labels.length) return "";
  if (labels.length === 1) return labels[0] ?? "";
  if (labels.length === 2) return `${labels[0]} and ${labels[1]}`;
  return `${labels.length} kinds of piece`;
}

export interface DigestItem {
  follow: FollowKind;
  /** The word a reader sees for it: Theory, Method, News, Essay, Brief… */
  label: string;
  topic: string;
  title: string;
  summary: string;
  url: string;
  date: string;
}

/** Everything a reader can follow, newest first. */
export function followItems(): DigestItem[] {
  const theoryTopic = new Map(allTheories().map((t) => [t.slug, t.topic]));
  const items: DigestItem[] = [
    ...allTheories().map((t) => ({
      follow: "theory" as const,
      label: "Theory",
      topic: t.topic,
      title: t.title,
      summary: t.glance_sentence || t.claim,
      url: `${SITE}/theories/${t.slug}`,
      date: t.date,
    })),
    ...listedArticles().map((a) => {
      const news = a.news === true || a.news === "true";
      return {
        follow: (news ? "news" : a.form === "Brief" ? "research" : "essay") as FollowKind,
        label: news ? "News" : a.form,
        topic: topicOf(a),
        title: a.headline || a.title,
        summary: a.glance_sentence || a.dek,
        url: `${SITE}/articles/${a.slug}`,
        date: a.date,
      };
    }),
    ...allPapers().map((p) => ({
      follow: "essay" as const,
      label: "Essay",
      topic: topicOf(p),
      title: p.title,
      summary: p.glance_sentence || p.dek || "",
      url: `${SITE}/papers/${p.slug}`,
      date: p.date,
    })),
    ...allMethods().map((m) => ({
      follow: "method" as const,
      label: "Method",
      topic: theoryTopic.get(m.theory) ?? "",
      title: m.title,
      summary: m.dek,
      url: `${SITE}/methods/${m.slug}`,
      date: m.date,
    })),
    ...allProposals().map((p) => ({
      follow: "proposal" as const,
      label: "Proposal",
      topic: p.topic,
      title: p.title,
      summary: p.glance_sentence || p.dek,
      url: `${SITE}/proposals/${p.slug}`,
      date: p.date,
    })),
  ];
  for (const r of libraryItems()) {
    if (r.kind !== "Research" || r.shelf === "investigation" || !r.doc || !researchDoc(r.doc))
      continue;
    items.push({
      follow: "research",
      label: "Research",
      topic: r.topic,
      title: r.title,
      summary: r.dek,
      url: `${SITE}/p/${r.doc}`,
      date: r.date,
    });
  }
  return items.sort((a, b) => b.date.localeCompare(a.date) || a.title.localeCompare(b.title));
}

export interface Picks {
  topics: readonly string[];
  kinds: readonly string[];
}

/** Does this item fall within a reader's picks? Nothing picked means all. */
export function wants(item: DigestItem, p: Picks): boolean {
  return (
    (!p.topics.length || p.topics.includes(item.topic)) &&
    (!p.kinds.length || p.kinds.includes(item.follow))
  );
}

const DAY = 86_400_000;

/**
 * What the next weekly email carries: pieces dated within the window that no
 * earlier email carried. The window runs from a few days before the last
 * send (a piece dated the day of a send, published after it, still goes) or,
 * before the first send, the past week.
 */
export function nextDigest(
  now: Date,
  lastSentAt: string | null,
  alreadySent: ReadonlySet<string>,
  items: DigestItem[] = followItems(),
): DigestItem[] {
  const from = lastSentAt
    ? new Date(new Date(lastSentAt).getTime() - 3 * DAY)
    : new Date(now.getTime() - 7 * DAY);
  const since = from.toISOString().slice(0, 10);
  const until = now.toISOString().slice(0, 10);
  return items.filter((i) => i.date >= since && i.date <= until && !alreadySent.has(i.url));
}

export function digestSubject(items: DigestItem[]): string {
  const first = items[0];
  if (!first) return "Canopticon this week";
  return items.length === 1
    ? `Canopticon: ${first.title}`
    : `Canopticon: ${first.title}, and ${items.length - 1} more`;
}

export interface Links {
  unsubscribe: string;
  preferences: string;
}

export function digestText(items: DigestItem[], links: Links): string {
  return [
    "New at Canopticon this week",
    "",
    ...items.flatMap((i) => [
      `${i.label}${i.topic ? ` · ${i.topic}` : ""}`,
      i.title,
      i.summary,
      i.url,
      "",
    ]),
    "You're getting this because you subscribed at canopticon.com/follow.",
    `Change what you get: ${links.preferences}`,
    `Unsubscribe: ${links.unsubscribe}`,
  ].join("\n");
}

/** A plain HTML email: one column, system fonts, inline styles only (mail
 *  clients strip stylesheets). */
export function digestHtml(items: DigestItem[], links: Links): string {
  const row = (i: DigestItem) =>
    `<tr><td style="padding:0 0 26px"><div style="font-size:13px;color:#5b6270;margin:0 0 4px">${esc(i.label)}${i.topic ? ` · ${esc(i.topic)}` : ""}</div><a href="${esc(i.url)}" style="font-size:19px;line-height:1.3;font-weight:700;color:#15171c;text-decoration:none">${esc(i.title)}</a><div style="font-size:15px;line-height:1.55;color:#2c313a;margin:6px 0 0">${esc(i.summary)}</div><a href="${esc(i.url)}" style="display:inline-block;margin:8px 0 0;font-size:14px;color:#2f55c4;text-decoration:none">Read it</a></td></tr>`;
  return `<!doctype html><html><body style="margin:0;padding:0;background:#f3f5f8"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f3f5f8"><tr><td align="center" style="padding:28px 16px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#ffffff;border-radius:14px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif"><tr><td style="padding:28px 28px 8px"><div style="font-size:20px;font-weight:800;color:#15171c;letter-spacing:-0.01em">canopticon</div><div style="font-size:15px;color:#5b6270;margin:4px 0 22px">New this week</div></td></tr><tr><td style="padding:0 28px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0">${items.map(row).join("")}</table></td></tr><tr><td style="padding:4px 28px 28px;font-size:13px;line-height:1.6;color:#5b6270;border-top:1px solid #e6e9ef">You're getting this because you subscribed at canopticon.com/follow.<br><a href="${esc(links.preferences)}" style="color:#2f55c4">Change what you get</a> · <a href="${esc(links.unsubscribe)}" style="color:#2f55c4">Unsubscribe</a></td></tr></table></td></tr></table></body></html>`;
}

/** A subscriber's links. Preferences go back to Follow with their address
 *  filled; submitting again records the new picks and consent. */
export function subscriberLinks(email: string, unsubscribeToken: string): Links {
  return {
    unsubscribe: `${SITE}/unsubscribe?token=${encodeURIComponent(unsubscribeToken)}`,
    preferences: `${SITE}/follow?email=${encodeURIComponent(email)}`,
  };
}

/** A stored JSON array, or [] (NULL, empty or unreadable). */
export function jsonList(s: string | null | undefined): string[] {
  if (!s) return [];
  try {
    const v = JSON.parse(s);
    return Array.isArray(v) ? v.map(String) : [];
  } catch {
    return [];
  }
}
