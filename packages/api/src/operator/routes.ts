// Operator routes. Mounted at /op in the Worker root. Cloudflare Access
// gates this subtree at the edge; /op/login mints the session cookie.
//
// The operator has no separate console: /library (public/render/
// investigations.ts) is the working page, and these are the POST actions its
// buttons submit to, plus the research workspace at /op/research. The
// graph-era screens (outputs, studio, synthesis, signed readings, proposals,
// faces) were unmounted on 2026-09-24 — see docs/the-record.md §9. Their
// old paths 301 to the live surfaces at the bottom of this file.
//
// Split by concern on 2026-09-24 (no handler changed): the modules under
// operator/routes/ each build their own sub-app on the shared type in
// routes/app.ts, and this file mounts them at "/" so every path is what it
// was. `createAndExtract` now lives in routes/upload.ts.

import { addOnOfButton, works } from "../addons/list";
import { addOnsOff, withAddOns } from "../addons/state";
import { resolveOperatorId } from "../public/data";
import { loadStoredKey } from "../write/stored-key";
import addOnRoutes from "./routes/add-ons";
import adminRoutes from "./routes/admin";
import { operatorApp } from "./routes/app";
import chatRoutes from "./routes/chat";
import clipRoutes from "./routes/clips";
import exportRoutes from "./routes/export";
import leadsRoutes from "./routes/leads";
import montageRoutes from "./routes/montages";
import processingRoutes from "./routes/processing";
import productionRoutes from "./routes/productions";
import readRoutes from "./routes/read";
import readingsRoutes from "./routes/readings";
import recordsRoutes from "./routes/records";
import researchRoutes from "./routes/research";
import researchToolRoutes from "./routes/research-tool";
import sessionRoutes from "./routes/session";
import storyRoutes from "./routes/stories";
import uploadRoutes from "./routes/upload";
import videoRoutes from "./routes/videos";
import writeRoutes from "./routes/write";

const app = operatorApp();

// The Anthropic key pasted on /admin/claude: read (cached a minute) before
// any action, so a turn, a read or a test uses it (write/stored-key.ts).
app.use("*", async (c, next) => {
  await loadStoredKey(c.env);
  await next();
});

// A button whose add-on is switched off does nothing and says so
// (src/addons/): a page left open, or a post sent by hand.
app.use("*", async (c, next) => {
  if (c.req.method !== "POST") return next();
  const userId = await resolveOperatorId(c.env.DB).catch(() => null);
  const off = userId
    ? await addOnsOff(c.env, userId).catch(() => new Set<string>())
    : new Set<string>();
  const id = off.size ? addOnOfButton(new URL(c.req.url).pathname) : null;
  if (id && !works(id, off))
    return c.redirect(
      `/admin/add-ons/${id}?error=${encodeURIComponent("Nothing was done, because this is switched off.")}`,
      303,
    );
  return withAddOns(off, next);
});

// ---- one site, permission layers (spec v2.5 Part 9) ---------------------
//
// PR 1 dissolves the /op/* console as a destination. The operator now lives
// on the public URLs; /auth/login mints a session cookie, public renderers
// surface operator affordances inline. These GET redirects bounce the old
// console URLs to their public equivalents so external links keep working.
//
// POST endpoints below (extract, sign, edit, discard, etc.) are the ACTION
// endpoints the public-side affordances post to — those stay mounted. Only
// the GET screens (which rendered the dark-themed parallel console) redirect.
const OP_GET_REDIRECTS: Array<[string, string]> = [
  ["/", "/"],
  ["/out", "/"],
  ["/synthesis", "/"],
  ["/studio", "/"],
  ["/outputs", "/research"],
  // The operator console moved from /library (now the public Library) to
  // /admin; /op/library is where upload and the action endpoints land.
  ["/library", "/admin"],
  ["/admin", "/admin"],
];
for (const [from, to] of OP_GET_REDIRECTS) {
  app.get(from, (c) => {
    const qs = new URL(c.req.url).search;
    return c.redirect(`${to}${qs}`, 302);
  });
}

// The action endpoints, by concern. Mounted in the order the handlers used to
// appear in this file; no two modules register the same method + path.
app.route("/", sessionRoutes);
app.route("/", uploadRoutes);
app.route("/", researchRoutes);
app.route("/", researchToolRoutes);
app.route("/", processingRoutes);
app.route("/", leadsRoutes);
app.route("/", exportRoutes);
app.route("/", adminRoutes);
app.route("/", chatRoutes);
app.route("/", storyRoutes);
app.route("/", addOnRoutes);
app.route("/", recordsRoutes);
app.route("/", clipRoutes);
app.route("/", videoRoutes);
app.route("/", montageRoutes);
app.route("/", productionRoutes);
app.route("/", writeRoutes);
app.route("/", readRoutes);
app.route("/", readingsRoutes);

// ---- 301 redirects from old screen paths -------------------------------
// Bookmarks and chat-history references keep working. Each pre-P0 screen
// maps to the new surface that absorbed its functionality.

const redirects: Record<string, string> = {
  "/console": "/admin",
  "/ingest": "/admin",
  "/workbench": "/admin",
  "/leads": "/admin",
  "/patterns": "/research",
  "/editorial": "/admin",
  "/build": "/admin",
  "/publish": "/admin",
  "/briefs": "/research",
  // Unmounted 2026-09-24 (docs/the-record.md §9).
  "/out": "/",
  "/synthesis": "/admin",
  "/studio": "/",
  "/outputs": "/research",
  "/records": "/research",
  "/proposals": "/research",
  "/faces": "/",
  "/answers": "/admin",
};

for (const [from, to] of Object.entries(redirects)) {
  app.get(from, (c) => c.redirect(to, 301));
  app.get(`${from}/:rest{.*}`, (c) => c.redirect(to, 301));
}

export default app;
