// Clips other sites can show, and search engines can list as videos
// (2026-12-17, the author: "are our videos optimized for seo, aeo … other
// ways to get traffic by utilizing video", then "let's do all of them").
//   - The embed: every clip has a player page at /embed/clips/<id> another
//     site can put in an iframe, with a credit line linking back; the clip's
//     page offers the snippet to copy.
//   - oEmbed: /oembed?url=<a clip's address> answers with that player, so a
//     service that reads oEmbed (Slack, Notion, Ghost, Medium and others
//     through Iframely or Embedly) shows the clip when its link is pasted.
//     Each clip page names its oEmbed address in its head.
//   - The video sitemap: every clip on the site with its title,
//     description, picture, file, player and length, so Google can list it
//     in video results.
// House and Senate video is shown under the Speakers' permission, which
// does not cover use for financial gain: an embed carries no advertising
// and the credit names the source.

import { type ClipRow, clipHeadline, dayWords, setting } from "../clips/data";
import { esc } from "./layout";
import { siteStylesHash } from "./styles";

const SITE = "https://canopticon.com";

export const clipPage = (id: string) => `${SITE}/clips/${id}`;
export const clipPlayer = (id: string) => `${SITE}/embed/clips/${id}`;

/** A clip's length in seconds, when it was cut. */
export const clipSeconds = (r: Pick<ClipRow, "clip_start" | "clip_end">): number | null =>
  r.clip_start !== null && r.clip_end !== null
    ? Math.max(1, Math.round(r.clip_end - r.clip_start))
    : null;

/** One plain sentence about the clip, for a description. */
export function clipDescription(r: ClipRow): string {
  const d = (r.dek ?? "").trim() || (r.quote ? `“${r.quote}”` : "") || clipHeadline(r);
  return d.length > 2000 ? `${d.slice(0, 1997)}…` : d;
}

/** Where it was said, in words, with the day. */
export function clipWhere(r: ClipRow): string {
  const w = setting(r);
  return `${w.charAt(0).toUpperCase()}${w.slice(1)}, ${dayWords(r.day)}`;
}

/** What a reader pastes into their own page: the player, then a credit line
 *  in the host page's own HTML with a real link to the clip. */
export function clipEmbedSnippet(r: ClipRow): string {
  const title = clipHeadline(r);
  return [
    `<iframe src="${clipPlayer(r.id)}" title="${esc(title)}" width="640" height="420" style="border:0;max-width:100%;aspect-ratio:16/10.5;height:auto" allow="fullscreen; picture-in-picture" loading="lazy"></iframe>`,
    `<p>Video: <a href="${clipPage(r.id)}">${esc(title)}</a>, ${esc(clipWhere(r))}. Via Canopticon.</p>`,
  ].join("\n");
}

/** The fold under a clip's video: the snippet and a Copy button. */
export function clipEmbedControl(r: ClipRow): string {
  const id = `emb-clip-${r.id}`;
  return `<details class="emb clip-emb"><summary>Embed this video</summary><div class="emb-in"><p class="emb-n">Paste this into your page. It plays the clip and links back to this page with its source.</p><textarea class="emb-code" id="${id}" readonly rows="4" aria-label="Embed code for this video">${esc(clipEmbedSnippet(r))}</textarea><button type="button" class="btn sm" data-copy-target="${id}">Copy</button></div></details>`;
}

/** The page the iframe shows: the video, and under it the headline, where
 *  and when, and the link to the clip's page. */
export function renderClipEmbed(r: ClipRow): string {
  const title = clipHeadline(r);
  return `<!doctype html>
<html lang="en" data-theme="light" class="embed">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>${esc(title)} · Canopticon</title>
<meta name="robots" content="noindex" />
<link rel="canonical" href="${clipPage(r.id)}" />
<base target="_blank" />
<link rel="preconnect" href="https://fonts.googleapis.com" />
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Geist:wght@300..900&amp;display=swap" />
<link rel="stylesheet" href="/site.css?v=${siteStylesHash()}" />
</head>
<body class="embed clip-embed">
<main class="emb-clip">
<video controls playsinline preload="metadata" poster="/clips/${r.id}.jpg" src="/clips/${r.id}.mp4"></video>
<p class="emb-clip-c"><a href="${clipPage(r.id)}">${esc(title)}</a><span>${esc(clipWhere(r))}. Via Canopticon.</span></p>
</main>
</body>
</html>`;
}

/** The oEmbed answer for a clip (oembed.com, type "video"). */
export function clipOembed(r: ClipRow, maxWidth?: number): Record<string, unknown> {
  const width = Math.max(200, Math.min(maxWidth ?? 640, 1280));
  const height = Math.round(width * 0.656);
  return {
    version: "1.0",
    type: "video",
    provider_name: "Canopticon",
    provider_url: `${SITE}/`,
    title: clipHeadline(r),
    author_name: "Canopticon",
    author_url: `${SITE}/videos`,
    width,
    height,
    html: `<iframe src="${clipPlayer(r.id)}" title="${esc(clipHeadline(r))}" width="${width}" height="${height}" style="border:0" allow="fullscreen; picture-in-picture" loading="lazy"></iframe>`,
    thumbnail_url: `${SITE}/clips/${r.id}.jpg`,
    thumbnail_width: 1280,
    thumbnail_height: 720,
  };
}

/** The clip a pasted address names, if it is one of ours. */
export function clipIdOf(url: string): string | null {
  const m =
    /^https?:\/\/(?:www\.)?canopticon\.com\/(?:clips|embed\/clips)\/([a-f0-9]{16})(?:[/?#]|$)/i.exec(
      url.trim(),
    );
  return m?.[1]?.toLowerCase() ?? null;
}

/** What goes in a clip page's head: the oEmbed address and the video's
 *  size for link cards. */
export function clipHead(r: ClipRow): string {
  const o = `${SITE}/oembed?url=${encodeURIComponent(clipPage(r.id))}&amp;format=json`;
  return `<link rel="alternate" type="application/json+oembed" href="${o}" title="${esc(clipHeadline(r))}" />
<meta property="og:video:secure_url" content="${SITE}/clips/${r.id}.mp4" />
<meta property="og:video:width" content="1280" />
<meta property="og:video:height" content="720" />`;
}

const xml = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Google's video sitemap: every clip on the site with its picture, file,
 *  player and length. Pure. */
export function videoSitemap(clips: ClipRow[]): string {
  const body = clips
    .filter((r) => r.clip_key && r.public)
    .map((r) => {
      const s = clipSeconds(r);
      return `  <url><loc>${clipPage(r.id)}</loc><video:video><video:thumbnail_loc>${SITE}/clips/${r.id}.jpg</video:thumbnail_loc><video:title>${xml(clipHeadline(r).slice(0, 100))}</video:title><video:description>${xml(clipDescription(r))}</video:description><video:content_loc>${SITE}/clips/${r.id}.mp4</video:content_loc><video:player_loc>${clipPlayer(r.id)}</video:player_loc>${s ? `<video:duration>${Math.min(28800, s)}</video:duration>` : ""}<video:publication_date>${r.day}</video:publication_date></video:video></url>`;
    })
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:video="http://www.google.com/schemas/sitemap-video/1.1">\n${body}\n</urlset>\n`;
}
