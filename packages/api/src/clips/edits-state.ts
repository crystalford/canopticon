// The clipper's automatic edits, each with its own switch (2026-12-19, the
// author: "anything that's automated like that … have a toggle so I can
// actually know what is actually happening in the background and I could just
// switch it off"). An edit is a video the clipper assembles by itself from
// several stretches or recordings, beyond cutting one moment. Switched off, it
// is never started by a check; what it already made stays, and the probes and
// Admin buttons that make one by hand still work. Kept as one stored setting,
// the keys switched off, like the sources' switches.

import type { Env } from "../env";
import { dropSecret, getSecret, putSecret } from "../write/stored-key";

export type EditKey = "week" | "roundup" | "across" | "thennow" | "supercut";

export interface EditSpec {
  key: EditKey;
  name: string;
  /** What it makes and when, in one plain sentence. */
  what: string;
}

export const EDITS: EditSpec[] = [
  {
    key: "week",
    name: "This week in Parliament",
    what: "Friday afternoon: the week's cuts arranged into one programme, then uploaded to YouTube and posted as a Substack Note.",
  },
  {
    key: "roundup",
    name: "Who said what today",
    what: "Each evening: two or more people on the day's main subject, one stretch each, joined into one video.",
  },
  {
    key: "across",
    name: "Cuts joined across recordings",
    what: "Each evening: stretches on one subject from different recordings of the last three days, joined into a thread.",
  },
  {
    key: "thennow",
    name: "Said then, said now",
    what: "At every check: a strong clip beside what the same person said before, from Hansard or our recordings, as one video.",
  },
  {
    key: "supercut",
    name: "Every Poilievre exchange",
    what: "After each Question Period: all of Poilievre's questions and the answers, back to back.",
  },
];

const KEYS = new Set<string>(EDITS.map((e) => e.key));
const NAME = "clips_edits_off";

export async function editsOff(env: Env): Promise<Set<EditKey>> {
  try {
    const v = (await getSecret(env, NAME)).value;
    const list = v ? (JSON.parse(v) as unknown) : [];
    return new Set(
      (Array.isArray(list) ? list : []).filter((k): k is EditKey => KEYS.has(String(k))),
    );
  } catch {
    return new Set();
  }
}

export async function editOn(env: Env, key: EditKey): Promise<boolean> {
  return !(await editsOff(env)).has(key);
}

export async function setEditOn(env: Env, key: string, on: boolean): Promise<boolean> {
  if (!KEYS.has(key)) return false;
  const off = await editsOff(env);
  if (on) off.delete(key as EditKey);
  else off.add(key as EditKey);
  if (off.size) await putSecret(env, NAME, JSON.stringify([...off].sort()), `${off.size} off`);
  else await dropSecret(env, NAME);
  return true;
}

/** Every edit with its state, in the order shown. */
export async function editStates(env: Env): Promise<Array<EditSpec & { on: boolean }>> {
  const off = await editsOff(env);
  return EDITS.map((e) => ({ ...e, on: !off.has(e.key) }));
}
