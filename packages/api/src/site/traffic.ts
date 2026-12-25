// Site traffic from Google Analytics (2026-12-17, the author: "can you read
// my google analytics", then "go ahead" on building it into Admin). The site
// carries Google Tag Manager on public pages (layout.ts, GTM-MR4VTXPW), which
// feeds a GA4 property. This reads that property with the Google Analytics
// Data API, through the Google app already kept for YouTube, approved once
// more for read-only Analytics access with the Google account that owns the
// property (a YouTube key may belong to a brand account, which cannot see
// it, so Analytics has its own key, `ga_oauth`).
//
// Nothing here writes to Google. Admin's own pages carry no tag, and neither
// do pages a signed-in operator views, so the author's own reading is not
// counted.

import type { Env } from "../env";
import { getSecret, putSecret } from "../write/stored-key";

type Fetch = typeof fetch;

export const GA_SCOPE = "https://www.googleapis.com/auth/analytics.readonly";
export const GA_SECRET = "ga_oauth";
/** Google sends the approval back to the YouTube callback, the one address
 *  registered on the Google app, which hands it here by the pending slot. */
export const GA_SLOT = "ga";

export interface GaProperty {
  id: string; // "properties/123"
  name: string;
  account: string;
}

export interface GaKey {
  clientId: string;
  clientSecret: string;
  access: string;
  refresh: string;
  expires: number;
  property?: string;
  propertyName?: string;
  properties?: GaProperty[];
  /** Why the last look for properties failed. */
  listError?: string;
  /** The scopes Google granted (2026-12-17); Search Console needs webmasters. */
  scope?: string;
  /** Search Console (site/search-console.ts): canopticon.com's property, or
   *  why none was found. */
  scSite?: string;
  scError?: string;
  /** Google Trends (clips/trends.ts, 2026-12-18): the Google Cloud project
   *  BigQuery queries run in, found on the first read. */
  bqProject?: string;
}

export function gaAuthorizeUrl(a: { clientId: string; state: string; callback: string }): string {
  const q = new URLSearchParams({
    client_id: a.clientId,
    redirect_uri: a.callback,
    response_type: "code",
    scope: `${GA_SCOPE} https://www.googleapis.com/auth/webmasters https://www.googleapis.com/auth/bigquery.readonly`,
    access_type: "offline",
    prompt: "select_account consent",
    state: a.state,
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${q}`;
}

export async function gaKey(env: Env): Promise<GaKey | null> {
  const s = await getSecret(env, GA_SECRET).catch(() => null);
  if (!s?.value) return null;
  try {
    return JSON.parse(s.value) as GaKey;
  } catch {
    return null;
  }
}

export async function saveGaKey(env: Env, k: GaKey): Promise<{ ok: boolean; reason?: string }> {
  const r = await putSecret(env, GA_SECRET, JSON.stringify(k), k.propertyName ?? "connected");
  return r.ok ? { ok: true } : { ok: false, reason: r.reason };
}

/** A live access token, refreshed when within five minutes of running out. */
export async function gaAccess(
  env: Env,
  f: Fetch = fetch,
): Promise<{ ok: true; access: string; key: GaKey } | { ok: false; reason: string }> {
  const k = await gaKey(env);
  if (!k) return { ok: false, reason: "Google Analytics is not connected." };
  if (k.expires - Date.now() > 5 * 60_000) return { ok: true, access: k.access, key: k };
  if (!k.refresh) return { ok: false, reason: "Connect Google Analytics again." };
  const { tokenRequest } = await import("../clips/youtube");
  const t = await tokenRequest(k, { grant_type: "refresh_token", refresh_token: k.refresh }, f);
  if (!t.ok) return { ok: false, reason: t.reason };
  const next: GaKey = { ...k, access: t.access, expires: t.expires };
  if (t.refresh) next.refresh = t.refresh;
  await saveGaKey(env, next);
  return { ok: true, access: t.access, key: next };
}

/** Every GA4 property the approved account can read. */
export async function listProperties(
  access: string,
  f: Fetch = fetch,
): Promise<{ ok: true; properties: GaProperty[] } | { ok: false; reason: string }> {
  const out: GaProperty[] = [];
  let page = "";
  for (let i = 0; i < 5; i++) {
    const res = await f(
      `https://analyticsadmin.googleapis.com/v1beta/accountSummaries?pageSize=200${page ? `&pageToken=${encodeURIComponent(page)}` : ""}`,
      { headers: { authorization: `Bearer ${access}` } },
    ).catch((e: Error) => ({ ok: false, status: 0, text: async () => e.message }) as Response);
    if (!res.ok) return { ok: false, reason: googleWhy(res.status, await res.text()) };
    const j = (await res.json()) as {
      accountSummaries?: Array<{
        displayName?: string;
        propertySummaries?: Array<{ property?: string; displayName?: string }>;
      }>;
      nextPageToken?: string;
    };
    for (const a of j.accountSummaries ?? [])
      for (const p of a.propertySummaries ?? [])
        if (p.property)
          out.push({
            id: p.property,
            name: p.displayName ?? p.property,
            account: a.displayName ?? "",
          });
    if (!j.nextPageToken) break;
    page = j.nextPageToken;
  }
  return { ok: true, properties: out };
}

