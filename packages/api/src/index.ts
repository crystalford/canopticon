import { Hono } from "hono";
import { cors } from "hono/cors";
import { type AuthContext, attachAuthState } from "./auth/middleware.ts";
import authRoutes from "./auth/routes.ts";
import postsRoutes from "./cms/routes/api-posts.ts";
import type { Env } from "./env.ts";
// Graph compartment routes.
import cascadeRoutes from "./graph/routes/cascade.ts";
import charactersRoutes from "./graph/routes/characters.ts";
import claimsRoutes from "./graph/routes/claims.ts";
import contradictionsRoutes from "./graph/routes/contradictions.ts";
import embeddingsRoutes from "./graph/routes/embeddings.ts";
import entitiesRoutes from "./graph/routes/entities.ts";
import liveRoutes from "./graph/routes/live.ts";
import monitorsRoutes from "./graph/routes/monitors.ts";
import orchestratorRoutes from "./graph/routes/orchestrator.ts";
import predictionsRoutes from "./graph/routes/predictions.ts";
import sourcesRoutes from "./graph/routes/sources.ts";
import thesesRoutes from "./graph/routes/theses.ts";
import uploadsRoutes from "./graph/routes/uploads.ts";
import { ApiError } from "./lib/errors.ts";
// Shared / cross-compartment routes.
import articlesRoutes from "./routes/articles.ts";
import chatRoutes from "./routes/chat.ts";
import costRoutes from "./routes/cost.ts";
import intellectualRoutes from "./routes/intellectual.ts";
import libraryRoutes from "./routes/library.ts";
import productionsRoutes from "./routes/productions.ts";
import publicRoutes from "./routes/public.ts";
import publishRoutes from "./routes/publish.ts";
import systemRoutes from "./routes/system.ts";
import stitchRoutes from "./studio/routes/api-stitch.ts";
import studioRoutes from "./studio/routes/api-studio.ts";

type App = AuthContext;

const app = new Hono<App>();

// One front door. Cloudflare Access guards canopticon.com, and the operator
// surface (/op, /v1/admin) has no authentication of its own — so any other
// hostname this Worker answers on is an open door. The access check found
// one (2026-11-12): on www.canopticon.com, /op/export answered 200 to a
// stranger and /v1/admin answered to a forged email header. www now goes to
// the apex for every path, method and body kept (308); the operator surface
// answers on no hostname but the apex.
const OPERATOR_HOST = "canopticon.com";
const OPERATOR_PATH = /^\/(op|v1\/admin|admin|auth)(\/|$)/;
app.use("*", async (c, next) => {
  const url = new URL(c.req.url);
  if (url.hostname === `www.${OPERATOR_HOST}`) {
    url.hostname = OPERATOR_HOST;
    return c.redirect(url.toString(), 308);
  }
  // Tests and local scripts call the app on a made-up host; a real request
  // reaches the Worker only through its custom domains.
  const real = url.hostname.includes(".") && url.hostname !== OPERATOR_HOST;
  if (real && OPERATOR_PATH.test(url.pathname))
    return c.text(`The operator surface answers on ${OPERATOR_HOST} only.`, 403);
  await next();
});

