// Google Search Console (2026-12-17, the author's "yes lets do all 3" after
// Analytics: what people searched on Google to find the site, how often it
// showed and where it ranked, the Videos tab, Discover and Google News, the
// sitemaps Google holds, and one page's index status). It rides on the
// Analytics key (`ga_oauth`, site/traffic.ts), approved once more with the
// `webmasters` scope, so the same Google account must own or be a full user
// of canopticon.com in Search Console.
//
// Writes to Google only when the author presses a button: sending a sitemap.

import type { Env } from "../env";
import { type GaKey, gaAccess, gaKey, saveGaKey } from "./traffic";

type Fetch = typeof fetch;

export const SC_SCOPE = "https://www.googleapis.com/auth/webmasters";
const API = "https://www.googleapis.com/webmasters/v3";

/** The sitemaps the site serves, in the order the page lists them. */
export const OUR_SITEMAPS = ["sitemap.xml", "news-sitemap.xml", "video-sitemap.xml"] as const;

export interface ScSite {
  url: string; // "sc-domain:canopticon.com" or "https://canopticon.com/"
  permission: string;
}

/** Whether the kept key was approved for Search Console. */
export function scGranted(k: GaKey | null): boolean {
  return !!k?.scope && k.scope.includes("auth/webmasters");
}

/** Google's error in plain words. */
export function scWhy(status: number, body: string): string {
  if (/SERVICE_DISABLED|has not been used in project|it is disabled/i.test(body))
    return "The Google Search Console API is switched off in your Google project. Switch it on in Google Cloud (APIs & Services → Library), wait a minute and try again.";
  if (status === 403)
    return "Google refused: the connected account is not an owner or full user of canopticon.com in Search Console.";
  if (status === 401) return "Google refused the key: reconnect on Settings.";
  return `Google answered ${status}: ${body.replace(/\s+/g, " ").slice(0, 200)}`;
}

const fail = (e: Error) => ({ ok: false, status: 0, text: async () => e.message }) as Response;

/** Every Search Console property the account can see. */
export async function listSites(
  access: string,
  f: Fetch = fetch,
): Promise<{ ok: true; sites: ScSite[] } | { ok: false; reason: string }> {
  const res = await f(`${API}/sites`, { headers: { authorization: `Bearer ${access}` } }).catch(
    fail,
  );
  if (!res.ok) return { ok: false, reason: scWhy(res.status, await res.text()) };
  const j = (await res.json()) as {
    siteEntry?: Array<{ siteUrl?: string; permissionLevel?: string }>;
  };
  return {
    ok: true,
    sites: (j.siteEntry ?? [])
      .filter((s) => s.siteUrl)
      .map((s) => ({ url: s.siteUrl as string, permission: s.permissionLevel ?? "" })),
  };
}

/** canopticon.com's property: the domain property first, else the
 *  https://canopticon.com/ one; never one the account has not verified. Pure. */
export function pickSite(sites: ScSite[]): ScSite | null {
  const ok = sites.filter(
    (s) => /canopticon\.com/i.test(s.url) && s.permission !== "siteUnverifiedUser",
  );
  return (
    ok.find((s) => s.url === "sc-domain:canopticon.com") ??
    ok.find((s) => s.url === "https://canopticon.com/") ??
    ok[0] ??
    null
  );
}

/** Look for the property and keep what was found on the key. */
export async function findSite(
  env: Env,
  f: Fetch = fetch,
): Promise<{ ok: true; site: ScSite | null; sites: ScSite[] } | { ok: false; reason: string }> {
  const a = await gaAccess(env, f);
  if (!a.ok) return a;
  const listed = await listSites(a.access, f);
  const fresh = (await gaKey(env)) ?? a.key;
  if (!listed.ok) {
    await saveGaKey(env, { ...fresh, scError: listed.reason });
    return listed;
  }
  const site = pickSite(listed.sites);
  const { scError: _e, ...rest } = fresh;
  await saveGaKey(env, { ...rest, ...(site ? { scSite: site.url } : {}) });
  return { ok: true, site, sites: listed.sites };
}