/** The property most likely to be this site's: one named for it, else the
 *  only one. */
export function pickProperty(ps: GaProperty[]): GaProperty | null {
  return (
    ps.find((p) => /canopticon/i.test(p.name)) ??
    ps.find((p) => /canopticon/i.test(p.account)) ??
    (ps.length === 1 ? (ps[0] ?? null) : null)
  );
}

/** Google's error in plain words, with the API to switch on when that is it. */
export function googleWhy(status: number, body: string): string {
  if (/SERVICE_DISABLED|has not been used in project|it is disabled/i.test(body)) {
    if (/searchconsole|webmasters/i.test(body))
      return "The Google Search Console API is switched off in your Google project. Switch it on in Google Cloud (APIs & Services → Library), wait a minute and try again.";
    const api = /analyticsadmin/i.test(body)
      ? "Google Analytics Admin API"
      : "Google Analytics Data API";
    return `The ${api} is switched off in your Google project. Switch it on in Google Cloud (APIs & Services → Library), wait a minute and try again.`;
  }
  if (status === 403) return "Google refused: the approved account cannot read this property.";
  if (status === 401) return "Google refused the key: connect Google Analytics again.";
  return `Google answered ${status}: ${body.replace(/\s+/g, " ").slice(0, 200)}`;
}

// ---------------------------------------------------------------------------
// The report.

export interface Totals {
  users: number;
  newUsers: number;
  sessions: number;
  views: number;
  /** Seconds of engagement per visitor. */
  engagedPerUser: number;
  engagementRate: number;
}

export interface TrafficReport {
  ok: true;
  property: string;
  propertyName: string;
  days: number;
  at: string;
  now: number | null;
  totals: Totals;
  before: Totals;
  daily: Array<{ date: string; users: number; views: number }>;
  pages: Array<{ path: string; title: string; views: number; users: number }>;
  channels: Array<{ name: string; sessions: number; users: number }>;
  sources: Array<{ name: string; sessions: number; users: number }>;
  countries: Array<{ name: string; users: number }>;
}

interface GaRow {
  dimensionValues?: Array<{ value?: string }>;
  metricValues?: Array<{ value?: string }>;
}
interface GaResponse {
  rows?: GaRow[];
}

const num = (v: string | undefined) => {
  const n = Number(v ?? 0);
  return Number.isFinite(n) ? n : 0;
};
const dim = (r: GaRow, i: number) => r.dimensionValues?.[i]?.value ?? "";
const met = (r: GaRow, i: number) => num(r.metricValues?.[i]?.value);

const TOTAL_METRICS = [
  "activeUsers",
  "newUsers",
  "sessions",
  "screenPageViews",
  "userEngagementDuration",
  "engagementRate",
];

function totalsOf(r: GaRow | undefined): Totals {
  if (!r)
    return { users: 0, newUsers: 0, sessions: 0, views: 0, engagedPerUser: 0, engagementRate: 0 };
  const users = met(r, 0);
  return {
    users,
    newUsers: met(r, 1),
    sessions: met(r, 2),
    views: met(r, 3),
    engagedPerUser: users ? met(r, 4) / users : 0,
    engagementRate: met(r, 5),
  };
}

/** "Canopticon — Ottawa's grants" and "Ottawa's grants | Canopticon" both
 *  give "Ottawa's grants". Pure. */
