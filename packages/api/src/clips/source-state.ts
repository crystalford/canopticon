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
