// What each add-on has right now, in one line (2026-12-25): counts and days
// read from what is already kept. A read that fails leaves the line empty.

import { EVENTS, daysUntil, stateOf } from "../clips/events";
import { hansardSize } from "../clips/hansard";
import { autopilotOn, xHandle } from "../clips/queue";
import { NETWORKS, connectedNetworks } from "../clips/social";
import type { Env } from "../env";
import { inTime } from "../find/all";
import { one } from "../lib/d1";
import { loaded } from "../records/store";
import { waitingCount } from "../site/admin-data";
import { allArticles } from "../site/content/store";
import { longDate } from "../site/theme";
import { claudeRoute } from "../write/agent";
import { getSecret } from "../write/stored-key";
import type { AddOnId } from "./list";

export interface Now {
  line: string;
  /** Something is missing before it can work, and where to add it. */
  setup?: { why: string; label: string; href: string };
}

const n = (x: number) => x.toLocaleString("en-CA");
const many = (x: number, a: string, b = `${a}s`) => `${n(x)} ${x === 1 ? a : b}`;
const listed = (l: string[]) =>
  l.length > 1 ? `${l.slice(0, -1).join(", ")} and ${l[l.length - 1]}` : (l[0] ?? "");

export async function addOnsNow(
  env: Env,
  userId: string | null,
  now = new Date(),
  only?: AddOnId,
): Promise<Partial<Record<AddOnId, Now>>> {
  const count = async (sql: string, args: unknown[] = []): Promise<number> =>
    (await one<{ n: number }>(env.DB, sql, args))?.n ?? 0;
  const claude = claudeRoute(env)
    ? {}
    : {
        setup: {
          why: "Claude is not connected.",
          label: "Connect Claude",
          href: "/admin/settings",
        },
      };
  const week = new Date(now.getTime() - 7 * 86400_000).toISOString().slice(0, 10);
  const parts: Partial<Record<AddOnId, () => Promise<Now>>> = {
    async payments() {
      const at = await loaded(env);
      return {
        line: at
          ? `${n(at.rows)} on file${at.loaded ? `, loaded ${longDate(at.loaded.slice(0, 10))}` : ""}`
          : "The file is not loaded at the moment",
      };
    },
    async hansard() {
      const s = await hansardSize(env);
      const last = s
        .map((x) => x.last)
        .sort()
        .at(-1);
      return {
        line: `${n(s.reduce((t, x) => t + (x.items ?? 0), 0))} questions and answers${last ? `, the last on ${longDate(last)}` : ""}`,
      };
    },
    async recordings() {
      const r = await one<{ n: number; day: string | null }>(
        env.DB,
        "SELECT COUNT(*) AS n, MAX(day) AS day FROM clip_sources WHERE status = 'read'",
      );
      return {
        line: `${many(r?.n ?? 0, "recording")} read${r?.day ? `, the last from ${longDate(r.day)}` : ""}`,
      };
    },
    async research() {
      const k = await count(
        "SELECT COUNT(*) AS n FROM drafts WHERE user_id = ? AND kind = 'research'",
        [userId],
      );
      return { line: k ? `${many(k, "report")} started` : "No reports started yet", ...claude };
    },
    async files() {
      const k = userId ? await waitingCount(env, userId) : 0;
      return { line: k ? `${many(k, "file")} waiting for you` : "Nothing waiting for you" };
    },
    async events() {
      const soon = EVENTS.filter((e) => ["soon", "on"].includes(stateOf(e, now))).sort(
        (a, b) => daysUntil(a, now) - daysUntil(b, now),
      );
      return { line: soon[0] ? `Next: ${soon[0].name}` : "Nothing in the next few weeks" };
    },
    async pieces() {
      const k = await count(
        "SELECT COUNT(*) AS n FROM drafts WHERE user_id = ? AND kind = 'article' AND status <> 'published'",
        [userId],
      );
      return {
        line: `${n(allArticles().length)} on the site${k ? `, ${n(k)} started` : ""}`,
        ...claude,
      };
    },
    async clips() {
      const r = await one<{ week: number; live: number }>(
        env.DB,
        "SELECT SUM(day >= ?) AS week, SUM(public = 1) AS live FROM clip_moments WHERE clip_key IS NOT NULL",
        [week],
      );
      return { line: `${n(r?.week ?? 0)} cut this week, ${n(r?.live ?? 0)} on the site` };
    },
    async commentary() {
      const k = await count(
        "SELECT COUNT(*) AS n FROM clip_commentaries WHERE COALESCE(kind, 'commentary') = 'commentary'",
      );
      return { line: k ? `${n(k)} started` : "None started yet" };
    },
    async videos() {
      const k = await count("SELECT COUNT(*) AS n FROM video_productions");
      return { line: k ? `${many(k, "video")} being made` : "None being made" };
    },
    async cards() {
      const k = await count("SELECT COUNT(*) AS n FROM record_cards");
      return { line: k ? `${many(k, "card")} made` : "None made yet" };
    },
    async practice() {
      const k = await count(
        "SELECT COUNT(*) AS n FROM clip_commentaries WHERE kind = 'practice' AND status <> 'draft' AND COALESCE(rec_key, '') NOT LIKE '%/stand-in.mp4'",
      );
      return { line: k ? `${many(k, "take")} recorded` : "No takes yet" };
    },
    async site() {
      return { line: "Always on" };
    },
    async social() {
      const hint = async (k: string) => !!(await getSecret(env, k)).hint;
      const [x, buffer, yt, direct, auto] = await Promise.all([
        xHandle(env),
        hint("buffer_token"),
        hint("youtube_oauth"),
        connectedNetworks(env),
        autopilotOn(env),
      ]);
      const has = [
        x ? "X" : "",
        yt ? "YouTube" : "",
        buffer ? "Buffer" : "",
        ...NETWORKS.filter((k) => direct[k.id]).map((k) => k.name),
      ].filter(Boolean);
      return has.length
        ? {
            line: `${listed(has)} connected. ${auto ? "Posting by itself is on" : "Nothing posts by itself"}`,
          }
        : {
            line: "",
            setup: {
              why: "No accounts connected yet.",
              label: "Connect one",
              href: "/admin/settings",
            },
          };
    },
    async email() {
      const k = await count(
        "SELECT COUNT(DISTINCT email) AS n FROM pub_subscriptions WHERE confirmed = 1 AND unsubscribed_at IS NULL",
      );
      const last = await one<{ at: string }>(
        env.DB,
        "SELECT MAX(sent_at) AS at FROM digest_sends",
      ).catch(() => null);
      return {
        line: `${many(k, "reader")}${last?.at ? `, last sent ${longDate(last.at.slice(0, 10))}` : ", not sent yet"}`,
        ...(env.RESEND_API_KEY && env.MAILING_ADDRESS
          ? {}
          : {
              setup: {
                why: "It cannot send yet.",
                label: "See what is missing",
                href: "/admin/settings",
              },
            }),
      };
    },
  };
  const done = await Promise.all(
    Object.entries(parts)
      .filter(([id]) => !only || id === only)
      .map(async ([id, read]) => [id, await inTime(read(), 6000)] as const),
  );
  return Object.fromEntries(done.filter(([, v]) => v));
}
