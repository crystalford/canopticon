// What a search found, as the chat reads it (2026-12-25): each thing's words
// exactly as they are held, who said them, the day and the address, so an
// answer can quote and link without guessing.

import { setting } from "../clips/data";
import { type HansardHit, hansardLink } from "../clips/hansard";
import type { Env } from "../env";
import type { AllFound, VideoHit } from "../find/all";
import type { Row } from "../records/store";
import type { Story } from "../site/content/store";
import { money, recordHref } from "../site/pages/records";
import { paidTo, saidInHouse, saidOnVideo } from "./find";
import { storyStore } from "./store";

export type LookPart = "money" | "house" | "video";

const cut = (s: string, max: number) =>
  s.length > max ? `${s.slice(0, max).replace(/\s+\S*$/, "")} …` : s;

const moneyLine = (r: Row) =>
  `- ${money(r.value)} agreed, to ${r.recipient || "a recipient not named"}, by ${r.org_title}${r.title || r.program ? `, for ${cut(r.title || r.program, 160)}` : ""}${r.start ? `, from ${r.start}` : ""}${r.amendments ? `, updated ${r.amendments} times` : ""}. ${recordHref(r.org, r.ref)}`;
const houseLine = (h: HansardHit) =>
  `- ${[h.name, h.detail, h.party].filter(Boolean).join(", ")}, Question Period, ${h.day}${h.lang === "FR" ? " (said in French; Hansard's translation)" : ""}: "${cut(h.text, 700)}" ${hansardLink(h)}`;
const videoLine = (h: VideoHit) =>
  `- ${h.speaker || "Speaker not named"}, ${setting({ source: h.source, source_title: h.title, reasons: "" })}, ${h.day}: "${h.text}"${h.clip ? ` Already cut: /admin/clips/${h.clip.id}` : h.page_url ? ` ${h.page_url}` : ""}`;

const part = (name: string, count: string, lines: string[]) =>
  `${name.toUpperCase()} (${count})\n${lines.join("\n") || "Nothing matches."}`;

export function foundWords(f: AllFound): string {
  const out: string[] = [];
  const failed: string[] = [];
  if (!f.money) failed.push("money");
  else if (f.money.count)
    out.push(
      part(
        "Federal grants and contributions",
        `${f.money.count} records, ${money(f.money.total)} in all, largest first`,
        f.money.rows.slice(0, 8).map(moneyLine),
      ),
    );
  if (!f.house) failed.push("house");
  else if (f.house.length)
    out.push(part("Question Period", "best match first", f.house.slice(0, 8).map(houseLine)));
  if (!f.video) failed.push("video");
  else if (f.video.length)
    out.push(part("Recordings", "best match first", f.video.slice(0, 10).map(videoLine)));
  if (!f.facts) failed.push("facts");
  else if (f.facts.length)
    out.push(
      part(
        "Already found by his research",
        "each checked against its page",
        f.facts
          .slice(0, 8)
          .map(
            (x) =>
              `- ${x.claim} "${cut(x.quote, 400)}" ${x.title}, noted ${x.on}: ${x.url}${x.links.map((l) => (l.how === "disagrees" ? ` Disputed: ${l.claim} ${l.url}` : l.newer ? ` A newer figure replaced it: ${l.claim} ${l.url}` : "")).join("")}`,
          ),
      ),
    );
  if (!f.yours) failed.push("yours");
  else {
    const y = f.yours;
    const lines = [
      ...y.pieces.slice(0, 8).map((p) => `- ${p.kind}, ${p.date}: ${p.title}. ${p.route}`),
      ...y.clips.slice(0, 6).map((c) => `- Clip, ${c.day}: ${c.title}. /admin/clips/${c.id}`),
      ...y.passages.slice(0, 4).map((p) => `- In ${p.title}: "${cut(p.text, 300)}" ${p.href}`),
    ];
    if (lines.length) out.push(part("His own work", "newest first", lines));
  }
  if (failed.length) out.push(`These did not answer in time: ${failed.join(", ")}.`);
  return out.join("\n\n") || "Nothing matches.";
}

/** The newest on a story, by its names. `since` leaves out that day and before. */
export async function storyLook(
  env: Env,
  userId: string,
  story: Story,
  what: LookPart,
  since: string,
): Promise<string> {
  const day = /^\d{4}-\d{2}-\d{2}$/.test(since) ? since : "";
  const { names } = await storyStore(env, userId, story).items();
  try {
    if (what === "money") {
      const m = await paidTo(env, names);
      if (!m) return "The payments file is not loaded.";
      const rows = m.rows.filter((r) => r.start > day);
      return part(
        "Federal agreements",
        `${m.count} records, ${money(m.total)} in all, largest first`,
        rows.slice(0, 25).map(moneyLine),
      );
    }
    if (what === "house") {
      const h = await saidInHouse(env, names, day, 25, story.from);
      const rows = h.rows.filter((r) => r.day > day);
      return part(
        "Question Period",
        `${day ? h.since : h.count} in all, newest first`,
        rows.slice(0, 12).map(houseLine),
      );
    }
    const v = await saidOnVideo(env, names, day, story.from);
    const rows = v.rows.filter((r) => r.day > day);
    return part(
      "Recordings",
      `${day ? v.since : v.count} moments, newest first`,
      rows.slice(0, 25).map(videoLine),
    );
  } catch {
    return "That could not be searched just now.";
  }
}