// ---------------------------------------------------------------------------
// The report.

export interface ScTotals {
  clicks: number;
  impressions: number;
  ctr: number;
  position: number;
}

export interface ScRow extends ScTotals {
  key: string;
}

export interface ScSitemap {
  path: string;
  lastSubmitted: string | null;
  lastDownloaded: string | null;
  pending: boolean;
  errors: number;
  warnings: number;
  submitted: number;
  indexed: number | null;
}

export interface ScReport {
  ok: true;
  site: string;
  days: number;
  start: string;
  end: string;
  totals: ScTotals;
  before: ScTotals;
  queries: ScRow[];
  pages: ScRow[];
  video: ScTotals;
  videoPages: ScRow[];
  discover: ScTotals;
  news: ScTotals;
  sitemaps: ScSitemap[];
}

const ZERO: ScTotals = { clicks: 0, impressions: 0, ctr: 0, position: 0 };

interface ScResponse {
  rows?: Array<{
    keys?: string[];
    clicks?: number;
    impressions?: number;
    ctr?: number;
    position?: number;
  }>;
}

function totalsOf(r: ScResponse | null): ScTotals {
  const row = r?.rows?.[0];
  if (!row) return { ...ZERO };
  return {
    clicks: row.clicks ?? 0,
    impressions: row.impressions ?? 0,
    ctr: row.ctr ?? 0,
    position: row.position ?? 0,
  };
}

/** Rows keyed by their first dimension; page addresses made site-relative. Pure. */
export function rowsOf(r: ScResponse | null): ScRow[] {
  return (r?.rows ?? []).map((x) => ({
    key: (x.keys?.[0] ?? "").replace(/^https?:\/\/(www\.)?canopticon\.com/i, "") || "/",
    clicks: x.clicks ?? 0,
    impressions: x.impressions ?? 0,
    ctr: x.ctr ?? 0,
    position: x.position ?? 0,
  }));
}

/** The date `n` days before `iso`. Pure. */
export function daysBefore(iso: string, n: number): string {
  return new Date(Date.parse(`${iso}T12:00:00Z`) - n * 86_400_000).toISOString().slice(0, 10);
}

/** The two periods for `days` days ending `today`. Pure. */
export function periods(
  days: number,
  today: string,
): { start: string; end: string; bStart: string; bEnd: string } {
  const start = daysBefore(today, days - 1);
  return {
    start,
    end: today,
    bStart: daysBefore(start, days),
    bEnd: daysBefore(start, 1),
  };
}

/** Sitemaps as Google lists them, ours first. Pure. */
export function shapeSitemaps(j: {
  sitemap?: Array<{
    path?: string;
    lastSubmitted?: string;
    lastDownloaded?: string;
    isPending?: boolean;
    errors?: string | number;
    warnings?: string | number;
    contents?: Array<{ submitted?: string | number; indexed?: string | number }>;
  }>;
}): ScSitemap[] {
  const out = (j.sitemap ?? []).map((s) => ({
    path: s.path ?? "",
    lastSubmitted: s.lastSubmitted ?? null,
    lastDownloaded: s.lastDownloaded ?? null,
    pending: !!s.isPending,
    errors: Number(s.errors ?? 0),
    warnings: Number(s.warnings ?? 0),
    submitted: (s.contents ?? []).reduce((t, c) => t + Number(c.submitted ?? 0), 0),
    indexed: (s.contents ?? []).some((c) => c.indexed !== undefined)
      ? (s.contents ?? []).reduce((t, c) => t + Number(c.indexed ?? 0), 0)
      : null,
  }));
  const rank = (p: string) => {
    const i = OUR_SITEMAPS.findIndex((m) => p.endsWith(`/${m}`));
    return i < 0 ? 99 : i;
  };
  return out.sort((a, b) => rank(a.path) - rank(b.path));
}