export function cleanTitle(t: string): string {
  return t
    .replace(/\s*[|·—–-]\s*Canopticon\s*$/i, "")
    .replace(/^\s*Canopticon\s*[|·—–-]\s*/i, "")
    .trim();
}

/** The requests, for `days` days ending today and the same length before. */
export function reportRequests(days: number): unknown[] {
  const now = { startDate: `${days - 1}daysAgo`, endDate: "today", name: "now" };
  const before = { startDate: `${2 * days - 1}daysAgo`, endDate: `${days}daysAgo`, name: "before" };
  const m = (...names: string[]) => names.map((name) => ({ name }));
  const d = (...names: string[]) => names.map((name) => ({ name }));
  return [
    { dateRanges: [now, before], metrics: m(...TOTAL_METRICS) },
    {
      dateRanges: [now],
      dimensions: d("date"),
      metrics: m("activeUsers", "screenPageViews"),
      orderBys: [{ dimension: { dimensionName: "date" } }],
      limit: 400,
    },
    {
      dateRanges: [now],
      dimensions: d("pagePath", "pageTitle"),
      metrics: m("screenPageViews", "activeUsers"),
      orderBys: [{ metric: { metricName: "screenPageViews" }, desc: true }],
      limit: 80,
    },
    {
      dateRanges: [now],
      dimensions: d("sessionDefaultChannelGroup"),
      metrics: m("sessions", "activeUsers"),
      orderBys: [{ metric: { metricName: "sessions" }, desc: true }],
      limit: 12,
    },
    {
      dateRanges: [now],
      dimensions: d("sessionSource"),
      metrics: m("sessions", "activeUsers"),
      orderBys: [{ metric: { metricName: "sessions" }, desc: true }],
      limit: 15,
    },
  ];
}

/** Five GA responses (in `reportRequests` order) and the countries, made
 *  into the report. Pure. */
export function shapeReport(
  a: {
    property: string;
    propertyName: string;
    days: number;
    now: number | null;
    at: string;
  },
  reports: GaResponse[],
  countries: GaResponse | null,
): TrafficReport {
  const [tot, daily, pages, channels, sources] = reports;
  const totRows = tot?.rows ?? [];
  // With two ranges and no dimension, each row carries the range's name.
  const rangeRow = (name: string) =>
    totRows.find((r) => dim(r, 0) === name) ??
    (name === "now" && totRows.length === 1 ? totRows[0] : undefined);
  const byPath = new Map<string, { path: string; title: string; views: number; users: number }>();
  for (const r of pages?.rows ?? []) {
    const path = dim(r, 0) || "/";
    const cur = byPath.get(path);
    if (cur) {
      cur.views += met(r, 0);
      cur.users = Math.max(cur.users, met(r, 1));
    } else
      byPath.set(path, { path, title: cleanTitle(dim(r, 1)), views: met(r, 0), users: met(r, 1) });
  }
  const iso = (d: string) =>
    /^\d{8}$/.test(d) ? `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6)}` : d;
  return {
    ok: true,
    property: a.property,
    propertyName: a.propertyName,
    days: a.days,
    at: a.at,
    now: a.now,
    totals: totalsOf(rangeRow("now")),
    before: totalsOf(rangeRow("before")),
    daily: (daily?.rows ?? []).map((r) => ({
      date: iso(dim(r, 0)),
      users: met(r, 0),
      views: met(r, 1),
    })),
    pages: [...byPath.values()].sort((x, y) => y.views - x.views).slice(0, 25),
    channels: (channels?.rows ?? []).map((r) => ({
      name: dim(r, 0) || "Unassigned",
      sessions: met(r, 0),
      users: met(r, 1),
    })),
    sources: (sources?.rows ?? []).map((r) => ({
      name: dim(r, 0) || "(not set)",
      sessions: met(r, 0),
      users: met(r, 1),
    })),
    countries: (countries?.rows ?? []).map((r) => ({
      name: dim(r, 0) || "(not set)",
      users: met(r, 0),
    })),
  };
}

/** Fill the days GA left out (a day with no visits has no row). Pure. */
export function fillDays(
  daily: TrafficReport["daily"],
  days: number,
  today: string,
): TrafficReport["daily"] {
  const have = new Map(daily.map((d) => [d.date, d]));
  const out: TrafficReport["daily"] = [];
  const end = Date.parse(`${today}T12:00:00Z`);
  for (let i = days - 1; i >= 0; i--) {
    const date = new Date(end - i * 86_400_000).toISOString().slice(0, 10);
    out.push(have.get(date) ?? { date, users: 0, views: 0 });
  }
  return out;
}

