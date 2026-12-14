// "What's happening now" at the top of Admin's Clips page (2026-12-11, the
// author: "there is no indication of what's happening… for hours now nothing
// happening"): the check running now or the last one and what it found, the
// next check, and the hopper stage by stage, each with its first few titles.

import { agoWords } from "../../clips/homefetch";
import { type Pipeline, type PipelineItem, clockWords } from "../../clips/pipeline";
import { sourceSpec } from "../../clips/source-registry";
import { esc } from "../layout";

const SRC_NAME: Record<string, string> = {
  parlvu: "House of Commons",
  senvu: "Senate",
  dvids: "Pentagon",
};
const srcName = (s: string) => SRC_NAME[s] ?? sourceSpec(s)?.name ?? s;

function stage(
  title: string,
  items: PipelineItem[],
  count: number,
  empty: string,
  hint = "",
): string {
  const list = items.length
    ? `<ul>${items
        .slice(0, 3)
        .map(
          (i) =>
            `<li><span>${esc(i.title.slice(0, 90))}</span><span class="pl-src">${esc(srcName(i.source))}</span></li>`,
        )
        .join("")}${count > 3 ? `<li class="pl-more">and ${count - 3} more</li>` : ""}</ul>`
    : `<p class="pl-empty">${esc(empty)}</p>`;
  return `<div class="pl-stage${count ? " pl-on" : ""}"><div class="pl-h"><span class="pl-n">${count}</span><b>${esc(title)}</b></div>${hint ? `<p class="pl-hint">${esc(hint)}</p>` : ""}${list}</div>`;
}

/** The panel's parts, for the Clips page's one status card (2026-12-13,
 *  the author found the top of the page "very busy"): the status line, a
 *  few words on what waits, and the stages to fold away. */
export type PipelineParts = { status: string; summary: string; busy: boolean; body: string };

export function pipelineParts(
  p: Pipeline,
  opts: { agentOnline: boolean; now?: Date },
): PipelineParts {
  const now = opts.now ?? new Date();
  const status = p.running
    ? `<span class="pl-dot run"></span><b>Checking now</b>${p.running.only ? ` (${esc(srcName(p.running.only))} only)` : ""}, started ${esc(agoWords(p.running.startedAt, now.getTime()))}.`
    : p.last
      ? `<span class="pl-dot"></span><b>Last check ${esc(clockWords(new Date(`${p.last.at.replace(" ", "T")}Z`)))}</b>, ${esc(agoWords(p.last.at, now.getTime()))}${p.last.only ? ` (${esc(srcName(p.last.only))} only)` : ""}.`
      : `<span class="pl-dot"></span><b>No check recorded yet.</b>`;
  const next = p.next ? ` Next check at ${esc(clockWords(p.next))}.` : "";
  const said = p.last
    ? `<details class="pl-said"><summary>What the last check did</summary>${p.last.error ? `<p class="pl-err">It stopped: ${esc(p.last.error)}</p>` : ""}<ul>${p.last.lines.map((l) => `<li>${esc(l)}</li>`).join("")}</ul></details>`
    : "";
  const jobs = p.jobs.length
    ? `<p class="pl-jobs">In the background: ${p.jobs.map((j) => `${esc(j.label)}${j.stage && j.status === "running" ? ` (${esc(j.stage.toLowerCase())})` : j.status === "queued" ? " (waiting)" : ""}`).join("; ")}.</p>`
    : "";
  const dlCount = p.waitingDownload.length + p.downloading.length;
  const body = `<div class="pl-row">${stage(
    "On your computer",
    [...p.downloading, ...p.waitingDownload],
    dlCount,
    opts.agentOnline
      ? "Nothing to download."
      : "Nothing to download. The home downloader is offline.",
    p.downloading.length
      ? `Downloading ${p.downloading.length} now; ${p.waitingDownload.length} waiting.`
      : p.waitingDownload.length && !opts.agentOnline
        ? "Waiting for your computer: the home downloader is offline."
        : "",
  )}${stage("Downloaded, to be read", p.toRead, p.toRead.length, "Nothing waiting.", p.toRead.length ? "Four are transcribed and planned each check." : "")}${stage("Planned, to be cut", p.planned, p.plannedCount, "Nothing waiting.", p.plannedCount ? "Three are cut each check, the strongest first." : "")}${stage("Being cut now", p.cutting, p.cutting.length, "Nothing being cut.")}</div>${jobs}${said}`;
  const words = [
    dlCount ? `${dlCount} on your computer` : "",
    p.toRead.length ? `${p.toRead.length} to read` : "",
    p.plannedCount ? `${p.plannedCount} to cut` : "",
    p.cutting.length ? `${p.cutting.length} being cut now` : "",
    p.jobs.length ? `${p.jobs.length} in the background` : "",
  ].filter(Boolean);
  return {
    status: `${status}${next}`,
    summary: words.length ? words.join(", ") : "nothing waiting",
    busy: !!(p.running || p.cutting.length || p.jobs.length),
    body,
  };
}

export function pipelinePanel(p: Pipeline, opts: { agentOnline: boolean; now?: Date }): string {
  const x = pipelineParts(p, opts);
  return `<section class="adm-card pl" aria-label="What's happening now"><div class="pl-top"><h2>What's happening now</h2><p class="pl-status">${x.status}</p></div>
${x.body}</section>`;
}
