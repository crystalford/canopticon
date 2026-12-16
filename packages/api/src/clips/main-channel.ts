/** The main YouTube channel takes only the big players (2026-12-16, the
 *  author: "the last video was Olszewski, I have no idea who that is …
 *  it should just be like Trump, Carney … the big players only", with the
 *  second channel left as it is, since it performs better).
 *
 *  Two tests, both needed: someone on this list speaks in the clip or is
 *  named in its headline, and the clip's own quality score (without the
 *  timing points that riding the wave adds) is MAIN_QUALITY_MIN or more.
 *  The Olszewski clip had reached the main channel at quality 6 plus 2
 *  timing points. The list is edited on the Clips page and kept as
 *  `clips_main_names`. */
import type { Env } from "../env";
import { getSecret, putSecret } from "../write/stored-key";

export const MAIN_NAMES_KEY = "clips_main_names";
export const MAIN_QUALITY_MIN = 7;

/** Heads of government and the few names every viewer knows. */
export const MAIN_NAMES_DEFAULT = [
  "Trump",
  "Carney",
  "Poilievre",
  "Putin",
  "Zelensky",
  "Modi",
  "Xi Jinping",
  "Musk",
  "Vance",
  "Rubio",
  "Hegseth",
  "Doug Ford",
  "Danielle Smith",
  "Legault",
  "Eby",
  "Trudeau",
  "Sheinbaum",
  "Starmer",
  "Macron",
  "Netanyahu",
];

/** The names from one line of text: commas or new lines between them. */
export function parseNames(text: string): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of text.split(/[\n,]+/)) {
    const n = raw.replace(/\s+/g, " ").trim().slice(0, 40);
    if (n.length < 2 || seen.has(n.toLowerCase())) continue;
    seen.add(n.toLowerCase());
    out.push(n);
    if (out.length >= 60) break;
  }
  return out;
}

export async function mainNames(env: Env): Promise<string[]> {
  const s = await getSecret(env, MAIN_NAMES_KEY).catch(() => ({ value: null }));
  if (s.value)
    try {
      const v = JSON.parse(s.value) as unknown;
      if (Array.isArray(v)) return parseNames(v.join("\n"));
    } catch {}
  return MAIN_NAMES_DEFAULT;
}

export async function saveMainNames(env: Env, text: string): Promise<string[]> {
  const names = parseNames(text);
  await putSecret(
    env,
    MAIN_NAMES_KEY,
    JSON.stringify(names.length ? names : MAIN_NAMES_DEFAULT),
    "names",
  );
  return names.length ? names : MAIN_NAMES_DEFAULT;
}

const reEscape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** The first listed name in a clip's headline or among its speakers, or null.
 *  Whole words only, so "Eby" does not match "Ebyline". */
export function bigPlayer(
  names: string[],
  ...texts: Array<string | null | undefined>
): string | null {
  const text = texts.filter(Boolean).join("\n");
  for (const n of names) {
    if (new RegExp(`(^|[^\\p{L}])${reEscape(n)}($|[^\\p{L}])`, "iu").test(text)) return n;
  }
  return null;
}

/** The speakers in a clip's stored turns: their names and roles, never
 *  what they said (a guest who mentions Trump is not Trump; the first pass
 *  matched the words and queued Frank McKenna). */
export function speakersOf(turns: string | null): string[] {
  try {
    const t = JSON.parse(turns || "[]") as Array<{ speaker?: string | null; name?: string | null }>;
    if (!Array.isArray(t)) return [];
    return t.flatMap((x) => [x?.speaker ?? "", x?.name ?? ""]).filter(Boolean);
  } catch {
    return [];
  }
}

/** Whether the main channel may take a clip. */
export function mainTakes(
  names: string[],
  c: { quality: number | null; headline: string | null; turns: string | null },
): boolean {
  if ((c.quality ?? 0) < MAIN_QUALITY_MIN) return false;
  return bigPlayer(names, c.headline, ...speakersOf(c.turns)) !== null;
}