const cache = new Map<string, { at: number; report: ScReport }>();
const CACHE_MS = 5 * 60_000;

/** The Search Console report for `days` days, kept five minutes per isolate. */
export async function searchReport(
  env: Env,
  days: number,
  f: Fetch = fetch,
  opts: { fresh?: boolean } = {},
): Promise<ScReport | { ok: false; reason: string; needs?: "reconnect" | "site" }> {
  const k = await gaKey(env);
  if (!scGranted(k))
    return {
      ok: false,
      reason: "Reconnect Google on Settings to add Search Console.",
      needs: "reconnect",
    };
  const a = await gaAccess(env, f);
  if (!a.ok) return a;
  const site = a.key.scSite;
  if (!site)
    return {
      ok: false,
      reason: a.key.scError ?? "No Search Console property for canopticon.com was found yet.",
      needs: "site",
    };
  const key = `${site}:${days}`;
  const hit = cache.get(key);
  if (!opts.fresh && hit && Date.now() - hit.at < CACHE_MS) return hit.report;
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "America/Toronto" });
  const p = periods(days, today);
  const base = `${API}/sites/${encodeURIComponent(site)}`;
  const auth = { authorization: `Bearer ${a.access}` };
  const q = (body: Record<string, unknown>) =>
    f(`${base}/searchAnalytics/query`, {
      method: "POST",
      headers: { ...auth, "content-type": "application/json" },
      body: JSON.stringify({ dataState: "all", ...body }),
    }).catch(fail);
  const now = { startDate: p.start, endDate: p.end };
  const res = await Promise.all([
    q({ ...now, type: "web" }),
    q({ startDate: p.bStart, endDate: p.bEnd, type: "web" }),
    q({ ...now, type: "web", dimensions: ["query"], rowLimit: 30 }),
    q({ ...now, type: "web", dimensions: ["page"], rowLimit: 30 }),
    q({ ...now, type: "video" }),
    q({ ...now, type: "video", dimensions: ["page"], rowLimit: 15 }),
    q({ ...now, type: "discover" }),
    q({ ...now, type: "googleNews" }),
    f(`${base}/sitemaps`, { headers: auth }).catch(fail),
  ]);
  const first = res[0] as Response;
  if (!first.ok) return { ok: false, reason: scWhy(first.status, await first.text()) };
  const json = async (r: Response | undefined) =>
    r?.ok ? ((await r.json().catch(() => null)) as ScResponse | null) : null;
  const [tot, bef, qs, pg, vid, vidPg, disc, news] = await Promise.all(
    res.slice(0, 8).map((r) => json(r)),
  );
  const smRes = res[8];
  const sitemaps = smRes?.ok
    ? shapeSitemaps((await smRes.json().catch(() => ({}))) as Parameters<typeof shapeSitemaps>[0])
    : [];
  const report: ScReport = {
    ok: true,
    site,
    days,
    start: p.start,
    end: p.end,
    totals: totalsOf(tot ?? null),
    before: totalsOf(bef ?? null),
    queries: rowsOf(qs ?? null),
    pages: rowsOf(pg ?? null),
    video: totalsOf(vid ?? null),
    videoPages: rowsOf(vidPg ?? null),
    discover: totalsOf(disc ?? null),
    news: totalsOf(news ?? null),
    sitemaps,
  };
  cache.set(key, { at: Date.now(), report });
  return report;
}