const cache = new Map<string, { at: number; report: TrafficReport }>();
const CACHE_MS = 5 * 60_000;

/** The report for the last `days` days, kept five minutes per isolate. */
export async function traffic(
  env: Env,
  days: number,
  f: Fetch = fetch,
  opts: { fresh?: boolean } = {},
): Promise<TrafficReport | { ok: false; reason: string }> {
  const a = await gaAccess(env, f);
  if (!a.ok) return a;
  const property = a.key.property;
  if (!property)
    return { ok: false, reason: "Choose which Analytics property to read on Settings." };
  const cacheKey = `${property}:${days}`;
  const hit = cache.get(cacheKey);
  if (!opts.fresh && hit && Date.now() - hit.at < CACHE_MS) return hit.report;
  const post = (path: string, body: unknown) =>
    f(`https://analyticsdata.googleapis.com/v1beta/${property}:${path}`, {
      method: "POST",
      headers: { authorization: `Bearer ${a.access}`, "content-type": "application/json" },
      body: JSON.stringify(body),
    }).catch((e: Error) => ({ ok: false, status: 0, text: async () => e.message }) as Response);
  const [batch, realtime, geo] = await Promise.all([
    post("batchRunReports", { requests: reportRequests(days) }),
    post("runRealtimeReport", { metrics: [{ name: "activeUsers" }] }),
    post("runReport", {
      dateRanges: [{ startDate: `${days - 1}daysAgo`, endDate: "today" }],
      dimensions: [{ name: "country" }],
      metrics: [{ name: "activeUsers" }],
      orderBys: [{ metric: { metricName: "activeUsers" }, desc: true }],
      limit: 10,
    }),
  ]);
  if (!batch.ok) return { ok: false, reason: googleWhy(batch.status, await batch.text()) };
  const reports = ((await batch.json()) as { reports?: GaResponse[] }).reports ?? [];
  const now = realtime.ok ? met(((await realtime.json()) as GaResponse).rows?.[0] ?? {}, 0) : null;
  const countries = geo.ok ? ((await geo.json()) as GaResponse) : null;
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "America/Toronto" });
  const report = shapeReport(
    {
      property,
      propertyName: a.key.propertyName ?? property,
      days,
      now,
      at: new Date().toISOString(),
    },
    reports,
    countries,
  );
  report.daily = fillDays(report.daily, days, today);
  cache.set(cacheKey, { at: Date.now(), report });
  return report;
}

const VIEWS_MS = 10 * 60_000;
let views: { at: number; property: string; pages: Map<string, number> } | null = null;

/** How often each page was opened since Analytics began counting, by its
 *  path. Null when Google is not connected or does not answer. */
export async function pageViews(
  env: Env,
  f: Fetch = fetch,
  now = Date.now(),
): Promise<Map<string, number> | null> {
  const a = await gaAccess(env, f);
  const property = a.ok ? a.key.property : undefined;
  if (!a.ok || !property) return null;
  if (views?.property === property && now - views.at < VIEWS_MS) return views.pages;
  const res = await f(`https://analyticsdata.googleapis.com/v1beta/${property}:runReport`, {
    method: "POST",
    headers: { authorization: `Bearer ${a.access}`, "content-type": "application/json" },
    body: JSON.stringify({
      dateRanges: [{ startDate: "2026-01-01", endDate: "today" }],
      dimensions: [{ name: "pagePath" }],
      metrics: [{ name: "screenPageViews" }],
      orderBys: [{ metric: { metricName: "screenPageViews" }, desc: true }],
      limit: 10000,
    }),
  });
  if (!res.ok) return null;
  const pages = new Map<string, number>();
  for (const r of ((await res.json()) as GaResponse).rows ?? []) {
    const path = dim(r, 0).replace(/(.)\/+$/, "$1");
    pages.set(path, (pages.get(path) ?? 0) + met(r, 0));
  }
  views = { at: now, property, pages };
  return pages;
}

/** Change against the period before, as a whole percent, or null. Pure. */
export function change(now: number, before: number): number | null {
  if (!before) return null;
  return Math.round(((now - before) / before) * 100);
}
