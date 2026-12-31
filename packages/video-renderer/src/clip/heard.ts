// Where the words of a line really are in a recording (2026-12-30): the sound
// round it, and montage/align.py told what is said. One aligner is kept running,
// because its model takes seconds to load.
//
//   POST /montage/heard  { url, from, to, says: [["we", "will"], …] }

import { type ChildProcessWithoutNullStreams, spawn } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { run } from "./cut.js";

/** This much is heard before the stretch it was told and after it. */
export const LISTEN_S: [number, number] = [8, 9];
const MOST_S = 95;
const WAIT_MS = 150_000;

export interface HeardRequest {
  url: string;
  from: number;
  to: number;
  says: string[][];
}
/** Seconds from `at`, in the recording. */
export interface Heard {
  ok: true;
  at: number;
  /** Each way of saying it, or null for one that could not be placed. */
  ways: Array<{
    words: Array<[number, number, number] | null>;
    score: number;
    before: number | null;
    after: number | null;
  } | null>;
  levels: number[];
}

export function validHeard(b: unknown): HeardRequest | string {
  const v = (b ?? {}) as Record<string, unknown>;
  const from = Number(v.from);
  const to = Number(v.to);
  if (typeof v.url !== "string" || !/^https:\/\//.test(v.url)) return "url must be https";
  if (!(from >= 0 && to > from && to - from <= MOST_S - LISTEN_S[0] - LISTEN_S[1]))
    return "from and to must be a stretch of a minute and a quarter at most";
  const says = (Array.isArray(v.says) ? v.says : []).slice(0, 6).flatMap((x) => {
    const ws = (Array.isArray(x) ? x : [])
      .filter((w): w is string => typeof w === "string" && /^(\*|[a-z'][a-z']*)$/.test(w))
      .slice(0, 400);
    return ws.length ? [ws] : [];
  });
  return says.length ? { url: v.url, from, to, says } : "no words were given";
}

let child: ChildProcessWithoutNullStreams | null = null;
let waiting: Array<{ done: (x: Record<string, unknown>) => void }> = [];

function aligner(): ChildProcessWithoutNullStreams {
  if (child) return child;
  const c = spawn("python3", [
    fileURLToPath(new URL("../../src/montage/align.py", import.meta.url)),
  ]);
  child = c;
  let got = "";
  let said = "";
  c.stdout.on("data", (d: Buffer) => {
    got += d.toString();
    for (let i = got.indexOf("\n"); i >= 0; i = got.indexOf("\n")) {
      const line = got.slice(0, i);
      got = got.slice(i + 1);
      const w = waiting.shift();
      try {
        w?.done(JSON.parse(line) as Record<string, unknown>);
      } catch {
        w?.done({ ok: false, error: "the aligner's answer could not be read" });
      }
    }
  });
  c.stderr.on("data", (d: Buffer) => {
    said = (said + d.toString()).slice(-400);
  });
  const gone = (why: string) => {
    if (child !== c) return;
    child = null;
    const all = waiting;
    waiting = [];
    for (const w of all) w.done({ ok: false, error: `the aligner ${why}: ${said.slice(-200)}` });
  };
  c.stdin.on("error", () => {});
  c.on("close", (code) => gone(`stopped (${code})`));
  c.on("error", (e) => gone(e.message));
  return c;
}

/** Asked one at a time; one that never answers is stopped, and the next starts
 *  it again. */
function ask(job: unknown): Promise<Record<string, unknown>> {
  return new Promise((done) => {
    const c = aligner();
    const late = setTimeout(() => c.kill("SIGKILL"), WAIT_MS * (waiting.length + 1));
    waiting.push({
      done: (x) => {
        clearTimeout(late);
        done(x);
      },
    });
    c.stdin.write(`${JSON.stringify(job)}\n`);
  });
}

export async function heardIn(r: HeardRequest): Promise<Heard | { ok: false; error: string }> {
  const at = Math.max(0, Math.round((r.from - LISTEN_S[0]) * 1000) / 1000);
  const dir = await mkdtemp(join(tmpdir(), "heard-"));
  try {
    const wav = join(dir, "x.wav");
    const err = await run("ffmpeg", [
      ...["-hide_banner", "-loglevel", "error", "-y", "-ss", at.toFixed(3), "-i", r.url],
      ...["-t", (r.to + LISTEN_S[1] - at).toFixed(3), "-map", "0:a:0", "-ac", "1"],
      ...["-ar", "16000", "-c:a", "pcm_s16le", wav],
    ]);
    if (err) throw new Error(err);
    const got = await ask({ wav, says: r.says });
    if (got.ok !== true) throw new Error(String(got.error ?? "nothing was heard"));
    return { ...(got as unknown as Heard), at };
  } catch (e) {
    return { ok: false, error: (e as Error).message.slice(-300) };
  } finally {
    await rm(dir, { recursive: true, force: true }).catch(() => {});
  }
}