/** Send one of the site's sitemaps to Google. */
export async function submitSitemap(
  env: Env,
  name: string,
  f: Fetch = fetch,
): Promise<{ ok: true } | { ok: false; reason: string }> {
  if (!(OUR_SITEMAPS as readonly string[]).includes(name))
    return { ok: false, reason: "That is not one of the site's sitemaps." };
  const a = await gaAccess(env, f);
  if (!a.ok) return a;
  const site = a.key.scSite;
  if (!site) return { ok: false, reason: "No Search Console property chosen yet." };
  const res = await f(
    `${API}/sites/${encodeURIComponent(site)}/sitemaps/${encodeURIComponent(`https://canopticon.com/${name}`)}`,
    { method: "PUT", headers: { authorization: `Bearer ${a.access}` } },
  ).catch(fail);
  if (!res.ok) return { ok: false, reason: scWhy(res.status, await res.text()) };
  for (const k of cache.keys()) cache.delete(k);
  return { ok: true };
}

export interface Inspection {
  url: string;
  verdict: string;
  coverage: string;
  lastCrawl: string | null;
  googleCanonical: string | null;
  userCanonical: string | null;
  robots: string;
  fetch: string;
}

/** A canopticon.com address from what was typed: a path or a full address. Pure. */
export function inspectUrlOf(typed: string): string | null {
  const t = typed.trim();
  if (!t) return null;
  if (t.startsWith("/")) return `https://canopticon.com${t}`;
  try {
    const u = new URL(t);
    if (!/^(www\.)?canopticon\.com$/i.test(u.hostname)) return null;
    return `https://canopticon.com${u.pathname}${u.search}`;
  } catch {
    return null;
  }
}

/** What Google knows about one page. */
export async function inspectUrl(
  env: Env,
  url: string,
  f: Fetch = fetch,
): Promise<{ ok: true; result: Inspection } | { ok: false; reason: string }> {
  const a = await gaAccess(env, f);
  if (!a.ok) return a;
  const site = a.key.scSite;
  if (!site) return { ok: false, reason: "No Search Console property chosen yet." };
  const res = await f("https://searchconsole.googleapis.com/v1/urlInspection/index:inspect", {
    method: "POST",
    headers: { authorization: `Bearer ${a.access}`, "content-type": "application/json" },
    body: JSON.stringify({ inspectionUrl: url, siteUrl: site, languageCode: "en-CA" }),
  }).catch(fail);
  if (!res.ok) return { ok: false, reason: scWhy(res.status, await res.text()) };
  const j = (await res.json()) as {
    inspectionResult?: {
      indexStatusResult?: {
        verdict?: string;
        coverageState?: string;
        lastCrawlTime?: string;
        googleCanonical?: string;
        userCanonical?: string;
        robotsTxtState?: string;
        pageFetchState?: string;
      };
    };
  };
  const s = j.inspectionResult?.indexStatusResult ?? {};
  return {
    ok: true,
    result: {
      url,
      verdict: s.verdict ?? "UNKNOWN",
      coverage: s.coverageState ?? "Google gave no status",
      lastCrawl: s.lastCrawlTime ?? null,
      googleCanonical: s.googleCanonical ?? null,
      userCanonical: s.userCanonical ?? null,
      robots: s.robotsTxtState ?? "",
      fetch: s.pageFetchState ?? "",
    },
  };
}

/** One sentence for the page after an inspection. Pure. */
export function inspectionWords(r: Inspection): string {
  const path = r.url.replace(/^https:\/\/canopticon\.com/, "") || "/";
  const state =
    r.verdict === "PASS"
      ? "is on Google"
      : r.verdict === "NEUTRAL"
        ? "is not on Google"
        : r.verdict === "FAIL"
          ? "has a problem on Google"
          : "has no verdict from Google";
  const crawl = r.lastCrawl
    ? `last crawled ${new Date(r.lastCrawl).toLocaleDateString("en-CA", { timeZone: "America/Toronto", month: "short", day: "numeric", year: "numeric" })}`
    : "never crawled";
  const canon =
    r.googleCanonical && r.userCanonical && r.googleCanonical !== r.userCanonical
      ? ` Google chose a different main address: ${r.googleCanonical}.`
      : "";
  return `${path} ${state}: ${r.coverage}; ${crawl}.${canon}`;
}
