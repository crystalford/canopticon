// Clips for AI tools and feed readers (2026-12-17, the author's "go ahead"
// on letting assistants find and link the clips and readers subscribe to
// them). Plain text an assistant reads easily, and feeds:
//   - /clips/<id>.md: a clip as Markdown (who said what, where, when, the
//     background, the pieces it bears on, the source and the video file);
//   - /videos.md?q=: the clips on the site, newest first, or those matching
//     words;
//   - /said.md?q=&who=&in=: search what was said, as Markdown;
//   - /videos/feed.xml (RSS with the video attached) and /videos/feed.json.
// The site's MCP server reads these through the same app (site/mcp.ts:
// search_videos, what_was_said, and read_page for a clip).

import {
  type ClipRow,
  clipHeadline,
  dayWords,
  setting,
  sourceLink,
  speakerParts,
  turnsOf,
} from "../clips/data";
import { montageSources } from "../clips/montage";
import type { ClipRecord } from "../clips/record";
import type { SaidAnswer } from "../clips/said";
import { saidSourceName } from "../clips/said";
import { clipDescription, clipPage, clipSeconds } from "./clip-embed";
import { recordMarkdown } from "./pages/clip-record";

const SITE = "https://canopticon.com";

const runTime = (s: number) =>
  `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, "0")}`;

const relatedOf = (r: ClipRow) => {
  try {
    return (JSON.parse(r.related || "[]") as Array<{ route: string; title: string }>).filter(
      (x) => x.route?.startsWith("/") && x.title,
    );
  } catch {
    return [];
  }
};

const isHouse = (r: ClipRow) => r.source === "parlvu" || r.source === "senvu";

/** A clip as Markdown. Pure. */
export function clipMarkdown(r: ClipRow, record: ClipRecord | null = null): string {
  const where = setting(r);
  const s = clipSeconds(r);
  const src = sourceLink(r);
  const own = turnsOf(r);
  // The record names who speaks where the captions did not (clips/record.ts).
  const turns =
    record && record.turns.length > 1 && !own.some((t) => t.speaker || t.name)
      ? record.turns.map((t) => ({ speaker: t.who, party: null, text: t.text }))
      : own;
  const ex = turns.length
    ? turns
        .map((t) => {
          const p = speakerParts(t);
          return `**${p.name}${p.about ? ` (${p.about})` : ""}:** ${t.text.trim()}`;
        })
        .join("\n\n")
    : r.quote
      ? `“${r.quote}”`
      : "";
  const rel = relatedOf(r);
  return [
    "---",
    `title: ${JSON.stringify(clipHeadline(r))}`,
    `url: ${clipPage(r.id)}`,
    `video: ${SITE}/clips/${r.id}.mp4`,
    `date: ${r.day}`,
    `where: ${JSON.stringify(where)}`,
    ...(s ? [`length: ${runTime(s)}`] : []),
    ...(r.story ? [`story: ${JSON.stringify(r.story)}`] : []),
    "publisher: Canopticon",
    "---",
    "",
    `# ${clipHeadline(r)}`,
    "",
    ...(r.dek ? [r.dek.trim(), ""] : []),
    `${where.charAt(0).toUpperCase()}${where.slice(1)}, ${dayWords(r.day)}.${s ? ` ${runTime(s)}.` : ""}`,
    "",
    ...(ex ? [r.source === "montage" ? "## What is said" : "## The exchange", "", ex, ""] : []),
    ...(record ? recordMarkdown(record) : []),
    ...(r.background ? ["## Background", "", r.background.trim(), ""] : []),
    ...(r.next ? ["## What happens next", "", r.next.trim(), ""] : []),
    ...(rel.length
      ? ["## On Canopticon", "", ...rel.map((x) => `- [${x.title}](${SITE}${x.route})`), ""]
      : []),
    "## Source",
    "",
    ...(r.source === "montage"
      ? montageSources(r).map((s) => `- ${s.name}: ${s.title}${s.url ? ` (${s.url})` : ""}`)
      : [`${r.source_title}${src ? `. ${src.label}: ${src.href}` : ""}`]),
    "",
    isHouse(r)
      ? `${r.source === "senvu" ? "Senate of Canada" : "House of Commons"} proceedings, reproduced under the ${r.source === "senvu" ? "Senate's" : "Speaker's"} permission. Not an official record; the words are the closed captions.`
      : "The words are the source's captions or a machine transcript of its sound; check the recording before quoting.",
    "",
    `Cite as: ${clipHeadline(r)}. Canopticon, ${dayWords(r.day)}. ${clipPage(r.id)}`,
    "",
  ].join("\n");
}

/** The clips whose headline, dek, words, speakers or story carry every
 *  word searched for, in the order given. Pure. */
export function matchClips(rows: ClipRow[], q: string): ClipRow[] {
  const words = (q.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []).filter((w) => w.length >= 2);
  if (!words.length) return rows;
  return rows.filter((r) => {
    const hay = [
      r.headline,
      r.dek,
      r.quote,
      r.story,
      r.source_title,
      ...turnsOf(r).map((t) => `${t.speaker ?? ""} ${t.text}`),
    ]
      .join(" ")
      .toLowerCase();
    return words.every((w) => hay.includes(w));
  });
}

