// Fact-checks already published (2026-12-17, the author's "yes lets do all
// 3"): Google's Fact Check Tools API lists the fact-checks that newsrooms
// have published (ClaimReview). For each clip cut in the last two days, the
// clipper asks it about the speaker and the clip's subject, keeps the checks
// whose claim shares enough words with what was said, and files them on the
// clip's Admin page. A match is a lead, not a finding: none is shown on the
// public page until the author presses Show (status 'shown'); Dismiss keeps
// it off for good.
//
// Needs an API key (Google Cloud → Credentials → API key, with the Fact
// Check Tools API enabled), pasted on Settings and kept as `factcheck_key`.

import type { Env } from "../env";
import { all, run } from "../lib/d1";
import { getSecret } from "../write/stored-key";

type Fetch = typeof fetch;

export const FC_SECRET = "factcheck_key";
const API = "https://factchecktools.googleapis.com/v1alpha1/claims:search";
/** Clips looked at in one run, and how far back. */
export const FC_PER_RUN = 12;
export const FC_DAYS = 2;
/** A claim from up to a year before. */
export const FC_MAX_AGE_DAYS = 365;

export interface FactCheck {
  clip_id: string;
  url: string;
  claim: string;
  claimant: string | null;
  claim_date: string | null;
  publisher: string;
  title: string | null;
  rating: string;
  review_date: string | null;
  overlap: number;
  status: "found" | "shown" | "dismissed";
}

interface ApiClaim {
  text?: string;
  claimant?: string;
  claimDate?: string;
  claimReview?: Array<{
    publisher?: { name?: string; site?: string };
    url?: string;
    title?: string;
    reviewDate?: string;
    textualRating?: string;
    languageCode?: string;
  }>;
}

const STOP = new Set(
  "about above after again against also among another around because been before being below between both could does doing down during each even every from further have having here into just more most much must only other over said same should since some such than that their them then there these they this those through under until very were what when where which while will with would your yours says said year years people canada canadian government minister prime house question asked says".split(
    " ",
  ),
);