// CORS. This used to reflect ANY origin with credentials: true on every
// route, the operator console and the admin endpoints included — which lets
// any site a signed-in operator visits read those responses through the
// browser. Now: the site's own origins and the compartmentalised Workers
// only. A request with no Origin header (curl, same-origin navigation) is
// not a CORS request and is unaffected.
const ALLOWED_ORIGINS = new Set([
  "https://canopticon.com",
  "https://www.canopticon.com",
  "https://studio.canopticon.com",
  "https://video.canopticon.com",
  "https://blindspot.canopticon.com",
]);
app.use(
  "*",
  cors({
    origin: (origin) => (ALLOWED_ORIGINS.has(origin) ? origin : ""),
    allowMethods: ["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
    allowHeaders: ["authorization", "content-type", "idempotency-key"],
    credentials: true,
  }),
);

// CSRF for the operator console. Every /op POST is a plain HTML form or the
// console's own fetch, so a cross-site origin has no business here. The
// operator's pages are gated by Cloudflare Access at the edge; whether that
// cookie is SameSite is a dashboard setting nothing in this repo can see,
// so the Worker checks for itself: a POST whose Origin (or, failing that,
// Referer) is present and not one of ours is refused before any handler
// runs. Requests with neither header (old clients, some form posts) pass —
// the aim is to stop a browser-borne forgery, not to break the console.
app.use("/op/*", async (c, next) => {
  if (c.req.method === "POST") {
    const origin = c.req.header("origin");
    const referer = c.req.header("referer");
    const source = origin ?? (referer ? new URL(referer).origin : null);
    if (source) {
      const self = new URL(c.req.url).origin;
      if (source !== self && !ALLOWED_ORIGINS.has(source)) {
        return c.text("cross-site request refused", 403);
      }
    }
  }
  await next();
});

app.use("*", async (c, next) => {
  c.set("trace_id", crypto.randomUUID());
  await next();
});

app.onError(async (err, c) => {
  const traceId = c.get("trace_id") ?? crypto.randomUUID();
  if (err instanceof ApiError) {
    return c.json(err.toBody(traceId), err.status as 400 | 401 | 403 | 404 | 500);
  }
  // Persist real error stacks to D1 so /v1/admin/runtime surfaces them —
  // no more "trace_id only" with the actual stack hidden in wrangler tail.
  // Best-effort; if logging itself fails we swallow rather than compound.
  try {
    const userRow = c.env.OPERATOR_EMAIL
      ? await c.env.DB.prepare("SELECT id FROM users WHERE email = ? LIMIT 1")
          .bind(c.env.OPERATOR_EMAIL)
          .first<{ id: string }>()
      : null;
    if (userRow?.id) {
      await c.env.DB.prepare(
        `INSERT INTO orchestrator_events (id, user_id, event_type, trace_id, payload, created_at)
         VALUES (?, ?, 'worker_error', ?, ?, ?)`,
      )
        .bind(
          crypto.randomUUID(),
          userRow.id,
          traceId,
          JSON.stringify({
            path: c.req.path,
            method: c.req.method,
            message: err instanceof Error ? err.message : String(err),
            stack: err instanceof Error ? err.stack?.slice(0, 4000) : undefined,
            name: err instanceof Error ? err.name : undefined,
          }),
          new Date().toISOString(),
        )
        .run();
    }
  } catch (logErr) {
    console.error("error-log insert failed", logErr);
  }
  console.error("unhandled error", { trace_id: traceId, err });
  // Same split as app.notFound: JSON for the API surface, a styled HTML
  // page for public routes. Before this, ANY uncaught error anywhere —
  // API or public — fell through to this one handler, so a transient D1
  // hiccup mid-page-load showed a reader raw {"error":...} JSON instead
  // of a page (confirmed live: a D1 CPU-time-limit reset from a concurrent
  // heavy digest job broke an unrelated /search render this way).
  const path = c.req.path;
  if (path.startsWith("/v1/") || path === "/health") {
    return c.json(
      {
        error: {
          code: "internal_error",
          message: "Internal server error",
          trace_id: traceId,
        },
      },
      500,
    );
  }
  const { renderServerError } = await import("./site/pages/notice.ts");
  return htmlResponse(renderServerError(path, traceId), {
    status: 500,
    headers: { "cache-control": "private, no-store" },
  });
});

app.get("/health", (c) => c.json({ ok: true }));

const v1 = new Hono<App>();
v1.route("/system", systemRoutes);
v1.route("/sources", sourcesRoutes);
v1.route("/cost", costRoutes);
v1.route("/cascade", cascadeRoutes);
v1.route("/claims", claimsRoutes);
v1.route("/entities", entitiesRoutes);
v1.route("/theses", thesesRoutes);
v1.route("/predictions", predictionsRoutes);
v1.route("/contradictions", contradictionsRoutes);
v1.route("/articles", articlesRoutes);
v1.route("/publish", publishRoutes);
v1.route("/productions", productionsRoutes);
v1.route("/library", libraryRoutes);
v1.route("/live", liveRoutes);
v1.route("/orchestrator", orchestratorRoutes);
v1.route("/intellectual", intellectualRoutes);
v1.route("/public", publicRoutes);
v1.route("/chat", chatRoutes);
v1.route("/uploads", uploadsRoutes);
v1.route("/embeddings", embeddingsRoutes);
v1.route("/monitors", monitorsRoutes);
v1.route("/posts", postsRoutes);
v1.route("/characters", charactersRoutes);

import adminIngestLibraryRoutes from "./admin/ingest-library.ts";
import adminReportsRoutes from "./admin/reports.ts";
import adminRuntimeRoutes from "./admin/runtime.ts";
import adminSeedRoutes from "./admin/seed-corpus.ts";
v1.route("/admin", adminSeedRoutes);
v1.route("/admin", adminIngestLibraryRoutes);
v1.route("/admin", adminReportsRoutes);
v1.route("/admin", adminRuntimeRoutes);

// Studio compartment — gated by env.STUDIO_ENABLED. When false, the
// routes 404 (we just don't mount them) and the operator UI shows a
// placeholder.
const studioGate = new Hono<App>();
studioGate.use("*", async (c, next) => {
  if (c.env.STUDIO_ENABLED !== "true") {
    return c.json({ error: { code: "studio_disabled", message: "Studio is disabled" } }, 404);
  }
  await next();
});
studioGate.route("/", studioRoutes);
studioGate.route("/", stitchRoutes);
v1.route("/studio", studioGate);

app.route("/v1", v1);

// Operator console — server-rendered HTML at /op/*. Cloudflare Access
// gates this subtree at the edge, so every request here is the
// authenticated operator. Mounted before the public catch-all.
import operatorRoutes from "./operator/routes.ts";
app.route("/op", operatorRoutes);

import { htmlResponse } from "./public/layout.ts";
// Public site — server-rendered HTML at canopticon.com. Mounted last so
// /v1, /op, and /health take precedence on overlapping paths.
import publicSiteRoutes from "./public/routes.ts";
import blackBoxRoutes, { renderNotFound as renderSiteNotFound } from "./site/routes.ts";

// /auth/* — the operator's bootstrap into the one-site permission model
// (spec v2.5 Part 9). Cloudflare Access gates this subtree at the edge so
// only the operator can mint a session cookie.
app.route("/auth", authRoutes);

// Auth-state middleware: every public request gets is_operator + operator_id
// in the Hono context. Anonymous = false/null; renderers read these to reveal
// affordances. Mounted on the public catch-all only (the API + operator
// routes have their own auth posture).
const publicShell = new Hono<App>();
publicShell.use("*", attachAuthState());
// The Black Box site answers first; whatever it has not rebuilt falls
// through (next()) to the renderer that served it before.
publicShell.route("/", blackBoxRoutes);
publicShell.route("/", publicSiteRoutes);
app.route("/", publicShell);

// Unified notFound: JSON for the API surface, styled HTML for public.
app.notFound((c) => {
  const path = c.req.path;
  if (path.startsWith("/v1/") || path === "/health") {
    return c.json(
      { error: { code: "not_found", message: "Not found", trace_id: c.get("trace_id") } },
      404,
    );
  }
  return htmlResponse(renderSiteNotFound(path), { status: 404 });
});

import { drainDigestJobs, runDigestJob } from "./graph/lib/digest-jobs.ts";
import { runWatcher } from "./graph/lib/watcher.ts";
import { all as dbAll } from "./lib/d1.ts";

// Cloudflare Cron Trigger handler. Two crons configured in wrangler.toml:
//   "*/2 * * * *"  — drain the digest_jobs queue (safety net for ingest)
//   "0 12 * * 1"   — weekly monitor watchers
// We branch on controller.cron so the drain tick doesn't refire watchers.
//
// There used to be a third cron ("0 */4 * * *") that ran
// graph/lib/autonomous-expand.ts's sweepThinSubjects every 4h — the
// system picking a thin subject (or a "beat") and researching it
// unattended, no operator involved. Retired: it was the same "the system
// decides and acts on its own" shape as the auto-drafted signed readings
// (see settle-pipeline.ts), except worse — it also auto-PUBLISHED the
// result (graph/lib/deep-research.ts's synthesizeDueBeatReport), landing
// a "signed research report" with a fabricated "medium confidence" badge
// on the public site with zero human ever reading it first. Growth is
// operator-initiated now: "Expand this file" on a subject page, the bulk
// "expand thinnest 3" action, and (once built) an on-demand "inquire"
// action, same shape as "Draft a reading." autonomous-expand.ts and
// deep-research.ts are left in place, unwired — the search/fetch/extract
// and beat-synthesis logic in them is worth reusing for the on-demand
// version, not worth rewriting from scratch.
//
// The drain tick was every-minute until live D1_ERROR "exceeded its CPU
// time limit and was reset" events (see draft-reading.ts / profile-
// generator.ts's candidate queries, and reports of the site itself loading
// slowly) traced to this account's shared D1 CPU budget getting exhausted
// by everything running concurrently — this drain, the settle pipeline,
// and the (now-retired) autonomous sweep all competing for the same pool
// at once. Halved to every 2 minutes as a conservative, reversible knob
// alongside halving CHUNK_CONCURRENCY and the per-tick doc count below —
// not a redesign, just less pressure per unit time. Revisit if ingest
// throughput becomes the bottleneck instead.
/** wrangler.toml's every-minute schedule: Admin's background jobs each
 *  minute, and the posting check on the hour and half hour. */
const POST_CRON = "* * * * *";
/** wrangler.toml's clipper schedules. */
const CLIP_CRONS = new Set(["30 17 * * 1-5", "0 21 * * 1-5", "30 0 * * 2-6", "45 4 * * 2-6"]);

const scheduled: ExportedHandlerScheduledHandler<Env> = async (controller, env, ctx) => {
  const { isOn } = await import("./addons/state.ts");
  // Nothing runs unattended (CLAUDE.md rule 4). The schedule outlived its
  // commented-out config and ran every two minutes until 2026-11-07, so the
  // handler itself now refuses unless it is switched on deliberately.
  // The clipper's schedules (wrangler.toml) go to the clipper and nowhere else.
  // Every half hour: the queued clip whose slot has come, and autopilot.
  // The half-hourly name is still accepted: a changed schedule reaches every
  // edge a while after the deploy, and the 6:30 pm check of 9 December came
  // in under the old name and was ignored.
  if (controller.cron === POST_CRON || controller.cron === "*/30 * * * *") {
    const { runJobs } = await import("./clips/jobs.ts");
    const { beat } = await import("./clips/queue.ts");
    ctx.waitUntil(beat(env, controller.cron).catch(() => undefined));
    ctx.waitUntil(runJobs(env).catch(() => undefined));
    // An answer in Admin's chat that he asked for and whose page was closed.
    const { finishCutOff } = await import("./chat/piece.ts");
    ctx.waitUntil(finishCutOff(env).catch(() => undefined));
    // Between the half-hourly checks only the jobs run: posting keeps each
    // network's rhythm at the half-hourly check (clips/rhythm.ts, 2026-12-18;
    // today's news had been released here within minutes of being cut).
    if (new Date(controller.scheduledTime).getUTCMinutes() % 30 !== 0) return;
    const { autoQueue, claim, clippingPaused, inWatchWindow, postDue, release, watchHours } =
      await import("./clips/queue.ts");
    const { renderWaiting } = await import("./clips/commentary.ts");
    const { cutNextPlanned, runClipWatch, CUTS_PER_CHECK } = await import("./clips/watch.ts");
    ctx.waitUntil(
      (async () => {
        // On sitting-day afternoons, a full check every half hour; otherwise
        // the planned cuts still waiting, three a run. One at a time.
        const cutting =
          env.CLIPS_ENABLED === "1" &&
          (await isOn(env, "clips")) &&
          (await clippingPaused(env)) === null;
        if (cutting && (await claim(env, "watch", 25))) {
          try {
            if (inWatchWindow(new Date(), await watchHours(env))) await runClipWatch(env);
            else {
              await cutNextPlanned(env, CUTS_PER_CHECK);
              await autoQueue(env);
            }
          } finally {
            await release(env, "watch");
          }
        } else await autoQueue(env);
        await postDue(env);
        await renderWaiting(env);
      })().catch(() => undefined),
    );
    return;
  }
  if (CLIP_CRONS.has(controller.cron)) {
    if (env.CLIPS_ENABLED === "1") {
      const { runClipWatch } = await import("./clips/watch.ts");
      const { claim, clippingPaused, release } = await import("./clips/queue.ts");
      ctx.waitUntil(
        (async () => {
          if (!(await isOn(env, "clips")) || (await clippingPaused(env)) !== null) return;
          if (!(await claim(env, "watch", 25))) return;
          try {
            await runClipWatch(env);
          } finally {
            await release(env, "watch");
          }
        })().catch(() => undefined),
      );
    }
    return;
  }
  if (env.CRON_ENABLED !== "1") return;
  const cron = controller.cron;
  if (cron === "0 12 * * 1") {
    const monitors = await dbAll<{ id: string }>(
      env.DB,
      "SELECT id FROM monitors WHERE enabled = 1",
    );
    for (const m of monitors) {
      ctx.waitUntil(runWatcher(env, m.id));
    }
    return;
  }
  // Default branch (every-2-minute tick): drain queued + stalled digest
  // jobs. Each job runs in waitUntil; if it gets killed, a later tick picks
  // it up. 2 docs per tick × 2 chunks-in-flight per doc (CHUNK_CONCURRENCY)
  // = 4 concurrent LLM/D1-touching calls peak from this source, down from
  // 16 — see the D1 CPU budget note above.
  const jobIds = await drainDigestJobs(env, 2);
  for (const id of jobIds) {
    ctx.waitUntil(runDigestJob(env, id));
  }
  // Also nudge the corpus-settle pipeline forward every tick (self-
  // throttled to ~90s inside advanceSettleOneStep — see settle-
  // pipeline.ts). digest-jobs.ts already advances it once whenever a
  // batch of uploads finishes; this is what keeps the six-step cycle
  // moving even when nothing new has been uploaded, so generate_profiles
  // (last in the cycle) reliably gets its own turn instead of only firing
  // right after an upload.
  const { resolveOperatorId } = await import("./public/data.ts");
  const { advanceSettleOneStep } = await import("./graph/lib/settle-pipeline.ts");
  const settleUserId = await resolveOperatorId(env.DB);
  if (settleUserId) ctx.waitUntil(advanceSettleOneStep(env, settleUserId));
  // Two-pass on-demand research (graph/lib/deep-research.ts): pass 1 runs
  // in the operator's own request; pass 2 (the follow-up searches +
  // final re-synthesis) is deliberately NOT chained into that same
  // execution — same reasoning as advanceSettleOneStep above — so it's
  // picked up here instead, one research_runs row per tick.
  if (settleUserId) {
    const { advanceResearchRun, reapStaleResearchRuns } = await import(
      "./graph/lib/deep-research.ts"
    );
    ctx.waitUntil(advanceResearchRun(env, settleUserId).catch(() => {}));
    // Cheap safety net (one UPDATE, no LLM calls) for a pass1_pending/
    // pass2_pending row whose execution died before ever reaching a
    // terminal write — see that function's comment. Safe every tick.
    ctx.waitUntil(reapStaleResearchRuns(env, settleUserId).catch(() => {}));
  }
  // Background enrichment — reembed backfill (graph/lib/embeddings.ts),
  // per-video argument summaries, self-contradictions (memetic #3), and
  // register-shifts (memetic #5+#6, two calls: plain-language + hook) —
  // used to ALL fire on every single tick, stacking on top of the digest
  // drain above and competing for the SAME shared D1 CPU budget. Confirmed
  // live: this account's D1 throws "exceeded its CPU time limit and was
  // reset" under exactly this kind of concurrent load, which is what was
  // making on-demand research extraction (something an operator is
  // actively watching finish) crawl. None of these five are
  // latency-sensitive to a human waiting on them, so only ONE runs per
  // tick now — a round-robin over a 5-tick (10-minute) cycle instead of
  // all five every 2 minutes — freeing up the budget for the digest drain,
  // the settle step, and research-run advancement above, which stay on
  // every tick since those DO gate something someone's actively watching.
  if (settleUserId) {
    const tick = Math.floor(controller.scheduledTime / 120_000);
    const slot = tick % 5;
    if (slot === 0) {
      const { advanceReembedBackfill } = await import("./graph/lib/embeddings.ts");
      ctx.waitUntil(advanceReembedBackfill(env, settleUserId).catch(() => {}));
    } else if (slot === 1) {
      const { advanceArgumentSummaries } = await import("./graph/lib/argument-summary.ts");
      ctx.waitUntil(advanceArgumentSummaries(env, settleUserId).catch(() => {}));
    } else if (slot === 2) {
      const { advanceSelfContradictions } = await import("./graph/lib/self-contradictions.ts");
      ctx.waitUntil(advanceSelfContradictions(env, settleUserId).catch(() => {}));
    } else if (slot === 3) {
      const { advanceRegisterShifts } = await import("./graph/lib/register-shift.ts");
      ctx.waitUntil(advanceRegisterShifts(env, settleUserId).catch(() => {}));
    } else {
      const { advanceHeadlineHooks } = await import("./graph/lib/register-shift.ts");
      ctx.waitUntil(advanceHeadlineHooks(env, settleUserId).catch(() => {}));
    }
  }
};

export default {
  fetch: app.fetch,
  scheduled,
} satisfies ExportedHandler<Env>;
