// Which sources are switched off (2026-12-11, Admin's Sources page): a list
// kept as one stored setting. A source switched off is not looked at by the
// watch; what it already found, planned or cut stays as it is.

import type { Env } from "../env";
import { dropSecret, getSecret, putSecret } from "../write/stored-key";
import { SOURCE_KEYS } from "./source-registry";

const NAME = "clips_sources_off";

export async function sourcesOff(env: Env): Promise<Set<string>> {
  try {
    const v = (await getSecret(env, NAME)).value;
    const list = v ? (JSON.parse(v) as unknown) : [];
    return new Set(Array.isArray(list) ? list.filter((k) => SOURCE_KEYS.has(String(k))) : []);
  } catch {
    return new Set();
  }
}

export async function setSourceOn(env: Env, key: string, on: boolean): Promise<void> {
  if (!SOURCE_KEYS.has(key)) return;
  const off = await sourcesOff(env);
  if (on) off.delete(key);
  else off.add(key);
  if (off.size) await putSecret(env, NAME, JSON.stringify([...off].sort()), `${off.size} off`);
  else await dropSecret(env, NAME);
}

/** A source's own limits, set on Admin's Sources page (2026-12-11): how
 *  many recordings it reads a day, and the posting score its cuts need
 *  (for X, never under X's own bar). Unset means the default. */
export interface SourceSetting {
  perDay?: number;
  bar?: number;
}

const SETTINGS = "clips_source_settings";

export async function sourceSettings(env: Env): Promise<Record<string, SourceSetting>> {
  try {
    const v = (await getSecret(env, SETTINGS)).value;
    const o = v ? (JSON.parse(v) as Record<string, SourceSetting>) : {};
    const out: Record<string, SourceSetting> = {};
    for (const [k, s] of Object.entries(o ?? {})) if (SOURCE_KEYS.has(k)) out[k] = cleanSetting(s);
    return out;
  } catch {
    return {};
  }
}

export function cleanSetting(s: SourceSetting | null | undefined): SourceSetting {
  const out: SourceSetting = {};
  const n = (x: unknown, lo: number, hi: number) =>
    typeof x === "number" && Number.isFinite(x)
      ? Math.min(hi, Math.max(lo, Math.round(x)))
      : undefined;
  const p = n(s?.perDay, 0, 50);
  const b = n(s?.bar, 1, 10);
  if (p !== undefined) out.perDay = p;
  if (b !== undefined) out.bar = b;
  return out;
}

export async function setSourceSetting(env: Env, key: string, s: SourceSetting): Promise<void> {
  if (!SOURCE_KEYS.has(key)) return;
  const all = await sourceSettings(env);
  const c = cleanSetting(s);
  if (c.perDay === undefined && c.bar === undefined) delete all[key];
  else all[key] = c;
  if (Object.keys(all).length)
    await putSecret(env, SETTINGS, JSON.stringify(all), `${Object.keys(all).length} set`);
  else await dropSecret(env, SETTINGS);
}

/** Each source's own posting bar, for the lanes. */
export async function sourceBars(env: Env): Promise<Record<string, number>> {
  const s = await sourceSettings(env);
  const out: Record<string, number> = {};
  for (const [k, v] of Object.entries(s)) if (v.bar !== undefined) out[k] = v.bar;
  return out;
}