/** The words that carry meaning: four letters or more, not common ones. Pure. */
export function wordsOf(t: string): Set<string> {
  const out = new Set<string>();
  for (const w of t.toLowerCase().match(/[a-z][a-z'’-]{3,}/g) ?? []) {
    const s = w.replace(/['’]s$/, "").replace(/s$/, "");
    if (s.length >= 4 && !STOP.has(w) && !STOP.has(s)) out.add(s);
  }
  return out;
}

/** How much of a claim's meaning is in what the clip says: the share of the
 *  claim's words found in the clip, and how many. Pure. */
export function overlapOf(claim: string, clip: Set<string>): { share: number; n: number } {
  const c = wordsOf(claim);
  if (!c.size) return { share: 0, n: 0 };
  let n = 0;
  for (const w of c) if (clip.has(w)) n++;
  return { share: n / c.size, n };
}

/** A claim counts as about the clip when much of it was said there, or a
 *  little of it was said by the same person. Pure. */
export function isMatch(o: { share: number; n: number }, sameSpeaker: boolean): boolean {
  return (o.n >= 3 && o.share >= 0.4) || (sameSpeaker && o.n >= 2 && o.share >= 0.25);
}

/** The speaker's surname from the clip's label ("Rt. Hon. Mark Carney"). Pure. */
export function surname(speaker: string | null): string | null {
  const s = (speaker ?? "")
    .replace(/\(.*?\)/g, "")
    .replace(/[:>]/g, " ")
    .replace(
      /\b(Rt|Right|Hon|Honourable|Mr|Mrs|Ms|Dr|Senator|Chairman|Chair|President|Prime|Minister|Speaker|The)\.?\b/gi,
      " ",
    )
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  const last = s[s.length - 1];
  return last && /^[A-Z][a-zA-Z'’-]{2,}$/.test(last) ? last : null;
}

/** What to ask: the speaker with the subject, then the subject alone. Pure. */
export function queriesFor(r: {
  speaker: string | null;
  headline?: string | null;
  story?: string | null;
}): string[] {
  const who = surname(r.speaker);
  const subject = [...wordsOf(`${r.story ?? ""} ${r.headline ?? ""}`)]
    .filter((w) => !who || w !== who.toLowerCase())
    .slice(0, 3)
    .join(" ");
  const out: string[] = [];
  if (who && subject) out.push(`${who} ${subject}`);
  if (who) out.push(who);
  if (subject) out.push(subject);
  return [...new Set(out)].slice(0, 2);
}

/** One query to Google. */
export async function searchClaims(
  key: string,
  query: string,
  f: Fetch = fetch,
): Promise<{ ok: true; claims: ApiClaim[] } | { ok: false; reason: string; status: number }> {
  const q = new URLSearchParams({
    query,
    languageCode: "en",
    maxAgeDays: String(FC_MAX_AGE_DAYS),
    pageSize: "20",
    key,
  });
  const res = await f(`${API}?${q}`).catch(
    (e: Error) => ({ ok: false, status: 0, text: async () => e.message }) as Response,
  );
  if (!res.ok) {
    const body = await res.text();
    return {
      ok: false,
      status: res.status,
      reason: /SERVICE_DISABLED|has not been used|is disabled/i.test(body)
        ? "The Fact Check Tools API is switched off in your Google project. Switch it on in Google Cloud (APIs & Services → Library)."
        : /API_KEY_INVALID|API key not valid/i.test(body)
          ? "Google says that API key is not valid."
          : `Google answered ${res.status}: ${body.replace(/\s+/g, " ").slice(0, 160)}`,
    };
  }
  const j = (await res.json()) as { claims?: ApiClaim[] };
  return { ok: true, claims: j.claims ?? [] };
}

/** The checks among `claims` that are about this clip, one per review. Pure. */
export function matchesFor(
  r: {
    id: string;
    speaker: string | null;
    text: string;
    headline?: string | null;
    dek?: string | null;
  },
  claims: ApiClaim[],
): FactCheck[] {
  const clip = wordsOf(`${r.text} ${r.headline ?? ""} ${r.dek ?? ""}`);
  const who = surname(r.speaker)?.toLowerCase() ?? null;
  const out = new Map<string, FactCheck>();
  for (const c of claims) {
    if (!c.text) continue;
    const same = !!who && (c.claimant ?? "").toLowerCase().includes(who);
    const o = overlapOf(c.text, clip);
    if (!isMatch(o, same)) continue;
    for (const v of c.claimReview ?? []) {
      if (!v.url || (v.languageCode && !v.languageCode.startsWith("en"))) continue;
      out.set(v.url, {
        clip_id: r.id,
        url: v.url,
        claim: c.text.slice(0, 600),
        claimant: c.claimant ?? null,
        claim_date: c.claimDate ?? null,
        publisher: v.publisher?.name || v.publisher?.site || new URL(v.url).hostname,
        title: v.title ?? null,
        rating: (v.textualRating ?? "No rating given").slice(0, 200),
        review_date: v.reviewDate ?? null,
        overlap: Math.round(o.share * 100) / 100,
        status: "found",
      });
    }
  }
  return [...out.values()].sort((a, b) => b.overlap - a.overlap).slice(0, 6);
}

/** Test a key with one small query. */
export async function testKey(
  key: string,
  f: Fetch = fetch,
): Promise<{ ok: true } | { ok: false; reason: string }> {
  const r = await searchClaims(key, "Canada", f);
  return r.ok ? { ok: true } : { ok: false, reason: r.reason };
}

async function keyOf(env: Env): Promise<string | null> {
  return (await getSecret(env, FC_SECRET).catch(() => null))?.value ?? null;
}

interface ClipBits {
  id: string;
  speaker: string | null;
  text: string;
  headline: string | null;
  dek: string | null;
  story: string | null;
}

async function store(env: Env, checks: FactCheck[]): Promise<void> {
  for (const k of checks)
    await run(
      env.DB,
      `INSERT INTO clip_factchecks (clip_id, url, claim, claimant, claim_date, publisher, title, rating, review_date, overlap, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'found')
       ON CONFLICT(clip_id, url) DO UPDATE SET rating = excluded.rating, title = excluded.title`,
      [
        k.clip_id,
        k.url,
        k.claim,
        k.claimant,
        k.claim_date,
        k.publisher,
        k.title,
        k.rating,
        k.review_date,
        k.overlap,
      ],
    );
}

/** Look up one clip now (Admin's Look again). */
export async function lookClip(
  env: Env,
  r: ClipBits,
  f: Fetch = fetch,
): Promise<{ ok: true; found: number } | { ok: false; reason: string }> {
  const key = await keyOf(env);
  if (!key) return { ok: false, reason: "Paste a Fact Check Tools key on Settings first." };
  const claims: ApiClaim[] = [];
  for (const q of queriesFor(r)) {
    const res = await searchClaims(key, q, f);
    if (!res.ok) return { ok: false, reason: res.reason };
    claims.push(...res.claims);
  }
  const found = matchesFor(r, claims);
  await store(env, found);
  await run(
    env.DB,
    "INSERT INTO clip_factcheck_looks (clip_id, at, found) VALUES (?, datetime('now'), ?) ON CONFLICT(clip_id) DO UPDATE SET at = excluded.at, found = excluded.found",
    [r.id, found.length],
  );
  return { ok: true, found: found.length };
}

/** The full check's step: clips cut in the last two days not looked at yet. */
export async function lookRecent(env: Env, f: Fetch = fetch): Promise<string[]> {
  if (!(await keyOf(env))) return [];
  const rows = await all<ClipBits>(
    env.DB,
    `SELECT m.id, m.speaker, m.text, m.headline, m.dek, m.story FROM clip_moments m
     LEFT JOIN clip_factcheck_looks l ON l.clip_id = m.id
     WHERE m.clip_key IS NOT NULL AND l.clip_id IS NULL
       AND COALESCE(m.cut_at, m.created_at) >= datetime('now', ?) AND m.source_id NOT LIKE 'kick%'
     ORDER BY COALESCE(m.post_score, 0) DESC LIMIT ?`,
    [`-${FC_DAYS} days`, FC_PER_RUN],
  ).catch(() => []);
  let found = 0;
  let looked = 0;
  for (const r of rows) {
    const res = await lookClip(env, r, f).catch((e: Error) => ({
      ok: false as const,
      reason: e.message,
    }));
    if (!res.ok) return [`Fact-checks: stopped (${res.reason})`];
    looked++;
    found += res.found;
  }
  return looked ? [`Fact-checks: looked at ${looked} clips, ${found} published checks found`] : [];
}

export async function checksOf(env: Env, clipId: string, shownOnly = false): Promise<FactCheck[]> {
  return all<FactCheck>(
    env.DB,
    `SELECT clip_id, url, claim, claimant, claim_date, publisher, title, rating, review_date, overlap, status
     FROM clip_factchecks WHERE clip_id = ? ${shownOnly ? "AND status = 'shown'" : "AND status != 'dismissed'"}
     ORDER BY status = 'shown' DESC, overlap DESC`,
    [clipId],
  ).catch(() => []);
}

export async function lookedAt(env: Env, clipId: string): Promise<string | null> {
  const r = await all<{ at: string }>(
    env.DB,
    "SELECT at FROM clip_factcheck_looks WHERE clip_id = ?",
    [clipId],
  ).catch(() => []);
  return r[0]?.at ?? null;
}

export async function setStatus(
  env: Env,
  clipId: string,
  url: string,
  status: FactCheck["status"],
): Promise<void> {
  await run(env.DB, "UPDATE clip_factchecks SET status = ? WHERE clip_id = ? AND url = ?", [
    status,
    clipId,
    url,
  ]);
}

/** "PolitiFact rated it Mostly False", with the date. Pure. */
export function ratingLine(k: FactCheck): string {
  const when = k.review_date
    ? new Date(k.review_date).toLocaleDateString("en-CA", {
        month: "long",
        day: "numeric",
        year: "numeric",
        timeZone: "UTC",
      })
    : null;
  return `${k.publisher} rated it: ${k.rating}${when ? ` (${when})` : ""}`;
}