/** A list of clips as Markdown. Pure. */
export function videosMarkdown(rows: ClipRow[], q = ""): string {
  const head = q ? `# Canopticon videos matching "${q}"` : "# Canopticon videos, newest first";
  const items = rows.map((r) => {
    const s = clipSeconds(r);
    return `- [${clipHeadline(r)}](${clipPage(r.id)}) (${setting(r)}, ${dayWords(r.day)}${s ? `, ${runTime(s)}` : ""})\n  ${clipDescription(r)}`;
  });
  return [
    head,
    "",
    "> Clips from Parliament, the Prime Minister, the White House, the United Nations and other public recordings, with who spoke and the words as captioned. Each clip's page has its text at the same address with .md added. To find who said something, use https://canopticon.com/said.md?q=<words>.",
    "",
    ...(items.length ? items : ["Nothing matches."]),
    "",
  ].join("\n");
}

/** Search what was said, as Markdown. Pure. */
export function saidMarkdown(a: SaidAnswer, where = "all"): string {
  const out = [`# What was said: "${a.q}"${a.who ? `, by ${a.who}` : ""}`, ""];
  if (where !== "hansard") {
    out.push("## In the recordings", "");
    if (!a.lines.length) out.push("Nothing matches.", "");
    for (const l of a.lines)
      out.push(
        `- ${l.speaker || "Speaker not named"}, ${saidSourceName(l.source)}, ${dayWords(l.day)} (${l.title}): “${l.text.trim()}”${l.clip ? `\n  Clip: ${clipPage(l.clip.id)}` : ""}${l.href ? `\n  Recording: ${l.href}` : ""}`,
      );
    out.push("");
  }
  if (where !== "video") {
    out.push("## In Hansard, Question Period since 2016", "");
    if (!a.hansard.length) out.push("Nothing matches.", "");
    for (const h of a.hansard)
      out.push(
        `- ${h.name}${h.detail || h.party ? ` (${[h.detail, h.party].filter(Boolean).join(", ")})` : ""}, ${dayWords(h.day)}${h.subject ? `, on ${h.subject}` : ""}${h.lang === "FR" ? " [said in French; Hansard's English translation]" : ""}: “${h.text.replace(/\s+/g, " ").trim().slice(0, 1200)}”\n  Hansard: ${h.href}`,
      );
    out.push("");
  }
  out.push(
    "Hansard is the House of Commons' published record. The recordings' words are captions or a machine transcript and can be wrong; check the recording before quoting.",
    "",
  );
  return out.join("\n");
}

const xml = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const rfc822 = (day: string) => new Date(`${day}T17:00:00Z`).toUTCString();

/** RSS 2.0 with each clip's video attached (Media RSS). Pure. */
export function clipsRss(rows: ClipRow[]): string {
  const items = rows
    .map((r) => {
      const s = clipSeconds(r);
      return `<item><title>${xml(clipHeadline(r))}</title><link>${clipPage(r.id)}</link><guid isPermaLink="true">${clipPage(r.id)}</guid><pubDate>${rfc822(r.day)}</pubDate><description>${xml(clipDescription(r))}</description><enclosure url="${SITE}/clips/${r.id}.mp4" length="0" type="video/mp4"/><media:content url="${SITE}/clips/${r.id}.mp4" type="video/mp4" medium="video"${s ? ` duration="${s}"` : ""}/><media:thumbnail url="${SITE}/clips/${r.id}.jpg" width="1280" height="720"/></item>`;
    })
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:media="http://search.yahoo.com/mrss/" xmlns:atom="http://www.w3.org/2005/Atom">
<channel>
<title>Canopticon videos</title>
<link>${SITE}/videos</link>
<atom:link href="${SITE}/videos/feed.xml" rel="self" type="application/rss+xml"/>
<description>Clips from Parliament, the Prime Minister, the White House, the United Nations and other public recordings, with who spoke and the words as captioned.</description>
<language>en-ca</language>
${items}
</channel>
</rss>
`;
}

/** JSON Feed 1.1 with each clip's video attached. Pure. */
export function clipsJsonFeed(rows: ClipRow[]): Record<string, unknown> {
  return {
    version: "https://jsonfeed.org/version/1.1",
    title: "Canopticon videos",
    home_page_url: `${SITE}/videos`,
    feed_url: `${SITE}/videos/feed.json`,
    description:
      "Clips from Parliament, the Prime Minister, the White House, the United Nations and other public recordings.",
    language: "en-CA",
    items: rows.map((r) => {
      const s = clipSeconds(r);
      return {
        id: clipPage(r.id),
        url: clipPage(r.id),
        title: clipHeadline(r),
        summary: clipDescription(r),
        content_text: clipDescription(r),
        image: `${SITE}/clips/${r.id}.jpg`,
        date_published: `${r.day}T17:00:00Z`,
        attachments: [
          {
            url: `${SITE}/clips/${r.id}.mp4`,
            mime_type: "video/mp4",
            ...(s ? { duration_in_seconds: s } : {}),
          },
        ],
      };
    }),
  };
}
