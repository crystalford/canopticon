// The Black Box public site — mounted in front of the old public routes.
//
// docs/blackbox/ROUTES.md is the map. A route here answers when it can and
// calls next() when it cannot, so anything not yet rebuilt still reaches the
// renderer that served it before (src/public/routes.ts) instead of a 404.

import { Hono } from "hono";
import { getCookie } from "hono/cookie";
import { on } from "../addons/state";
import { OWN_UPLOADS_SQL } from "../admin/runtime";
import type { AuthContext } from "../auth/middleware";
import { commentariesOf, commentaryById } from "../clips/commentary";
import { adminClips, clipById, clipHeadline, publicClips } from "../clips/data";
import { jobsNow } from "../clips/jobs";
import { librarySize, searchFootage } from "../clips/library";
import { autopilotOn, lineUp, nextUp, xHandle } from "../clips/queue";
import { refreshClips, shelfRows } from "../clips/shelf";
import { INDEX_FROM, subjectBySlug, subjectHref, subjects } from "../clips/subjects";
import { apifyToken, ottawaDay, xKeys } from "../clips/watch";
import { whoAmI } from "../clips/x";
import { all, one } from "../lib/d1";
import { resolveOperatorId } from "../public/data";
import { claudeRoute } from "../write/agent";
import { draftArticle, draftMarkdown } from "../write/article";
import { checkQuotes, draftQuotes } from "../write/check";
import { d1Drafts } from "../write/drafts";
import { articleTopics } from "../write/publish";
import { START_READ, d1Reads } from "../write/read";
import { reportFile } from "../write/research";
import { sourceTexts, sourceTitles } from "../write/sources";
import { loadStoredKey } from "../write/stored-key";
import { getSecret } from "../write/stored-key";
import { adminModel, waitingCount } from "./admin-data";
import { catalog } from "./catalog";
import {
  allFiles,
  allMethods,
  allPapers,
  allProbes,
  allProposals,
  allTheories,
  answeredElsewhere,
  anyResearchDoc,
  article,
  conceptsNamedIn,
  fieldOf,
  glossary,
  glossaryTerm,
  isWriting,
  lastChanged,
  libraryItems,
  measuredElsewhere,
  method,
  newsArticles,
  oldTopicHome,
  oldTopics,
  paper,
  paperVersions,
  privatePage,
  probe,
  problem,
  proposal,
  researchDoc,
  sharedSources,
  shownRead,
  spokenCards,
  staticPage,
  storyDef,
  storyFile,
  subjectLinks,
  term,
  theory,
} from "./content/store";
import { canonicalOf } from "./crawl";
import { allTags, docViewFromStore, hubTopics, listedArticles, topicBySlug } from "./data";
import { pieceTables, tableCsv } from "./datasets";
import { cleanKinds } from "./digest";
import { digestModel } from "./digest-data";
import { shown as asShown, editOf } from "./edits";
import { type EmbedWhat, embedFigure, renderEmbed } from "./embed";
import {
  SITE as FEED_SITE,
  feedHeaders,
  feedItems,
  jsonFeed,
  llmsFullTxt,
  llmsTxt,
  rssFeed,
  theoryMarkdown,
  topicsFromParam,
} from "./feeds";
import { HEROES, type Hero, heroAsked, heroFile } from "./heroes";
import { ADSENSE_CLIENT, esc, html, setWaiting } from "./layout";
import { type InlineLink, glossaryLinks } from "./links";
import { type ReadPath, mcpAnswer } from "./mcp";
import { passageHref } from "./md";
import { renderAbout } from "./pages/about";
import { renderAdmin } from "./pages/admin";
import { renderOverview } from "./pages/admin-overview";
import {
  articleFiguresHtml,
  citationMeta,
  paperTop,
  renderArticle,
  renderPaper,
  updatesMarkdown,
  zoomMarkdown,
} from "./pages/article";
import { buildBlock, buildMarkdown } from "./pages/build";
import { CAPACITY_DEMO_SLUG, renderCapacityDemo } from "./pages/capacity-demo";
import { renderChanges } from "./pages/changes";
import { renderChecked } from "./pages/checked";
import { renderClaude } from "./pages/claude";
import { renderClip, renderClips } from "./pages/clips";
import { renderClipAdmin, renderClipsPosting } from "./pages/clips-admin";
import { renderFootageLibrary } from "./pages/clips-library";
import { renderCorrections } from "./pages/corrections";
import { renderDigestPreview } from "./pages/digest-preview";
import { type DocView, renderDocument } from "./pages/document";
import { evidence } from "./pages/evidence";
import { evidenceMarkdown, sequenceMarkdown, withFigures } from "./pages/figure";
import { fileMarkdown, filesMarkdown, renderFile, renderFiles } from "./pages/files";
import { consentWording, followTopics, renderFollow } from "./pages/follow";
import { renderFront } from "./pages/front";
import { glance, glanceMarkdown } from "./pages/glance";
import { renderGlossaryTerm } from "./pages/glossary";
import { renderIdea } from "./pages/idea";
import { renderIdeas } from "./pages/ideas";
import { LEVY_DEMO_SLUG, renderLevyDemo } from "./pages/levy-demo";
import { lexiconMarkdown, renderLexicon } from "./pages/lexicon";
import { ESSAYS, type LibraryQuery, OPEN, RESEARCH, renderLibrary } from "./pages/library";
import {
  methodMarkdown,
  methodSkill,
  methodsMarkdown,
  renderMethod,
  renderMethods,
} from "./pages/methods";
import { renderNews } from "./pages/news";
import { renderNotFound, renderNotice } from "./pages/notice";
import { renderPapers } from "./pages/papers";
import { renderPrivacy } from "./pages/privacy";
import { probeMarkdown, probesMarkdown, renderProbe, renderProbes } from "./pages/probes";
import { narrowed } from "./pages/project-parts";
import { projectMarkdown, projectsMarkdown, renderProject, renderProjects } from "./pages/projects";
import {
  proposalMarkdown,
  proposalsMarkdown,
  renderProposal,
  renderProposals,
} from "./pages/proposals";
import { renderReadBoard } from "./pages/read";
import { renderSearch } from "./pages/search";
import { renderSequence, sequenceJson, sequenceTwin } from "./pages/sequence";
import { renderSettings } from "./pages/settings";
import { SHARE_DEMO_SLUG, renderShareDemo } from "./pages/share-demo";
import { withSpoken } from "./pages/spoken";
import { renderStatic } from "./pages/static";
import { renderStories, renderStory, storiesMarkdown, storyMarkdown } from "./pages/stories";
import { storyDoors, subjectsFree } from "./pages/story-admin";
import { renderSubject, renderSubjects } from "./pages/subjects";
import { ACCOUNT_SLUG, renderTaxAccount } from "./pages/tax-account";
import { TAX_DEMO_SLUG, renderTaxDemo } from "./pages/tax-demo";
import { renderTheories, theoriesMarkdown } from "./pages/theories";
import { renderTheory } from "./pages/theory";
import { renderTags, renderTopic } from "./pages/topic";
import { PREVIEW_FLAG, renderEmptyPreview } from "./pages/write";
import { photoFigure, photoFile, photoFor } from "./photos";
import { allProjects, projectOf } from "./projects";
import { SITE_JS } from "./script";
import { shareModel } from "./share-data";
import { allStories, storyView } from "./stories";
import { SITE_CSS } from "./styles";
import { shortDate, topicSlug } from "./theme";
import { refreshUploads } from "./uploads";

const app = new Hono<AuthContext>();

// Published Admin uploads join the public lists (site/uploads.ts). Cached per
// isolate for a minute; the static assets do not need them.
/** Addresses that show none of those lists: files, what the home downloader and
 *  the recording page ask for, and the proposals' demos, which are arithmetic.
 *  One demo was 83,000 of a day's 108,000 requests (2027-01-01), a scraper trying
 *  its every setting, and each read the whole Library first. */
export const NEEDS_NO_LISTS =
  /^\/(site\.(css|js)|favicon|fetcher\/|clips\/(home|rec|mt|in)\/|proposals\/[^/]+\/demo$|[a-z-]+\.js$|admin\/say\/[a-f0-9]{16}\/state$|(admin\/videos\/|clips\/)[^?]*\.(jpg|png|webp|mp4|mp3|vtt)$)/;
app.use("*", async (c, next) => {
  if (!NEEDS_NO_LISTS.test(c.req.path)) {
    const own = signedIn(c);
    // A reader never waits for a newer list; the author always has the newest.
    const later = own ? undefined : laterOf(c);
    await Promise.all([
      // ?fresh=1 (the link after a publish) reads D1 now rather than within
      // the minute, so the author never lands on a 404 for a new page.
      refreshUploads(c.env, own && c.req.query("fresh") === "1", later).catch(() => {}),
      // Clips show on the pieces they bear on and on News (clips/shelf.ts).
      refreshClips(c.env, later).catch(() => {}),
    ]);
    // The Admin pill carries its count on every page, as the prototype does.
    if (signedIn(c)) {
      const userId = await resolveOperatorId(c.env.DB).catch(() => null);
      setWaiting(userId ? await waitingCount(c.env, userId) : 0);
      // Whether Claude is connected depends on a key pasted on /admin/claude.
      await loadStoredKey(c.env);
    }
  }
  await next();
});
type Env = AuthContext["Bindings"];

/** The request's own context, where there is one (a test may have none). */
const laterOf = (c: { executionCtx: { waitUntil(p: Promise<unknown>): void } }) => {
  try {
    const x = c.executionCtx;
    return { waitUntil: (p: Promise<unknown>) => x.waitUntil(p) };
  } catch {
    return undefined;
  }
};
const signedIn = (c: { get: (k: "is_operator") => unknown }) => c.get("is_operator") === true;

// What the response says to browsers and crawlers (site/crawl.ts). A plain
// text or CSV copy of a page names that page as the canonical address, so a
// search engine files the copy under the page. A reader's page may be kept
// by the browser for the back button; a signed-in operator's is never kept.
app.use("*", async (c, next) => {
  await next();
  const res = c.res;
  if (!res || res.status !== 200) return;
  const type = res.headers.get("content-type") ?? "";
  const of = /text\/(markdown|csv)/.test(type) ? canonicalOf(c.req.path) : null;
  const store = signedIn(c) && type.includes("text/html");
  if (!of && !store) return;
  const headers = new Headers(res.headers);
  if (of) headers.set("link", `<https://canopticon.com${of}>; rel="canonical"`);
  if (store) headers.set("cache-control", "private, no-store");
  c.res = new Response(res.body, { status: res.status, headers });
});

app.get(
  "/site.css",
  () =>
    new Response(SITE_CSS, {
      headers: {
        "content-type": "text/css; charset=utf-8",
        "cache-control": "public, max-age=31536000, immutable",
      },
    }),
);

app.get("/practice.js", async () => {
  const { PRACTICE_JS } = await import("./pages/practice");
  return new Response(PRACTICE_JS, {
    headers: { "content-type": "text/javascript; charset=utf-8", "cache-control": "no-cache" },
  });
});
// Make a video (2026-12-26, pages/video-make.ts).
app.get("/video-make.js", async () => {
  const { VIDEO_MAKE_JS } = await import("./pages/video-make-js");
  return new Response(VIDEO_MAKE_JS, {
    headers: { "content-type": "text/javascript; charset=utf-8", "cache-control": "no-cache" },
  });
});
// Read it out (2026-12-31, pages/say.ts).
app.get("/say.js", async () => {
  const { SAY_JS } = await import("./pages/say-js");
  return new Response(SAY_JS, {
    headers: { "content-type": "text/javascript; charset=utf-8", "cache-control": "no-cache" },
  });
});
/** A video to read, with how far its clips and its sound have got. */
async function sayNow(env: Env, id: string) {
  const S = await import("../clips/stack");
  const r = await S.stackById(env, id);
  if (!r) return null;
  const { layerOf, linesAt } = await import("../clips/spoken");
  const { drawnFiles, soundKey } = await import("../clips/montage-make");
  const { jobFor, jobsNow } = await import("../clips/jobs");
  const plan = S.planOf(r);
  const [drawn, o, out, jobs] = await Promise.all([
    drawnFiles(env, r, (await layerOf(env, r, true))(plan)),
    env.FILES.head(soundKey(id)).catch(() => null),
    r.out_id ? env.FILES.head(`clips/${r.out_id}.mp4`).catch(() => null) : null,
    jobsNow(env),
  ]);
  const at = o?.uploaded ? new Date(o.uploaded).getTime() : 0;
  return {
    r,
    when: linesAt((await layerOf(env, r))(plan), plan.parts),
    plan,
    job: jobFor(jobs, id) ?? null,
    film: drawn.film,
    ...(out?.uploaded ? { madeAt: new Date(out.uploaded).getTime() } : {}),
    sound: o ? { url: `/clips/mt/${r.token}/sound.mp3?v=${at}`, at } : null,
  };
}
app.get("/admin/say/:id{[a-f0-9]{16}}", async (c) => {
  if (!signedIn(c)) return html(signIn(c.req.path), { status: 401 });
  const a = await sayNow(c.env, c.req.param("id"));
  if (!a) return c.redirect("/admin/studio?error=No%20such%20video.", 302);
  if (!a.plan.spoken) return c.redirect(`/admin/videos/${a.r.id}`, 302);
  const { youParts, turnParts, clipsIn } = await import("../clips/stack");
  const { checksOn, heardIn } = await import("../clips/writer");
  const said = `${heardIn((await clipsIn(c.env, a.plan)).values())} ${turnParts(a.plan)
    .map((p) => p.shot.caps.map((x) => x.text).join(" "))
    .join(" ")}`;
  const { renderSay } = await import("./pages/say");
  return html(
    renderSay({ ...a, checks: new Map(youParts(a.plan).map((p) => [p.id, checksOn(p, said)])) }),
  );
});
app.get("/admin/say/:id{[a-f0-9]{16}}/state", async (c) => {
  if (!signedIn(c)) return c.notFound();
  const a = await sayNow(c.env, c.req.param("id"));
  if (!a) return c.notFound();
  const { stateOf } = await import("./pages/say");
  return c.json(stateOf(a), 200, { "cache-control": "no-store" });
});
// The Studio (2026-12-27): Making and Make a video in one page.
app.get("/admin/studio", async (c) => {
  if (!signedIn(c)) return html(signIn("/admin/studio"), { status: 401 });
  const { finishedVideos, making, makingMore } = await import("../story/making");
  const { storiesToMake } = await import("../clips/stack");
  const { deskAddress } = await import("../clips/stack-mcp");
  const { renderStudio } = await import("./pages/studio-home");
  const userId = await resolveOperatorId(c.env.DB).catch(() => null);
  const { sayToday } = await import("../clips/spoken");
  const [today, list, finished, stories, desk, more] = await Promise.all([
    sayToday(c.env),
    making(c.env, userId),
    finishedVideos(c.env),
    storiesToMake(c.env),
    deskAddress(c.env),
    makingMore(c.env),
  ]);
  return html(
    renderStudio({
      today,
      // Those waiting to be read are at the top already.
      list: list.filter((m) => !today.waiting.some((w) => m.href.endsWith(w.r.id))),
      finished,
      stories,
      desk,
      ...more,
      begin: c.req.query("begin"),
      flash: { error: c.req.query("error"), done: c.req.query("done") },
    }),
  );
});
for (const was of ["/admin/videos", "/admin/making"])
  app.get(was, (c) => c.redirect(`/admin/studio${new URL(c.req.url).search}`, 302));
// The Montage maker's page until 2026-12-28: its montages are videos now.
app.get("/admin/montages/:id{[a-f0-9]{16}}", async (c) => {
  if (!signedIn(c)) return html(signIn(c.req.path), { status: 401 });
  const { openMontage } = await import("../clips/turns");
  const id = c.req.param("id");
  return c.redirect(
    (await openMontage(c.env, id))
      ? `/admin/videos/${id}`
      : "/admin/studio?error=No%20such%20video.",
    302,
  );
});
app.get("/admin/videos/:id{[a-f0-9]{16}}/turn/:file{s[a-z0-9]+\\.jpg}", async (c) => {
  if (!signedIn(c)) return c.notFound();
  const { picKey } = await import("../clips/montage-make");
  return fromR2(
    c.env.FILES,
    picKey(c.req.param("id"), c.req.param("file").replace(/\.jpg$/, "")),
    undefined,
    "image/jpeg",
  );
});
/** What the pages of one video need to know of its short turns. */
async function turnsOf(
  env: Env,
  r: import("../clips/commentary").CommentaryRow,
): Promise<import("./pages/video-turns").Turns> {
  const T = await import("../clips/turns");
  const M = await import("../clips/montage-make");
  const plan = (await import("../clips/stack")).planOf(r);
  const laid = T.laidOut(plan);
  const notes = new Map<string, string[]>();
  for (const x of T.turnChecks(plan)) notes.set(x.shot, [...(notes.get(x.shot) ?? []), x.line]);
  return {
    ...(await M.drawnFiles(env, r, laid)),
    known: await M.recordings(
      env,
      laid.plan.shots.flatMap((s) => [s.src, ...(s.over ?? []).map((o) => o.src)]),
    ),
    notes,
  };
}
app.get("/admin/videos/:id{[a-f0-9]{16}}", async (c) => {
  if (!signedIn(c)) return html(signIn(c.req.path), { status: 401 });
  const S = await import("../clips/stack");
  const A = await import("../clips/answer");
  await A.settle(c.env, c.req.param("id")).catch(() => null);
  const r = await S.stackById(c.env, c.req.param("id"));
  if (!r) return c.redirect("/admin/studio?error=No%20such%20video.", 302);
  const V = await import("./pages/video-make");
  const plan = S.planOf(r);
  const q = (c.req.query("q") ?? "").trim().slice(0, 80);
  const mine = S.youParts(plan);
  const { jobFor, jobsNow } = await import("../clips/jobs");
  const { heardClips } = await import("../clips/writer");
  const { searchFootage } = await import("../clips/library");
  const clips = await S.clipsIn(c.env, plan);
  return html(
    V.renderVideo({
      r,
      clips,
      spoken: await heardClips(c.env, clips.values()),
      after: c.req.query("after"),
      more: plan.mt && !q ? [] : await S.clipsToAdd(c.env, plan, q),
      q,
      hits: q ? await searchFootage(c.env, q, 24).catch(() => []) : [],
      turns: await turnsOf(c.env, r),
      short: await (await import("../clips/short-version")).shortOf(c.env, r.id),
      facts: new Map(
        await Promise.all(
          mine
            .filter((p) => !p.rests?.length)
            .map(
              async (p) =>
                [
                  p.id,
                  // Of the clip just before it, not one from before a turn.
                  await S.factsFor(
                    c.env,
                    V.lastBefore(plan, p.id)?.kind === "clip" ? V.clipBefore(plan, p.id) : null,
                  ),
                ] as [string, import("./pages/video-make").Fact[]],
            ),
        ),
      ),
      heard: await S.heardAll(c.env, r),
      job: jobFor(await jobsNow(c.env), r.id) ?? null,
      ...(plan.on
        ? {
            theirs: await A.theirs(c.env, plan),
            seen: plan.on.state === "waiting" ? await A.downloader(c.env) : null,
            claude: !!(await (await import("../clips/stack-mcp")).deskAddress(c.env)),
          }
        : {}),
      flash: { error: c.req.query("error"), done: c.req.query("done") },
    }),
  );
});
// What people see while he says one line (pages/video-show.ts).
app.get("/admin/videos/:id{[a-f0-9]{16}}/show", async (c) => {
  if (!signedIn(c)) return html(signIn(c.req.path), { status: 401 });
  const S = await import("../clips/stack");
  const r = await S.stackById(c.env, c.req.param("id"));
  const plan = r ? S.planOf(r) : null;
  const part = plan?.parts.find((p) => p.id === c.req.query("part"));
  if (!r || !plan || part?.kind !== "you")
    return c.redirect(r ? `/admin/videos/${r.id}` : "/admin/studio", 302);
  const { pickable } = await import("../clips/shows");
  const { renderShow } = await import("./pages/video-show");
  const { jobsNow } = await import("../clips/jobs");
  return html(
    renderShow({
      r,
      plan,
      part,
      pick: pickable(plan, part),
      drawing: (await jobsNow(c.env)).some(
        (j) =>
          j.kind === "picture" &&
          j.target === r.id &&
          (j.status === "queued" || j.status === "running") &&
          (j.args ?? "").includes(part.id),
      ),
      flash: { error: c.req.query("error"), done: c.req.query("done") },
    }),
  );
});
// Something begun on an older screen, opened in the editor (clips/older.ts).
app.get("/admin/studio/open/:of{[a-z0-9:-]+}", async (c) => {
  if (!signedIn(c)) return html(signIn(c.req.path), { status: 401 });
  const { openOlder } = await import("../clips/older");
  const r = await openOlder(c.env, c.req.param("of"));
  return c.redirect(
    r.ok ? `/admin/videos/${r.id}` : `/admin/studio?error=${encodeURIComponent(r.line)}`,
    302,
  );
});
app.get("/admin/videos/:id{[a-f0-9]{16}}/watch", async (c) => {
  if (!signedIn(c)) return html(signIn(c.req.path), { status: 401 });
  const S = await import("../clips/stack");
  const r = await S.stackById(c.env, c.req.param("id"));
  const plan = r ? S.planOf(r) : null;
  if (!r || !plan?.parts.some((p) => p.kind !== "you")) return c.redirect("/admin/studio", 302);
  const { renderWatch } = await import("./pages/video-make");
  return html(
    renderWatch({ r, clips: await S.clipsIn(c.env, plan), turns: await turnsOf(c.env, r) }),
  );
});
app.get("/admin/videos/:id{[a-f0-9]{16}}/record", async (c) => {
  if (!signedIn(c)) return html(signIn(c.req.path), { status: 401 });
  const S = await import("../clips/stack");
  const r = await S.stackById(c.env, c.req.param("id"));
  if (!r) return c.redirect("/admin/studio?error=No%20such%20video.", 302);
  const plan = S.planOf(r);
  if (!S.youParts(plan).length) return c.redirect(`/admin/videos/${r.id}`, 302);
  const { renderRecord } = await import("./pages/video-make");
  return html(
    renderRecord({
      r,
      clips: await S.clipsIn(c.env, plan),
      turns: await turnsOf(c.env, r),
      part: c.req.query("part"),
    }),
  );
});
app.get(
  "/site.js",
  () =>
    new Response(SITE_JS, {
      headers: {
        "content-type": "text/javascript; charset=utf-8",
        "cache-control": "public, max-age=31536000, immutable",
      },
    }),
);

// The share card: /card/<page path>.png (site/og/card.ts). Only public pages
// have a row to draw from — a held document or a private page resolves to
// nothing and gets the record's own card, never its title. Drawn once per
// distinct card and kept in R2 under a hash of its SVG; the renderer (a
// WebAssembly module) loads only on a miss.
app.get("/card/*", async (c) => {
  const path = c.req.path.replace(/^\/card/, "").replace(/\.png$/, "");
  if (!/^\/[A-Za-z0-9/_-]*$/.test(path)) return c.notFound();
  const { cardFromItem, cardSvg, photoCardSvg, siteCard, topicCard } = await import("./og/card");
  const items = libraryItems();
  let data = siteCard();
  const topicMatch = /^\/topics\/([a-z0-9-]+)$/.exec(path);
  const topic = topicMatch ? topicBySlug(topicMatch[1] as string) : null;
  if (topic) data = topicCard(topic, items.filter((i) => i.topic === topic).length);
  else {
    const row = items.find((i) => i.route === path);
    if (row) data = cardFromItem(row);
  }
  // A piece with a photograph shares it; so does the front page, and any
  // page with no card of its own (/card/index.png).
  // A story shares the photograph that stands for it (2026-12-24).
  const st = storyDef(/^\/stories\/([a-z0-9-]+)$/.exec(path)?.[1] ?? "");
  const stPhoto = st ? photoFor(`/articles/${st.photo}`) : null;
  if (st && stPhoto)
    return keptPng(c, photoCardSvg({ title: st.title, line: st.dek }), path, {
      photo: stPhoto.name,
      without: cardSvg(siteCard()),
    });
  const photo = photoFor(path);
  const entry = photo ? catalog().find((i) => i.route === path)?.entry : undefined;
  if (photo && entry)
    return keptPng(
      c,
      photoCardSvg({
        title: asShown(entry).title,
        line: editOf(path, "line") ?? photo.line ?? entry.sentence,
      }),
      path,
      {
        photo: photo.name,
        without: cardSvg(data),
      },
    );
  if (path === "/index") {
    const first = HEROES[0] as Hero;
    return keptPng(c, photoCardSvg({ title: first.line, reply: first.then }), path, {
      photo: first.photo,
      without: cardSvg(data),
    });
  }
  // A theory with an emblem shares its drawing (og/figure.ts).
  const th = /^\/theories\/([a-z0-9-]+)$/.exec(path);
  const drawn = th ? theory(th[1] as string) : undefined;
  const { emblem } = await import("./pages/emblems");
  if (drawn && emblem(drawn.slug)) {
    const { figureWide } = await import("./og/figure");
    return keptPng(c, figureWide(drawn), path);
  }
  return keptPng(c, cardSvg(data), path);
});

/** A drawn picture as a PNG, kept in R2 under a hash of its SVG: drawn once
 *  per distinct picture; the renderer loads only on a miss. */
async function keptPng(
  c: { env: Env; executionCtx: ExecutionContext; notFound: () => Response | Promise<Response> },
  svg: string,
  what: string,
  /** The photograph a card is drawn over, and the card to draw instead while
   *  its file is not in storage yet. */
  over?: { photo: string; without: string },
): Promise<Response> {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(over ? `${over.photo} ${svg}` : svg),
  );
  const key = `cards/${[...new Uint8Array(digest)]
    .slice(0, 12)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("")}.png`;
  const headers = { "content-type": "image/png", "cache-control": "public, max-age=86400" };
  const kept = await c.env.FILES.get(key).catch(() => null);
  if (kept) return new Response(kept.body, { headers });
  let drawn = svg;
  if (over) {
    const { PHOTO_HREF } = await import("./og/card");
    const file = await c.env.FILES.get(`brand/photo-${over.photo}-c.jpg`).catch(() => null);
    if (!file) return keptPng(c, over.without, what);
    const bytes = new Uint8Array(await new Response(file.body).arrayBuffer());
    let bin = "";
    for (let i = 0; i < bytes.length; i += 8192)
      bin += String.fromCharCode(...bytes.subarray(i, i + 8192));
    drawn = svg.replace(`"${PHOTO_HREF}"`, `"data:image/jpeg;base64,${btoa(bin)}"`);
  }
  try {
    const { renderPng } = await import("./og/render");
    const png = await renderPng(drawn);
    c.executionCtx.waitUntil(
      c.env.FILES.put(key, png, { httpMetadata: { contentType: "image/png" } }).catch(
        () => undefined,
      ),
    );
    return new Response(png, { headers });
  } catch (e) {
    console.error("card render failed", what, e);
    return c.notFound();
  }
}

// A theory's drawing to download and post: square, with its name and few
// words (og/figure.ts). The SVG is the same picture, scalable.
app.get("/theories/:slug/:file{figure\\.(png|svg)}", async (c) => {
  const t = theory(c.req.param("slug"));
  const { emblem } = await import("./pages/emblems");
  if (!t || !emblem(t.slug)) return c.notFound();
  const { figureSquare } = await import("./og/figure");
  const svg = figureSquare(t);
  const name = `${t.slug}.${c.req.param("file").endsWith("svg") ? "svg" : "png"}`;
  if (name.endsWith(".svg"))
    return new Response(svg, {
      headers: {
        "content-type": "image/svg+xml; charset=utf-8",
        "cache-control": "public, max-age=86400",
        "content-disposition": `inline; filename="${name}"`,
      },
    });
  return keptPng(c, svg, `/theories/${t.slug}/figure.png`);
});

app.get("/", (c) =>
  html(renderFront({ signedIn: signedIn(c), hero: heroAsked(c.req.query("hero")) })),
);

// The hero's photographs (site/heroes.ts), from storage. Only the names in
// that file: the rest of brand/ stays behind sign-in.
app.get("/hero/:name", async (c) => {
  const key = heroFile(c.req.param("name"));
  const obj = key ? await c.env.FILES.get(key) : null;
  if (!obj) return c.text("No such picture.", 404);
  return new Response(obj.body, {
    headers: { "content-type": "image/webp", "cache-control": "public, max-age=604800" },
  });
});

// The photographs on pieces (site/photos.ts), the same way.
app.get("/photo/:name", async (c) => {
  const key = photoFile(c.req.param("name"));
  const obj = key ? await c.env.FILES.get(key) : null;
  if (!obj) return c.text("No such picture.", 404);
  return new Response(obj.body, {
    headers: { "content-type": "image/webp", "cache-control": "public, max-age=604800" },
  });
});

function libraryQuery(q: (k: string) => string | undefined): LibraryQuery {
  return {
    type: q("type"),
    field: q("field"),
    tag: q("tag"),
    in: q("in"),
    form: q("form"),
    stage: q("stage"),
    len: q("len"),
    view: q("view"),
    kind: q("kind") ?? q("k"),
    topic: q("topic") ?? q("t"),
    sub: q("sub"),
    sort: q("sort"),
    q: q("q"),
    page: q("page"),
    tags: q("tags"),
  };
}

app.get("/library", (c) =>
  html(
    renderLibrary(
      libraryQuery((k) => c.req.query(k)),
      { signedIn: signedIn(c) },
    ),
  ),
);

// The shelves: one group of the Library at its own address (the ladder:
// theories, papers, writing, research, terms, open questions).
for (const shelf of [ESSAYS, RESEARCH, OPEN])
  app.get(shelf.base, (c) =>
    html(
      renderLibrary(
        libraryQuery((k) => c.req.query(k)),
        { signedIn: signedIn(c), shelf },
      ),
    ),
  );
app.get("/papers", (c) => html(renderPapers({ signedIn: signedIn(c) })));
app.get("/investigations", (c) => c.redirect("/research?kind=Investigation", 301));

// The page was /desk for its first hour; old links keep working.
app.get("/desk", (c) => c.redirect(`/admin${new URL(c.req.url).search}`, 301));
app.get("/desk/:rest{.+}", (c) => c.redirect(`/admin/${c.req.param("rest")}`, 301));

// ---- admin (signed in) -------------------------------------------------------------

// Which add-ons are off is read once and kept with the request, and a page
// whose add-on is off is put away with a button to switch it on (src/addons/).
app.use("/admin/*", async (c, next) => {
  if (!signedIn(c)) return next();
  const { addOnsOff, withAddOns } = await import("../addons/state");
  const { addOn, addOnOfPage, works } = await import("../addons/list");
  const userId = await resolveOperatorId(c.env.DB).catch(() => null);
  const off = userId
    ? await addOnsOff(c.env, userId).catch(() => new Set<string>())
    : new Set<string>();
  const shut = off.size
    ? addOnOfPage(c.req.path, (k) => c.req.query(k)).find((id) => !works(id, off))
    : undefined;
  const a = shut ? addOn(shut) : undefined;
  if (a) {
    const { renderAddOnOff } = await import("./pages/add-ons");
    return withAddOns(off, () => html(renderAddOnOff(a, off, c.req.path)));
  }
  return withAddOns(off, next);
});

app.get("/admin/add-ons", async (c) => {
  if (!signedIn(c)) return html(signIn("/admin/add-ons"), { status: 401 });
  const { addOnsOff } = await import("../addons/state");
  const { addOnsNow } = await import("../addons/now");
  const { renderAddOns } = await import("./pages/add-ons");
  const userId = await resolveOperatorId(c.env.DB).catch(() => null);
  const [off, now] = await Promise.all([
    userId ? addOnsOff(c.env, userId).catch(() => new Set<string>()) : new Set<string>(),
    addOnsNow(c.env, userId),
  ]);
  return html(
    renderAddOns({
      off,
      now,
      flash: { error: c.req.query("error"), done: c.req.query("done") },
    }),
  );
});
app.get("/admin/add-ons/:id{[a-z]+}", async (c, next) => {
  if (!signedIn(c)) return html(signIn("/admin/add-ons"), { status: 401 });
  const { addOn } = await import("../addons/list");
  const { addOnsOff } = await import("../addons/state");
  const { addOnsNow } = await import("../addons/now");
  const { renderAddOn } = await import("./pages/add-ons");
  const a = addOn(c.req.param("id"));
  if (!a) return next();
  const userId = await resolveOperatorId(c.env.DB).catch(() => null);
  const [off, now] = await Promise.all([
    userId ? addOnsOff(c.env, userId).catch(() => new Set<string>()) : new Set<string>(),
    addOnsNow(c.env, userId, new Date(), a.id),
  ]);
  return html(
    renderAddOn(a, {
      off,
      now: now[a.id],
      flash: { error: c.req.query("error"), done: c.req.query("done") },
    }),
  );
});

const signIn = (path: string) =>
  renderNotice({
    title: "Sign in to use Admin",
    body: "Admin is where uploads wait for a decision. It is only for the author.",
    path,
    links: [{ href: `/op/login?next=${encodeURIComponent(path)}`, label: "Sign in" }],
  });

// Admin's Home (2026-12-24, five places): the chat, what needs him, and the
// stories with nothing written. What ran is at /admin/today.
app.get("/admin/today", async (c) => {
  if (!signedIn(c)) return html(signIn("/admin/today"), { status: 401 });
  const { homeData } = await import("./admin-home");
  const userId = await resolveOperatorId(c.env.DB).catch(() => null);
  const [home, waiting] = await Promise.all([
    homeData(c.env),
    userId ? waitingCount(c.env, userId).catch(() => 0) : Promise.resolve(0),
  ]);
  return html(
    renderOverview({
      home,
      waiting,
      flash: { done: c.req.query("done"), error: c.req.query("error") },
    }),
  );
});
app.get("/admin/chat", (c) => c.redirect(`/admin${new URL(c.req.url).search}`, 302));
app.get("/admin", async (c) => {
  if (!signedIn(c)) return html(signIn("/admin"), { status: 401 });
  const { chatStore } = await import("../chat/store");
  const { beginWith, renderChatHome } = await import("./pages/chat");
  const userId = await resolveOperatorId(c.env.DB).catch(() => null);
  const store = userId ? chatStore(c.env, userId) : null;
  const { homeData } = await import("./admin-home");
  const [chats, waiting, monthCents, desk, ran] =
    store && userId
      ? await Promise.all([
          store.list(60).catch(() => []),
          store.waiting().catch(() => []),
          store.monthCents().catch(() => 0),
          adminModel(c.env, userId).catch(() => null),
          homeData(c.env).catch(() => null),
        ])
      : [[], [], 0, null, null];
  // Pieces, research and videos he has put work into, and no stories: those
  // are a tab away, and Home does not send him looking (2026-12-26).
  const { isResting, making } = await import("../story/making");
  const begun = (await making(c.env, userId).catch(() => [])).filter(
    (m) => !m.untouched && !isResting(m),
  );
  const listed = new Set(begun.map((m) => m.href.split("/").pop() ?? ""));
  const { olderWork } = await import("../chat/piece");
  const older = userId
    ? (
        await olderWork(c.env, userId, new Set(chats.flatMap((x) => x.draftId ?? []))).catch(
          () => [],
        )
      ).filter((o) => !listed.has(o.href.split("/").pop() ?? ""))
    : [];
  const { needsOf } = await import("./needs");
  const needs = await needsOf(c.env, {
    changes: waiting,
    desk: on("files") ? desk : null,
    alerts: on("clips") ? (ran?.alerts ?? []) : [],
    stale: ran?.stale ?? [],
    clips: on("clips"),
  }).catch(() => []);
  return html(
    renderChatHome({
      needs,
      making: begun,
      done: c.req.query("done"),
      say: beginWith(c.req.query("begin")),
      // A chat whose piece is in the list above is not listed twice.
      chats: chats.filter((x) => x.working || !x.draftId || !listed.has(x.draftId)),
      older,
      monthCents,
      route: claudeRoute(c.env),
      error: c.req.query("error"),
    }),
  );
});

// Whether an answer is still being made, for the page that waits on it.
app.get("/admin/chat/:id{[a-f0-9]{16}}/state", async (c) => {
  if (!signedIn(c)) return c.json({ working: false }, 401);
  const { chatStore } = await import("../chat/store");
  const userId = await resolveOperatorId(c.env.DB).catch(() => null);
  const chat = userId ? await chatStore(c.env, userId).get(c.req.param("id")) : null;
  // A report still being written shows what it has so far (pages/research.ts).
  const { researchNow } = await import("../chat/piece");
  const now =
    userId && chat?.working
      ? await researchNow(c.env, userId, chat.draftId).catch(() => null)
      : null;
  const panel = now ? (await import("./pages/research")).workPanel(now) : null;
  return c.json({ working: !!chat?.working, now: chat?.line ?? null, panel });
});

app.get("/admin/chat/change/:id{[a-f0-9]{16}}/preview", async (c, next) => {
  if (!signedIn(c)) return html(signIn("/admin/chat"), { status: 401 });
  const { chatStore } = await import("../chat/store");
  const { renderChangePreview } = await import("./pages/chat");
  const userId = await resolveOperatorId(c.env.DB).catch(() => null);
  const change = userId ? await chatStore(c.env, userId).change(c.req.param("id")) : null;
  return change ? html(renderChangePreview(change)) : next();
});

app.get("/admin/chat/:id{[a-f0-9]{16}}", async (c, next) => {
  if (!signedIn(c)) return html(signIn("/admin/chat"), { status: 401 });
  const { chatStore } = await import("../chat/store");
  const { renderChat } = await import("./pages/chat");
  const userId = await resolveOperatorId(c.env.DB).catch(() => null);
  const store = userId ? chatStore(c.env, userId) : null;
  const chat = store ? await store.get(c.req.param("id")) : null;
  if (!store || !chat) return next();
  const [messages, changes] = await Promise.all([store.messages(chat.id), store.changes(chat.id)]);
  const { pieceState } = await import("../chat/piece");
  const piece = userId ? await pieceState(c.env, userId, chat) : null;
  return html(
    renderChat({
      chat,
      messages,
      changes,
      piece,
      story: chat.story
        ? await (await import("../story/own")).followed(c.env, userId, chat.story)
        : null,
      start: c.req.query("start") === "1",
      at: c.req.query("at"),
      error: c.req.query("error"),
      done: c.req.query("done"),
    }),
  );
});

// The research tool (2026-12-26): ask, and everything asked before.
app.get("/admin/research", async (c) => {
  if (!signedIn(c)) return html(signIn("/admin/research"), { status: 401 });
  const { renderResearch } = await import("./pages/research");
  const { researchAsked } = await import("../chat/piece");
  const userId = await resolveOperatorId(c.env.DB).catch(() => null);
  return html(
    renderResearch({
      list: userId ? await researchAsked(c.env, userId).catch(() => []) : [],
      connected: !!claudeRoute(c.env),
      claim: c.req.query("what") === "claim",
      error: c.req.query("error"),
    }),
  );
});

// One search over payments, what was said, the recordings and his own work
// (2026-12-24, src/find/all.ts). Reads only.
app.get("/admin/search", async (c) => {
  if (!signedIn(c)) return html(signIn("/admin/search"), { status: 401 });
  const { PARTS, searchAll } = await import("../find/all");
  const { renderFind } = await import("./pages/find");
  const q = (c.req.query("q") ?? "").trim().slice(0, 200);
  const only = PARTS.find((p) => p === c.req.query("in"));
  const flash = { error: c.req.query("error"), done: c.req.query("done") };
  const userId = await resolveOperatorId(c.env.DB).catch(() => null);
  // The story things found are being kept for.
  const { followed } = await import("../story/own");
  const { keptFor, storyStore } = await import("../story/store");
  const story = userId ? await followed(c.env, userId, c.req.query("for") ?? "") : null;
  const keeping =
    userId && story
      ? {
          slug: story.slug,
          title: story.title,
          kept: await keptFor(c.env, userId, story.slug),
          names: (await storyStore(c.env, userId, story).items()).names.map((x) => x.name),
        }
      : undefined;
  if (q) {
    const found = await searchAll(c.env, userId, q, only);
    return html(
      renderFind({
        found,
        only,
        size: { payments: 0, answers: 0, since: "", recordings: 0 },
        flash,
        keeping,
        out: /^[a-f0-9]{16}$/.exec(c.req.query("out") ?? "")?.[0],
      }),
    );
  }
  const { d1Facts } = await import("../write/facts");
  const { loaded } = await import("../records/store");
  const { hansardSize } = await import("../clips/hansard");
  const [at, house, lib, facts] = await Promise.all([
    loaded(c.env),
    hansardSize(c.env).catch(() => []),
    librarySize(c.env),
    userId ? d1Facts(c.env, userId).count() : { facts: 0, reports: 0 },
  ]);
  return html(
    renderFind({
      found: null,
      size: {
        payments: at?.rows ?? 0,
        answers: house.reduce((t, x) => t + (x.items ?? 0), 0),
        since: house.map((x) => x.first).sort()[0] ?? "",
        recordings: lib.recordings,
        facts,
      },
      flash,
      keeping,
    }),
  );
});

// Records: every federal grant and contribution, searchable (2026-12-22,
// src/records/). Reads the RECORDS database; writes nothing.
app.get("/admin/records", async (c) => {
  if (!signedIn(c)) return html(signIn("/admin/records"), { status: 401 });
  const store = await import("../records/store");
  const { askOf, renderRecords } = await import("./pages/records");
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "America/Toronto" });
  const ask = askOf((k) => c.req.query(k), today);
  const at = await store.loaded(c.env);
  const cards = (await (await import("../records/cards")).listCards(c.env.DB)).length;
  if (!at) return html(renderRecords({ at: null, ask, orgs: [], found: null, today, cards }));
  try {
    const [orgs, found] = await Promise.all([
      store.orgs(c.env, at.slot),
      store.search(c.env, at, ask),
    ]);
    return html(renderRecords({ at, ask, orgs, found, today, cards }));
  } catch (e) {
    return html(
      renderRecords({ at, ask, orgs: [], found: null, today, cards, error: (e as Error).message }),
    );
  }
});

app.get("/admin/records/record", async (c) => {
  if (!signedIn(c)) return html(signIn("/admin/records"), { status: 401 });
  const store = await import("../records/store");
  const { renderRecord } = await import("./pages/records");
  const at = await store.loaded(c.env);
  const org = (c.req.query("org") ?? "").slice(0, 40);
  const ref = (c.req.query("ref") ?? "").slice(0, 120);
  const cards = await import("../records/cards");
  const card = org && ref ? await cards.cardFor(c.env.DB, org, ref) : null;
  // A record that has left the file still shows from its card's own copy.
  const record =
    (at && org && ref ? await store.record(c.env, at, org, ref).catch(() => null) : null) ??
    card?.record ??
    null;
  const story = c.req.query("for")
    ? await (await import("../story/own"))
        .followed(
          c.env,
          await resolveOperatorId(c.env.DB).catch(() => null),
          c.req.query("for") ?? "",
        )
        .catch(() => null)
    : null;
  const same = at && record ? await store.sameRecipient(c.env, at, record).catch(() => []) : [];
  return html(
    renderRecord({
      record,
      same,
      card,
      story,
      flash: { done: c.req.query("done"), error: c.req.query("error") },
      typed: c.req.query("error")
        ? { context: c.req.query("context"), piece: c.req.query("piece") }
        : {},
    }),
    { status: record ? 200 : 404 },
  );
});

// A record's card as a picture (records/card.ts). Drawn from the card's own
// stored copy of the record, for the signed-in author to download and post.
app.get("/admin/records/card.png", async (c) => {
  if (!signedIn(c)) return c.notFound();
  const { cardFor } = await import("../records/cards");
  const card = await cardFor(c.env.DB, c.req.query("org") ?? "", c.req.query("ref") ?? "");
  if (!card) return c.notFound();
  const { recordCardSvg } = await import("../records/card");
  try {
    const { renderPng } = await import("./og/render");
    const png = await renderPng(recordCardSvg(card.record, card.context));
    return new Response(png, {
      headers: { "content-type": "image/png", "cache-control": "private, max-age=3600" },
    });
  } catch (e) {
    console.error("record card render failed", card.id, e);
    return c.notFound();
  }
});

app.get("/admin/records/cards", async (c) => {
  if (!signedIn(c)) return html(signIn("/admin/records/cards"), { status: 401 });
  const { listCards } = await import("../records/cards");
  const { renderCards } = await import("./pages/records");
  return html(renderCards(await listCards(c.env.DB), { done: c.req.query("done") }));
});

// Traffic: who reads the site, from Google Analytics (2026-12-17,
// site/traffic.ts).
app.get("/admin/traffic", async (c) => {
  if (!signedIn(c)) return html(signIn("/admin/traffic"), { status: 401 });
  const tr = await import("./traffic");
  const { PERIODS, renderTraffic } = await import("./pages/traffic");
  const asked = Number(c.req.query("days") ?? 28);
  const days = (PERIODS as readonly number[]).includes(asked) ? asked : 28;
  const key = await tr.gaKey(c.env);
  const report = key?.property
    ? await tr.traffic(c.env, days).catch((e: Error) => ({ ok: false as const, reason: e.message }))
    : null;
  const search = key
    ? await (await import("./search-console"))
        .searchReport(c.env, days)
        .catch((e: Error) => ({ ok: false as const, reason: e.message }))
    : null;
  return html(
    renderTraffic({
      report,
      connected: !!key,
      days,
      search,
      flash: { done: c.req.query("done"), error: c.req.query("error") },
    }),
  );
});

// Writing: conversations with Claude, the composer, and uploads waiting.
// Your uploads: what waits for a decision, and what was decided (2026-12-24:
// it was the right half of Writing, whose other half is Admin's chat).
app.get("/admin/uploads", async (c) => {
  if (!signedIn(c)) return html(signIn("/admin/uploads"), { status: 401 });
  const userId = await resolveOperatorId(c.env.DB).catch(() => null);
  const model = userId
    ? await adminModel(c.env, userId)
    : { waiting: [], failed: [], kept: [], published: [] };
  // What each document's read found, on its card.
  const reads = userId ? await d1Reads(c.env, userId).latestAll() : new Map();
  return html(
    renderAdmin(
      model,
      {
        uploaded: c.req.query("uploaded"),
        ingested: c.req.query("ingested"),
        dupes: c.req.query("dupes"),
        dedup: c.req.query("dedup"),
        error: c.req.query("error"),
        done: c.req.query("done"),
      },
      reads,
      { decided: c.req.query("decided") === "1" },
    ),
  );
});
app.get("/admin/write", (c) => c.redirect(`/admin/uploads${new URL(c.req.url).search}`, 302));

// Settings: every connection and key in one place.
app.get("/admin/settings", async (c) => {
  if (!signedIn(c)) return html(signIn("/admin/settings"), { status: 401 });
  const keys = await xKeys(c.env);
  const who = keys ? await whoAmI(keys).catch(() => null) : null;
  return html(
    renderSettings({
      claude: !!claudeRoute(c.env),
      apify: (await apifyToken(c.env))
        ? ((await getSecret(c.env, "apify_token")).hint ?? "set")
        : null,
      x: who?.ok ? who.handle : keys ? ((await getSecret(c.env, "x_keys")).hint ?? "set") : null,
      buffer: (await getSecret(c.env, "buffer_token")).hint,
      youtube: (await getSecret(c.env, "youtube_oauth")).hint,
      youtube2: (await getSecret(c.env, "youtube2_oauth")).hint,
      youtube3: (await getSecret(c.env, "youtube3_oauth")).hint,
      factcheck: (await getSecret(c.env, "factcheck_key")).hint,
      ga: await (async () => {
        const k = await (await import("./traffic")).gaKey(c.env);
        return k
          ? {
              property: k.property ?? null,
              propertyName: k.propertyName ?? null,
              properties: k.properties ?? [],
              error: k.listError ?? null,
              sc: {
                granted: (await import("./search-console")).scGranted(k),
                site: k.scSite ?? null,
                error: k.scError ?? null,
              },
              trends: await (async () => {
                const t = await import("../clips/trends");
                const last = await t.lastTrendsRead(c.env);
                return {
                  granted: t.trendsGranted(k),
                  at: last.at
                    ? new Date(`${last.at.replace(" ", "T")}Z`).toLocaleString("en-CA", {
                        timeZone: "America/Toronto",
                        weekday: "short",
                        hour: "numeric",
                        minute: "2-digit",
                      })
                    : null,
                  error: last.error,
                  terms: (await t.currentTrends(c.env)).length,
                };
              })().catch(() => undefined),
            }
          : null;
      })(),
      ytAnalytics: await (await import("../clips/yt-insights"))
        .analyticsGranted(c.env, 1)
        .catch(() => null),
      ytAnalytics2: await (await import("../clips/yt-insights"))
        .analyticsGranted(c.env, 2)
        .catch(() => null),
      ytPlaylists: await (await import("../clips/yt-playlists"))
        .playlistsGranted(c.env, 1)
        .catch(() => null),
      ytPlaylists2: await (await import("../clips/yt-playlists"))
        .playlistsGranted(c.env, 2)
        .catch(() => null),
      social: await (async () => {
        const so = await import("../clips/social");
        const connected = await so.connectedNetworks(c.env);
        const auto: Record<string, boolean> = {};
        const expires: Record<string, number> = {};
        for (const n of so.NETWORKS) {
          auto[n.id] = await so.autoOn(c.env, n.id);
          const k = n.connect === "oauth" ? await so.socialKeys(c.env, n.id) : null;
          if (k?.expires) expires[n.id] = k.expires;
        }
        return { connected, auto, expires };
      })(),
      fetcher: await (async () => {
        const hf = await import("../clips/homefetch");
        const tok = await getSecret(c.env, "fetcher_token");
        return {
          status: await hf.agentStatus(c.env),
          hasToken: !!tok.value,
          // Shown once, right after it is made (the page is behind Access).
          setup: c.req.query("setup") === "1" ? tok.value : null,
        };
      })(),
      accounts: (await shareModel(c.env)).accounts,
      email: { key: !!c.env.RESEND_API_KEY, address: !!c.env.MAILING_ADDRESS },
      flash: { error: c.req.query("error"), done: c.req.query("done") },
    }),
  );
});

// Send it out: posts for newly published pieces, the accounts they can go
// to, and what was already sent.
app.get("/admin/share", async (c) => {
  if (!signedIn(c)) return html(signIn("/admin/share"), { status: 401 });
  return c.redirect("/admin/published?show=unsent", 302);
});

// Published: everything that is out, its numbers and where it has gone
// (2026-12-25, step 6 of docs/admin-plan.md), and one piece's own page.
app.get("/admin/published", async (c) => {
  if (!signedIn(c)) return html(signIn("/admin/published"), { status: 401 });
  const { publishedData } = await import("./published-data");
  const { PER_PAGE, renderPublished } = await import("./pages/published");
  const userId = await resolveOperatorId(c.env.DB).catch(() => null);
  const show = (["pieces", "clips", "unsent"] as const).find((x) => x === c.req.query("show"));
  const asked = Number(c.req.query("n"));
  return html(
    renderPublished(await publishedData(c.env, userId), {
      show: show ?? "",
      sort: c.req.query("sort") === "views" ? "views" : "",
      count: Number.isInteger(asked) && asked > PER_PAGE ? Math.min(asked, 2000) : PER_PAGE,
      today: ottawaDay(),
      flash: { error: c.req.query("error"), done: c.req.query("done") },
    }),
  );
});
app.get("/admin/published/piece", async (c, next) => {
  if (!signedIn(c)) return html(signIn("/admin/published"), { status: 401 });
  const { publishedPiece } = await import("./published-data");
  const { renderPublishedPiece } = await import("./pages/published");
  const { clipsFor } = await import("../clips/shelf");
  const { cardPath } = await import("./layout");
  const route = c.req.query("at") ?? "";
  const userId = await resolveOperatorId(c.env.DB).catch(() => null);
  const x = await publishedPiece(c.env, userId, route);
  if (!x) return next();
  return html(
    renderPublishedPiece(x, {
      clips: clipsFor(route),
      picture: cardPath(route),
      flash: { error: c.req.query("error"), done: c.req.query("done") },
    }),
  );
});

app.get("/admin/digest", async (c) => {
  if (!signedIn(c)) return html(signIn("/admin/digest"), { status: 401 });
  const userId = await resolveOperatorId(c.env.DB).catch(() => null);
  if (!userId) return c.redirect("/admin", 302);
  return html(renderDigestPreview(await digestModel(c.env, userId)));
});

/** A private read of a waiting upload or a held document: the same page a
 *  reader would get, marked private and kept out of every index. */
// ---- the workspace: write with Claude, beside the page -------------------------

async function workspaceStore(c: { env: Env }) {
  const userId = await resolveOperatorId(c.env.DB).catch(() => null);
  return userId ? d1Drafts(c.env, userId) : null;
}

// Is Claude connected, and what is missing (never the values).
app.get("/admin/claude", (c) =>
  signedIn(c)
    ? html(
        renderClaude(c.env, undefined, { error: c.req.query("error"), done: c.req.query("done") }),
      )
    : html(signIn("/admin/claude"), { status: 401 }),
);

// A conversation opens in Admin's chat, whichever door it came in by: one
// begun in Writing, from a story, an event or a document's page (2026-12-24).
app.get("/admin/write/:id", async (c, next) => {
  if (!signedIn(c)) return html(signIn(c.req.path), { status: 401 });
  const userId = await resolveOperatorId(c.env.DB).catch(() => null);
  const store = await workspaceStore(c);
  const d = store ? await store.get(c.req.param("id")).catch(() => null) : null;
  if (!userId || !store || !d) return next();
  const { chatStore } = await import("../chat/store");
  const { draftTitle } = await import("../chat/piece");
  const begun = (await store.messages(d.id)).length > 0;
  const docId = d.kind === "read" ? (d.meta.based_on?.[0] ?? "") : "";
  const seed = begun
    ? null
    : docId
      ? START_READ((await sourceTitles(c.env, [docId])).get(docId) ?? docId, docId)
      : (d.meta.seed ?? null);
  const id = await chatStore(c.env, userId).forDraft(d.id, draftTitle(d), seed);
  const q = new URLSearchParams();
  for (const k of ["start", "error", "done"]) {
    const v = c.req.query(k);
    if (v && (k !== "start" || !begun)) q.set(k, v);
  }
  const at = c.req.query("published") ? "#piece" : "";
  return c.redirect(`/admin/chat/${id}${q.size ? `?${q}` : ""}${at}`, 302);
});

/** The article as it will be published: the public renderer, with failing
 *  quotations in red and a click-to-flag script. Never indexed. */
app.get("/admin/write/:id/preview", async (c, next) => {
  if (!signedIn(c)) return html(signIn(c.req.path), { status: 401 });
  const store = await workspaceStore(c);
  const d = store ? await store.get(c.req.param("id")).catch(() => null) : null;
  if (!d) return next();
  // A read previews as its board: the cards, kept or dismissed in place.
  if (d.kind === "read") {
    const uid = (await resolveOperatorId(c.env.DB).catch(() => null)) ?? "";
    const reads = d1Reads(c.env, uid);
    const read = d.meta.readId ? await reads.get(d.meta.readId) : null;
    if (!read) return html(renderEmptyPreview(d.kind));
    const title = (await sourceTitles(c.env, [read.docId])).get(read.docId) ?? read.docId;
    return html(
      renderReadBoard(read, await reads.derivations(read.id), title, {
        topics: articleTopics(),
        error: c.req.query("error"),
        done: c.req.query("done"),
      }),
    );
  }
  if (!d.body.trim()) return html(renderEmptyPreview(d.kind));
  // A research report previews as the document page it will become.
  if (d.kind === "research") {
    const page = renderDocument(
      {
        id: d.id,
        title: d.meta.title || "Untitled research",
        kind: "Research",
        topic: d.meta.topic || "Research",
        date: new Date().toISOString().slice(0, 10),
        dateLabel: "Not yet published",
        shelf: "",
        body: d.body,
        citedBy: [],
      },
      { signedIn: true },
    );
    return html(page.replace("</body>", `${PREVIEW_FLAG}</body>`));
  }
  const ids = [...new Set([...draftQuotes(d.body).map((q) => q.doc), ...(d.meta.based_on ?? [])])];
  const [texts, titles] = await Promise.all([sourceTexts(c.env, ids), sourceTitles(c.env, ids)]);
  const failed = new Set(checkQuotes(d.body, texts).failed.map((f) => `${f.doc}\u0000${f.text}`));
  const page = renderArticle(draftArticle(d, titles), {
    signedIn: true,
    noindex: true,
    docTitle: (id) => titles.get(id) ?? null,
    quoteOk: (doc, text) => !failed.has(`${doc}\u0000${text}`),
  });
  return html(page.replace("</body>", `${PREVIEW_FLAG}</body>`));
});

app.get("/admin/write/:id/article.md", async (c, next) => {
  if (!signedIn(c)) return html(signIn(c.req.path), { status: 401 });
  const store = await workspaceStore(c);
  const d = store ? await store.get(c.req.param("id")).catch(() => null) : null;
  if (!d) return next();
  const titles = await sourceTitles(c.env, d.meta.based_on ?? []);
  const slug = draftArticle(d, titles).slug;
  return new Response(d.kind === "research" ? reportFile(d) : draftMarkdown(d, titles), {
    headers: {
      "content-type": "text/markdown; charset=utf-8",
      "content-disposition": `attachment; filename="${slug}.md"`,
    },
  });
});

// The projects (Aldershot, Ancaster): ported as-is, for the author only.
app.get("/admin/projects/:id", (c, next) => {
  const path = `/admin/projects/${c.req.param("id")}`;
  if (!signedIn(c)) return html(signIn(path), { status: 401 });
  const p = privatePage(path);
  return p ? html(renderStatic(p, { signedIn: true })) : next();
});

app.get("/admin/review/:id", async (c) => {
  if (!signedIn(c)) return html(signIn(c.req.path), { status: 401 });
  const id = c.req.param("id");
  const held = anyResearchDoc(id);
  let view: DocView | null = held
    ? {
        id: held.id,
        title: held.title,
        kind: held.kind,
        topic: held.topic,
        date: held.date,
        dateLabel: held.date ? shortDate(held.date) : "",
        shelf: "",
        body: held.body,
        citedBy: [],
      }
    : null;
  if (!view) {
    const userId = await resolveOperatorId(c.env.DB).catch(() => null);
    const row = userId
      ? await one<{ slug: string; title: string; body_md: string | null; created_at: string }>(
          c.env.DB,
          `SELECT slug, title, body_md, created_at FROM pieces WHERE id = ? AND user_id = ? AND ${OWN_UPLOADS_SQL}`,
          [id, userId],
        ).catch(() => null)
      : null;
    if (row) {
      view = {
        id: row.slug,
        title: row.title,
        kind: "Waiting in Admin",
        topic: "Other",
        date: row.created_at.slice(0, 10),
        dateLabel: shortDate(row.created_at.slice(0, 10)),
        shelf: "",
        body: row.body_md ?? "",
        citedBy: [],
      };
    }
  }
  if (!view) return html(renderNotFound(c.req.path, true), { status: 404 });
  const page = renderDocument(view, { signedIn: true })
    .replace("<head>", '<head>\n<meta name="robots" content="noindex,nofollow" />')
    .replace(
      '<div class="dwrap">',
      '<p class="d-flash bad" style="margin:0 0 20px">Private — this is not published. <a href="/admin" class="ulink">Back to Admin</a></p><div class="dwrap">',
    );
  return new Response(page, {
    headers: { "content-type": "text/html; charset=utf-8", "cache-control": "private, no-store" },
  });
});

// ---- MCP (2026-12-01, site/mcp.ts) -------------------------------------------
//
// A public, read-only MCP server: an AI tool connects to https://canopticon.com/mcp
// and can search, list, read pages and fetch methods. Pages are read through
// this app's own Markdown twins with no cookies, so it sees what a stranger
// sees.
const MCP_HEADERS = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "POST, GET, OPTIONS",
  "access-control-allow-headers":
    "content-type, accept, mcp-protocol-version, mcp-session-id, last-event-id",
};
// The author's own, for the videos he is making (clips/stack-mcp.ts): the
// address is the key, and it answers nothing without it.
app.post("/mcp/desk/:token{[a-f0-9]{64}}", async (c) => {
  const D = await import("../clips/stack-mcp");
  if (!(await D.deskAuthed(c.env, c.req.param("token")))) return c.notFound();
  const msg = (await c.req.json().catch(() => null)) as unknown;
  const head = { "content-type": "application/json", "cache-control": "no-store" };
  type Msg = Parameters<typeof D.deskAnswer>[1];
  if (Array.isArray(msg)) {
    const out: unknown[] = [];
    for (const m of msg.slice(0, 20)) {
      const x = await D.deskAnswer(c.env, m as Msg);
      if (x) out.push(x);
    }
    return out.length
      ? new Response(JSON.stringify(out), { headers: head })
      : new Response(null, { status: 202 });
  }
  const out = await D.deskAnswer(c.env, msg as Msg);
  return out
    ? new Response(JSON.stringify(out), { headers: head })
    : new Response(null, { status: 202 });
});
app.get("/mcp/desk/:token", (c) => c.text("Method not allowed", 405));
app.options("/mcp", () => new Response(null, { status: 204, headers: MCP_HEADERS }));
app.get(
  "/mcp",
  () =>
    new Response(
      "Canopticon's MCP server. Add https://canopticon.com/mcp as a connector in an AI tool that supports MCP; it answers JSON-RPC over POST.\n",
      {
        status: 405,
        headers: { ...MCP_HEADERS, allow: "POST", "content-type": "text/plain; charset=utf-8" },
      },
    ),
);
app.post("/mcp", async (c) => {
  const reply = (body: unknown, status = 200) =>
    new Response(body === null ? null : JSON.stringify(body), {
      status,
      headers: { ...MCP_HEADERS, "content-type": "application/json" },
    });
  let msg: unknown;
  try {
    msg = await c.req.json();
  } catch {
    return reply(
      { jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } },
      400,
    );
  }
  const read: ReadPath = async (path) => {
    const res = await app.request(path, {}, c.env);
    return res.ok ? await res.text() : null;
  };
  if (Array.isArray(msg)) {
    const out = (await Promise.all(msg.map((m) => mcpAnswer(m, read)))).filter(Boolean);
    return out.length ? reply(out) : reply(null, 202);
  }
  const out = await mcpAnswer(msg as Parameters<typeof mcpAnswer>[0], read);
  return out ? reply(out) : reply(null, 202);
});

// ---- news sitemap (2026-12-01) ---------------------------------------------
//
// Google News reads a news sitemap for pieces from the last two days. News
// pieces are the essays and briefs marked `news: true`; dates are days, so
// "the last two days" is today and the two before it.
app.get("/news-sitemap.xml", () => {
  const since = new Date(Date.now() - 2 * 86_400_000).toISOString().slice(0, 10);
  const body = newsArticles()
    .filter((a) => a.date >= since)
    .map(
      (a) =>
        `  <url><loc>https://canopticon.com/articles/${esc(a.slug)}</loc><news:news><news:publication><news:name>Canopticon</news:name><news:language>en</news:language></news:publication><news:publication_date>${a.date}</news:publication_date><news:title>${esc(a.headline || a.title)}</news:title></news:news></url>`,
    )
    .join("\n");
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:news="http://www.google.com/schemas/sitemap-news/0.9">\n${body}\n</urlset>\n`,
    {
      headers: {
        "content-type": "application/xml; charset=utf-8",
        "cache-control": "public, max-age=300",
      },
    },
  );
});

// Search what was said (2026-12-17, clips/said.ts, pages/said.ts).
app.get("/said", async (c) => {
  const { renderSaid } = await import("./pages/said");
  const q = (c.req.query("q") ?? "").trim().slice(0, 200);
  const where = c.req.query("in");
  const w = where === "hansard" || where === "video" ? where : "all";
  if (!q) return html(renderSaid(null, { signedIn: signedIn(c), where: w }));
  const { searchSaid } = await import("../clips/said");
  const who = c.req.query("who") ?? "";
  const { paidToName } = await import("../records/open");
  const [answer, paid] = await Promise.all([
    searchSaid(c.env, q, { who, where: w }),
    who ? null : paidToName(c.env, q),
  ]);
  return html(renderSaid(answer, { signedIn: signedIn(c), where: w, paid }));
});

// Search federal payments (2026-12-25, records/open.ts, pages/paid.ts).
async function paidPage(c: {
  env: Env;
  req: { query: (k: string) => string | undefined; header: (k: string) => string | undefined };
}): Promise<import("./pages/paid").PaidPage> {
  const store = await import("../records/store");
  const open = await import("../records/open");
  const { askOf } = await import("./pages/records");
  const today = ottawaDay();
  const read = askOf((k) => c.req.query(k), today);
  const only = c.req.query("in") === "recipient" && !!read.q;
  const ask = {
    ...read,
    ...(only ? { only } : {}),
    ...(c.req.query("sums") ? { sums: true } : {}),
  };
  const base = { ask, today, orgs: [], found: null, around: null };
  const at = await store.loaded(c.env);
  if (!at) return { ...base, at: null };
  const orgs = await store.orgs(c.env, at.slot).catch(() => []);
  const page = { ...base, at, orgs };
  if (!ask.q && !ask.org && !ask.min && !ask.when) return page;
  if (!open.namesSomething(ask))
    return {
      ...page,
      why: "That would match most of the file. Add a name, a department or an amount.",
    };
  if (!(await open.mayAsk(c.env, c.req.header("cf-connecting-ip") ?? "")))
    return { ...page, why: "That is a lot of searches in a minute. Wait a moment and try again." };
  const { asksOf } = await import("./pages/paid");
  const query = asksOf(ask);
  const q = ask.q;
  const { inTime } = await import("../find/all");
  const [found, around, sums] = await Promise.all([
    inTime(open.openSearch(c.env, at, query)),
    // Several names at once have no one page of what was said.
    q && !ask.page && !q.includes("|") ? open.aroundName(c.env, q).catch(() => null) : null,
    ask.sums && !ask.page ? inTime(open.openSums(c.env, at, query)) : null,
  ]);
  return found
    ? { ...page, found, around, sums }
    : { ...page, why: "The search took too long. Try a full name or fewer words." };
}
app.get("/paid", async (c) => {
  const { renderPaid } = await import("./pages/paid");
  return html(renderPaid(await paidPage(c), { signedIn: signedIn(c) }));
});
app.get("/paid.md", async (c) => {
  const { paidMarkdown } = await import("./pages/paid");
  return mdText(paidMarkdown(await paidPage(c)));
});
// One page for each name (2026-12-25, names/list.ts, names/read.ts).
app.get("/names/:slug", async (c, next) => {
  const raw = c.req.param("slug");
  const md = raw.endsWith(".md");
  const { nameDef } = await import("../names/list");
  const d = nameDef(md ? raw.slice(0, -3) : raw);
  if (!d) return next();
  const { namePage } = await import("../names/read");
  const { nameMarkdown, renderName } = await import("./pages/name");
  const page = await namePage(c.env, d, ottawaDay());
  return md ? mdText(nameMarkdown(d, page)) : html(renderName(d, page, { signedIn: signedIn(c) }));
});
// Paid and never named in the House (2026-12-25, records/never-named.ts).
app.get("/never-named", async (c) => {
  const { neverNamed } = await import("../records/never-named");
  const { renderNeverNamed } = await import("./pages/never-named");
  return html(renderNeverNamed(await neverNamed(c.env, ottawaDay()), { signedIn: signedIn(c) }));
});
app.get("/never-named.md", async (c) => {
  const { neverNamed } = await import("../records/never-named");
  const { neverNamedMarkdown } = await import("./pages/never-named");
  return mdText(neverNamedMarkdown(await neverNamed(c.env, ottawaDay())));
});
app.get("/paid/record", async (c) => {
  const store = await import("../records/store");
  const open = await import("../records/open");
  const { renderPaidRecord } = await import("./pages/paid");
  const org = (c.req.query("org") ?? "").slice(0, 40);
  const ref = (c.req.query("ref") ?? "").slice(0, 120);
  const allowed = await open.mayAsk(c.env, c.req.header("cf-connecting-ip") ?? "");
  if (!allowed)
    return new Response("Too many requests. Wait a minute and try again.", { status: 429 });
  const at = await store.loaded(c.env);
  const record =
    at && org && ref ? await store.record(c.env, at, org, ref).catch(() => null) : null;
  const [same, around] =
    at && record
      ? await Promise.all([
          store.sameRecipient(c.env, at, record).catch(() => []),
          // What was said is looked for by an organization's name, never a person's.
          record.recipientType === "P"
            ? null
            : open.aroundName(c.env, record.recipient).catch(() => null),
        ])
      : [[], null];
  return html(renderPaidRecord({ at, record, same, around }, { signedIn: signedIn(c) }), {
    status: record ? 200 : 404,
  });
});

// ---- video sitemap, clip embeds and oEmbed (2026-12-17, site/clip-embed.ts) --
app.get("/video-sitemap.xml", async (c) => {
  const { videoSitemap } = await import("./clip-embed");
  return new Response(videoSitemap(await publicClips(c.env, 1000)), {
    headers: {
      "content-type": "application/xml; charset=utf-8",
      "cache-control": "public, max-age=900",
    },
  });
});

// A clip alone, for another site's iframe. Frameable by anyone, never indexed.
app.get("/embed/clips/:id{[a-f0-9]{16}}", async (c) => {
  const row = await clipById(c.env, c.req.param("id"));
  if (!row || !row.clip_key || !row.public) return c.notFound();
  const { renderClipEmbed } = await import("./clip-embed");
  return new Response(renderClipEmbed(row), {
    headers: {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "public, max-age=3600",
      "x-robots-tag": "noindex",
      link: `<https://canopticon.com/clips/${row.id}>; rel="canonical"`,
    },
  });
});

app.get("/oembed", async (c) => {
  const ce = await import("./clip-embed");
  const id = ce.clipIdOf(c.req.query("url") ?? "");
  const fmt = c.req.query("format") ?? "json";
  const cors = { "access-control-allow-origin": "*" };
  if (fmt !== "json") return new Response("Only json is offered.", { status: 501, headers: cors });
  const row = id ? await clipById(c.env, id) : null;
  if (!row || !row.clip_key || !row.public)
    return new Response("Not found.", { status: 404, headers: cors });
  const w = Number(c.req.query("maxwidth"));
  return new Response(
    JSON.stringify(ce.clipOembed(row, Number.isFinite(w) && w > 0 ? w : undefined)),
    {
      headers: {
        ...cors,
        "content-type": "application/json; charset=utf-8",
        "cache-control": "public, max-age=3600",
      },
    },
  );
});

// ---- ads.txt (2026-12-18): Google AdSense checks it before serving ads -------------
app.get("/ads.txt", (c) =>
  c.text(`google.com, ${ADSENSE_CLIENT.replace(/^ca-/, "")}, DIRECT, f08c47fec0942fa0\n`, 200, {
    "cache-control": "public, max-age=3600",
  }),
);

// ---- sitemap -------------------------------------------------------------------

/** Every public page, from the same store the pages render from. Search
 *  result pages and filtered library views are left out on purpose: they
 *  would compete with the documents they list. */
app.get("/sitemap.xml", async (c) => {
  const clips = await publicClips(c.env, 1000);
  const urls: Array<[string, string]> = [
    ["/", ""],
    ["/videos", clips[0]?.day ?? ""],
    ["/videos/on", clips[0]?.day ?? ""],
    ...subjects()
      .filter((s) => s.clips.length >= INDEX_FROM)
      .map((s): [string, string] => [subjectHref(s), s.last]),
    ["/said", ""],
    ["/paid", ""],
    ["/never-named", ""],
    ...clips.map((r): [string, string] => [`/clips/${r.id}`, r.day]),
    ["/library", ""],
    ["/theories", ""],
    ["/papers", ""],
    ["/essays", ""],
    ["/research", ""],
    ["/lexicon", ""],
    ["/methods", ""],
    ["/proposals", ""],
    ["/stories", allStories()[0]?.updated ?? ""],
    ...allStories()
      .filter((v) => !projectOf(v.story.slug))
      .map((v): [string, string] => [`/stories/${v.story.slug}`, v.updated]),
    ["/projects", allProjects()[0]?.updated ?? ""],
    ...allProjects().map((p): [string, string] => [`/projects/${p.story.slug}`, p.updated]),
    ["/ideas", ""],
    ["/news", ""],
    ["/checked", ""],
    ["/files", ""],
    ...allFiles().map((f): [string, string] => [`/files/${f.slug}`, f.updated]),
    ["/probes", ""],
    ["/questions", ""],
    ["/about", ""],
    ["/follow", ""],
    ["/privacy", ""],
    ["/corrections", ""],
    ...hubTopics().map((t): [string, string] => [`/topics/${t.slug}`, ""]),
    ["/tags", ""],
    ...allTags().map((t): [string, string] => [`/tags/${topicSlug(t.name)}`, ""]),
    ...listedArticles().map((a): [string, string] => [`/articles/${a.slug}`, lastChanged(a)]),
    ...listedArticles()
      .filter((a) => a.sequence?.length)
      .map((a): [string, string] => [`/articles/${a.slug}/sequence`, a.date]),
    ...allPapers().map((p): [string, string] => [`/papers/${p.slug}`, p.revised ?? p.date]),
    // A theory's last change is its revision, not the day it was coined.
    ...allTheories().map((t): [string, string] => [`/theories/${t.slug}`, t.revised ?? t.date]),
    ...allMethods().map((m): [string, string] => [`/methods/${m.slug}`, m.date]),
    ...allProposals().map((p): [string, string] => [`/proposals/${p.slug}`, p.revised ?? p.date]),
    ...allProposals()
      .filter((p) =>
        [TAX_DEMO_SLUG, CAPACITY_DEMO_SLUG, SHARE_DEMO_SLUG, LEVY_DEMO_SLUG].includes(p.slug),
      )
      .map((p): [string, string] => [`/proposals/${p.slug}/demo`, p.revised ?? p.date]),
    ...allProbes().map((p): [string, string] => [`/probes/${p.slug}`, p.date]),
    ...glossary().map((g): [string, string] => [`/glossary/${g.id}`, ""]),
    ...libraryItems()
      .filter((r) => !isWriting(r.kind) && r.kind !== "Paper" && r.kind !== "Project")
      .map((r): [string, string] => [r.route, r.date]),
  ];
  const seen = new Set<string>();
  const body = urls
    .filter(([loc]) => loc.startsWith("/") && !loc.includes("?") && !seen.has(loc) && seen.add(loc))
    .map(
      ([loc, lastmod]) =>
        `  <url><loc>https://canopticon.com${loc}</loc>${lastmod ? `<lastmod>${lastmod}</lastmod>` : ""}</url>`,
    )
    .join("\n");
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</urlset>\n`,
    {
      headers: {
        "content-type": "application/xml; charset=utf-8",
        "cache-control": "public, max-age=300",
      },
    },
  );
});

// ---- the mailing list's landing pages -------------------------------------------

app.get("/confirm", async (c) => {
  const token = c.req.query("token") ?? "";
  const row = token
    ? await one<{ id: string }>(
        c.env.DB,
        "SELECT id FROM pub_subscriptions WHERE confirmation_token = ?",
        [token],
      ).catch(() => null)
    : null;
  // Single-use: the token is cleared as it is spent.
  const res = row
    ? await c.env.DB.prepare(
        "UPDATE pub_subscriptions SET confirmed = 1, confirmation_token = NULL WHERE id = ?",
      )
        .bind(row.id)
        .run()
        .catch(() => null)
    : null;
  const ok = (res?.meta?.changes ?? 0) > 0;
  return html(
    renderNotice({
      title: ok ? "You're on the list" : "That link has already been used",
      body: ok
        ? "Confirmed. You'll get one email a week, only when something new is published, and every email has a one-click unsubscribe."
        : "Confirmation links work once. If you have confirmed already, there is nothing more to do.",
      path: "/confirm",
      links: [{ href: "/", label: "Back to the front page" }],
    }),
    { status: ok ? 200 : 404 },
  );
});

app.get("/unsubscribe", async (c) => {
  const token = c.req.query("token") ?? "";
  // Immediate, not "within ten business days": the law sets a ceiling, and
  // there is no reason to come anywhere near it.
  const row = token
    ? await one<{ id: string }>(
        c.env.DB,
        "SELECT id FROM pub_subscriptions WHERE unsubscribe_token = ? AND unsubscribed_at IS NULL",
        [token],
      ).catch(() => null)
    : null;
  const res = row
    ? await c.env.DB.prepare("UPDATE pub_subscriptions SET unsubscribed_at = ? WHERE id = ?")
        .bind(new Date().toISOString(), row.id)
        .run()
        .catch(() => null)
    : null;
  const ok = (res?.meta?.changes ?? 0) > 0;
  return html(
    renderNotice({
      title: ok ? "Unsubscribed" : "Nothing to unsubscribe",
      body: ok
        ? "Done. Nothing more will be sent to this address."
        : "This link is not attached to an active subscription — it may have been used already.",
      path: "/unsubscribe",
      links: [{ href: "/", label: "Back to the front page" }],
    }),
    { status: ok ? 200 : 404 },
  );
});

// ---- redirects from the live site (docs/blackbox/ROUTES.md) -------------------

// Writing became Essays (2026-11-29): the old shelf's address and its views
// land on the new one, topic and sort kept.
app.get("/writing", (c) => {
  const q = new URL(c.req.url).searchParams;
  q.delete("kind");
  const s = q.toString();
  return c.redirect(`/essays${s ? `?${s}` : ""}`, 301);
});
app.get("/briefs", (c) => c.redirect("/research?kind=Brief", 301));
app.get("/articles", (c) => c.redirect("/essays", 301));
app.get("/essays/:slug", (c) =>
  c.redirect(`/articles/${encodeURIComponent(c.req.param("slug"))}`, 301),
);
app.get("/method", (c) => c.redirect("/about", 301));
app.get("/methodology", (c) => c.redirect("/about", 301));
app.get("/how-it-works", (c) => c.redirect("/about", 301));
app.get("/topics", (c) => c.redirect("/library", 301));

/** The eight closed sections of the old site, mapped by hand to the topic
 *  that holds most of what each one held. Old hub slugs turned "&" into a
 *  space ("politics-government"); both spellings are accepted. */
const OLD_SECTIONS: Record<string, string> = {
  "politics-government": "canadian-politics-and-power",
  "media-information": "mcluhan-and-media-theory",
  "public-health": "drugs-and-public-health",
  "housing-cities": "housing",
  "money-markets": "prices-and-markets",
  "climate-energy": "net-zero-finance",
  "technology-systems": "ai-directed-development",
  "method-measurement": "polling",
};
app.get("/research/:section", (c) => {
  const s = c.req.param("section").replace(/-and-/g, "-");
  const topic = OLD_SECTIONS[s];
  return c.redirect(topic ? `/topics/${topic}` : "/research", 301);
});

/** A verbatim-quote receipt from the old site: go to the passage itself. */
app.get("/q/:id", async (c) => {
  const userId = await resolveOperatorId(c.env.DB).catch(() => null);
  if (!userId) return html(renderNotFound(c.req.path, signedIn(c)), { status: 404 });
  const q = await one<{ verbatim_text: string; slug: string | null }>(
    c.env.DB,
    `SELECT q.verbatim_text, p.slug
       FROM quotes q
       JOIN nodes src ON src.id = q.source_id
       LEFT JOIN pieces p ON p.id = src.piece_id
      WHERE q.id = ? AND q.user_id = ?`,
    [c.req.param("id"), userId],
  ).catch(() => null);
  if (!q?.slug) return html(renderNotFound(c.req.path, signedIn(c)), { status: 404 });
  return c.redirect(passageHref(q.slug, q.verbatim_text), 301);
});

// ---- feeds (docs/blackbox/BACKEND.md) ----------------------------------------

// ?t=a,b narrows the main feed to topics — the Follow page's combined feed.
/** The query a combined feed was asked with, kept on its self link. */
function feedQuery(topics: string[], kinds: string[], t?: string, k?: string): string {
  const q = [...(topics.length ? [`t=${t}`] : []), ...(kinds.length ? [`k=${k}`] : [])];
  return q.length ? `?${q.join("&")}` : "";
}

app.get("/feed.xml", (c) => {
  const topics = topicsFromParam(c.req.query("t"));
  const kinds = cleanKinds((c.req.query("k") ?? "").split(","));
  const self = `${FEED_SITE}/feed.xml${feedQuery(topics, kinds, c.req.query("t"), kinds.join(","))}`;
  return new Response(rssFeed(feedItems(topics, kinds), self), {
    headers: feedHeaders("application/rss+xml; charset=utf-8", self),
  });
});

app.get("/feed.json", (c) => {
  const topics = topicsFromParam(c.req.query("t"));
  const kinds = cleanKinds((c.req.query("k") ?? "").split(","));
  const self = `${FEED_SITE}/feed.json${feedQuery(topics, kinds, c.req.query("t"), kinds.join(","))}`;
  return new Response(jsonFeed(feedItems(topics, kinds), self), {
    headers: feedHeaders("application/feed+json; charset=utf-8", self),
  });
});

app.get("/feeds/:file", (c, next) => {
  const m = /^([a-z0-9-]+)\.(xml|json)$/.exec(c.req.param("file"));
  const topics = m ? topicsFromParam(m[1]) : [];
  const topic = topics[0];
  if (!m || !topic) return next();
  const self = `${FEED_SITE}/feeds/${m[1]}.${m[2]}`;
  const title = `${topic} · Canopticon`;
  return m[2] === "xml"
    ? new Response(rssFeed(feedItems([topic]), self, title), {
        headers: feedHeaders("application/rss+xml; charset=utf-8", self),
      })
    : new Response(jsonFeed(feedItems([topic]), self, title), {
        headers: feedHeaders("application/feed+json; charset=utf-8", self),
      });
});

// /hovercards.json is gone with the hover cards (2026-11-29): the author found
// them unneeded — readers only, invisible to search, and redundant beside rows
// that already show a title and summary.

app.get(
  "/llms.txt",
  () =>
    new Response(llmsTxt(), {
      headers: {
        "content-type": "text/plain; charset=utf-8",
        "cache-control": "public, max-age=3600",
      },
    }),
);

app.get(
  "/llms-full.txt",
  () =>
    new Response(llmsFullTxt(), {
      headers: {
        "content-type": "text/plain; charset=utf-8",
        "cache-control": "public, max-age=3600",
      },
    }),
);

// ---- follow ------------------------------------------------------------------

app.get("/privacy", (c) => html(renderPrivacy({ signedIn: signedIn(c) })));
app.get("/corrections", (c) => html(renderCorrections({ signedIn: signedIn(c) })));

// ---- clips (2026-12-08, src/clips/) -------------------------------------------

/** An MP4 or JPEG from R2, with byte ranges so a video can seek. */
async function fromR2(
  bucket: R2Bucket,
  key: string,
  range: string | undefined,
  type: string,
): Promise<Response> {
  const head = await bucket.head(key);
  if (!head) return new Response("Not found", { status: 404 });
  const size = head.size;
  const m = range ? /^bytes=(\d*)-(\d*)$/.exec(range) : null;
  const base = {
    "content-type": type,
    "accept-ranges": "bytes",
    "cache-control": "public, max-age=86400",
  };
  if (m && (m[1] || m[2])) {
    let start = m[1] ? Number(m[1]) : Math.max(0, size - Number(m[2]));
    let end = m[1] && m[2] ? Number(m[2]) : size - 1;
    end = Math.min(end, size - 1);
    if (start > end)
      return new Response("", { status: 416, headers: { "content-range": `bytes */${size}` } });
    start = Math.max(0, start);
    const obj = await bucket.get(key, { range: { offset: start, length: end - start + 1 } });
    if (!obj) return new Response("Not found", { status: 404 });
    return new Response(obj.body, {
      status: 206,
      headers: {
        ...base,
        "content-range": `bytes ${start}-${end}/${size}`,
        "content-length": String(end - start + 1),
      },
    });
  }
  const obj = await bucket.get(key);
  if (!obj) return new Response("Not found", { status: 404 });
  return new Response(obj.body, { headers: { ...base, "content-length": String(size) } });
}

// Videos (2026-12-08, the author's ask: its own place in the top bar). The
// clips are its first shelf; /clips, the address they started at, comes here.
app.get("/videos", async (c) => {
  const q = (c.req.query("q") ?? "").trim().slice(0, 120);
  const found = q
    ? new Set(await (await import("../clips/data")).clipsSaying(c.env, q, 200))
    : undefined;
  return html(
    renderClips(shelfRows(), {
      signedIn: signedIn(c),
      room: c.req.query("in"),
      before: c.req.query("before"),
      q,
      found,
    }),
  );
});
// Every subject with clips, and a page for each (2026-12-26, clips/subjects.ts).
app.get("/videos/on", (c) => html(renderSubjects({ signedIn: signedIn(c) })));
app.get("/videos/on/:slug{[a-z0-9-]+}", (c, next) => {
  const s = subjectBySlug(c.req.param("slug"));
  if (s && s.slug !== c.req.param("slug")) return c.redirect(subjectHref(s), 301);
  return s ? html(renderSubject(s, { signedIn: signedIn(c) })) : next();
});
app.get("/clips", (c) => c.redirect("/videos", 301));

// Clips for AI tools and feed readers (2026-12-17, site/clip-text.ts).
const mdText = (body: string) =>
  new Response(body, {
    headers: {
      "content-type": "text/markdown; charset=utf-8",
      "cache-control": "public, max-age=300",
    },
  });
app.get("/videos.md", async (c) => {
  const ct = await import("./clip-text");
  const q = (c.req.query("q") ?? "").trim().slice(0, 200);
  const rows = ct.matchClips(await publicClips(c.env, q ? 500 : 60), q).slice(0, q ? 30 : 60);
  return mdText(ct.videosMarkdown(rows, q));
});
app.get("/said.md", async (c) => {
  const q = (c.req.query("q") ?? "").trim().slice(0, 200);
  if (!q)
    return mdText(
      "# What was said\n\nAdd ?q=<words>, and optionally &who=<name> and &in=hansard|video.\n",
    );
  const { searchSaid } = await import("../clips/said");
  const where = c.req.query("in");
  const w = where === "hansard" || where === "video" ? where : "all";
  const a = await searchSaid(c.env, q, { who: c.req.query("who") ?? "", where: w });
  return mdText((await import("./clip-text")).saidMarkdown(a, w));
});
app.get("/videos/feed.xml", async (c) => {
  const { clipsRss } = await import("./clip-text");
  return new Response(clipsRss(await publicClips(c.env, 50)), {
    headers: {
      "content-type": "application/rss+xml; charset=utf-8",
      "cache-control": "public, max-age=600",
    },
  });
});
app.get("/videos/feed.json", async (c) => {
  const { clipsJsonFeed } = await import("./clip-text");
  return new Response(JSON.stringify(clipsJsonFeed(await publicClips(c.env, 50))), {
    headers: {
      "content-type": "application/feed+json; charset=utf-8",
      "cache-control": "public, max-age=600",
      "access-control-allow-origin": "*",
    },
  });
});
// The sources' logos (site/source-logos.ts), for /videos and Admin's Sources.
app.get("/sources/logo/:file", async (c) => {
  const { SOURCE_LOGOS, logoKey } = await import("./source-logos");
  const k = logoKey(c.req.param("file").replace(/\.png$/, ""));
  const b64 = k ? SOURCE_LOGOS[k] : undefined;
  if (!b64) return c.notFound();
  const bytes = Uint8Array.from(atob(b64), (ch) => ch.charCodeAt(0));
  return new Response(bytes, {
    headers: { "content-type": "image/png", "cache-control": "public, max-age=604800" },
  });
});

// A commentary's recording and its clip's cuts, at unlisted addresses the
// cutter reads (2026-12-09): /clips/rec/<token>.mp4|webm, and
// /clips/rec/<token>/wide.mp4 and tall.mp4; the result, unlisted, at
// out.mp4 and out-v.mp4.
// The home downloader (2026-12-11, clips/homefetch.ts): the program on the
// author's computer asks for work and uploads what it fetched. Outside
// Cloudflare Access; the downloader's token is the only key.
app.get("/fetcher/agent.ps1", async () => {
  const { AGENT_PS1 } = await import("../clips/fetcher-agent");
  return new Response(AGENT_PS1, {
    headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" },
  });
});
app.get("/fetcher/uninstall.ps1", async () => {
  const { UNINSTALL_PS1 } = await import("../clips/fetcher-agent");
  return new Response(UNINSTALL_PS1, {
    headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" },
  });
});
app.get("/fetcher/install.ps1", async (c) => {
  const hf = await import("../clips/homefetch");
  const t = c.req.query("t") ?? "";
  if (!(await hf.fetcherAuthed(c.env, t))) return c.text("Not this one.", 403);
  const { installPs1 } = await import("../clips/fetcher-agent");
  return new Response(installPs1(t), {
    headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" },
  });
});
app.get("/fetcher/next", async (c) => {
  const hf = await import("../clips/homefetch");
  if (!(await hf.fetcherAuthed(c.env, c.req.header("authorization"))))
    return c.json({ error: "Not this one." }, 403);
  const job = await hf.claimNext(c.env, c.req.query("v") ?? "");
  if (!job) return c.json({ agent: hf.AGENT_VERSION });
  // A Kick list, a stream's sound or one stretch (kino.ts): the mode and,
  // for a stretch, its seconds.
  return c.json({ agent: hf.AGENT_VERSION, ...hf.jobForProgram(job) });
});
// The one program for Canopticon and Aldershot (2026-12-29,
// clips/one-downloader.ts): what is waiting, everything due for one video,
// not now, and still working.
app.post("/fetcher/:ask{work|claim|back|alive}", async (c) => {
  const hf = await import("../clips/homefetch");
  if (!(await hf.fetcherAuthed(c.env, c.req.header("authorization"))))
    return c.json({ error: "Not this one." }, 403);
  const od = await import("../clips/one-downloader");
  const b = ((await c.req.json().catch(() => null)) ?? {}) as Record<string, unknown>;
  const ask = c.req.param("ask");
  if (ask === "work") return c.json(await od.work(c.env, b));
  if (ask === "claim") return c.json(await od.claimVideo(c.env, b));
  return c.json(
    ask === "back" ? await od.giveBack(c.env, b.ids) : await od.stillAlive(c.env, b.ids),
  );
});
// What a list job read (yt-dlp's JSON for a Kick channel's streams).
app.post("/fetcher/:id{[a-f0-9]{16}}/result", async (c) => {
  const hf = await import("../clips/homefetch");
  if (!(await hf.fetcherAuthed(c.env, c.req.header("authorization"))))
    return c.json({ error: "Not this one." }, 403);
  const id = c.req.param("id");
  const r = await hf.keepResult(c.env, id, await c.req.text());
  if (r.ok) await hf.readSoon(c.env, id).catch(() => undefined);
  return c.json(r);
});
app.post("/fetcher/:id{[a-f0-9]{16}}/:step{begin|finish|fail}", async (c) => {
  const hf = await import("../clips/homefetch");
  if (!(await hf.fetcherAuthed(c.env, c.req.header("authorization"))))
    return c.json({ error: "Not this one." }, 403);
  const id = c.req.param("id");
  const step = c.req.param("step");
  const b = (await c.req.json().catch(() => ({}))) as {
    seconds?: number;
    parts?: number;
    error?: string;
  };
  if (step === "begin") return c.json(await hf.beginUpload(c.env, id));
  if (step === "finish") {
    const r = await hf.finishUpload(c.env, id, {
      ...(typeof b.seconds === "number" ? { seconds: b.seconds } : {}),
      ...(typeof b.parts === "number" ? { parts: b.parts } : {}),
    });
    // Read it now rather than at the next half-hourly check: a check of its
    // source alone, in the background (2026-12-11, the author: "why does it
    // take so long?").
    if (r.ok) await hf.readSoon(c.env, id).catch(() => undefined);
    return c.json(r);
  }
  await hf.failFetch(c.env, id, String(b.error ?? "failed"));
  return c.json({ ok: true, line: "Noted." });
});
app.put("/fetcher/:id{[a-f0-9]{16}}/part/:n{[0-9]{1,5}}", async (c) => {
  const hf = await import("../clips/homefetch");
  if (!(await hf.fetcherAuthed(c.env, c.req.header("authorization"))))
    return c.json({ error: "Not this one." }, 403);
  const body = await c.req.arrayBuffer();
  if (!body.byteLength) return c.json({ ok: false, line: "An empty part." });
  return c.json(await hf.putPart(c.env, c.req.param("id"), Number(c.req.param("n")), body));
});
// A fetched video, for the cutter, at its unlisted address.
app.get("/clips/home/:file", async (c) => {
  // A Kino stream's sound is MP3 (kino.ts, version 6 of the downloader).
  const m = /^([a-f0-9]{40})\.(mp4|mp3)$/.exec(c.req.param("file"));
  if (!m) return c.notFound();
  // The database not answering is not the same as no such file: said as not
  // found, it had failed a video that was nearly drawn (2026-12-29).
  const look = () =>
    one<{ key: string | null }>(
      c.env.DB,
      "SELECT key FROM fetch_jobs WHERE token = ? AND status = 'done'",
      [m[1]],
    );
  const j = await look().catch(async () => {
    await new Promise((r) => setTimeout(r, 1500));
    return look();
  });
  if (!j?.key) return c.notFound();
  return fromR2(
    c.env.FILES,
    j.key,
    c.req.header("range"),
    m[2] === "mp3" ? "audio/mpeg" : "video/mp4",
  );
});
// A finished montage handed over (2026-12-27, clips/montage.ts): its files in
// parts, then its picture and words. The key is the slot's own, for three
// hours; anything else is not found.
app.put("/clips/in/:id{[a-f0-9]{16}}/:file{wide|tall}/:n{[1-9][0-9]{0,2}}", async (c) => {
  const m = await import("../clips/montage");
  const id = c.req.param("id");
  const slot = await m.slotOf(c.env, id, c.req.header("x-key"));
  if (!slot || slot.read) return c.notFound();
  const body = await c.req.arrayBuffer();
  if (!body.byteLength || body.byteLength > m.PART_BYTES)
    return c.json({ ok: false, line: "A part is 20 MiB at most." }, 400);
  const file = c.req.param("file") as "wide" | "tall";
  return c.json(await m.putMontagePart(c.env, id, slot, file, Number(c.req.param("n")), body));
});
// The same key reads that montage's files back while its slot is open, so one
// that is not on the site can be checked before it is.
app.get("/clips/in/:id{[a-f0-9]{16}}/:file{wide|tall|sound}", async (c) => {
  const m = await import("../clips/montage");
  const id = c.req.param("id");
  if (!(await m.slotOf(c.env, id, c.req.header("x-key")))) return c.notFound();
  if (c.req.param("file") === "sound") {
    const { soundKey } = await import("../clips/montage-make");
    return fromR2(c.env.FILES, soundKey(id), c.req.header("range"), "audio/mpeg");
  }
  const key = `clips/${id}${c.req.param("file") === "tall" ? "-v" : ""}.mp4`;
  return fromR2(c.env.FILES, key, c.req.header("range"), "video/mp4");
});
// A line as his microphone heard it, before anything is done to it, with the same
// key: how his voice is cleaned is judged against this (2027-01-01).
app.get("/clips/in/:id{[a-f0-9]{16}}/line/:n{[0-9]{1,3}}", async (c) => {
  const id = c.req.param("id");
  if (!(await (await import("../clips/montage")).slotOf(c.env, id, c.req.header("x-key"))))
    return c.notFound();
  const { planOf, stackById } = await import("../clips/stack");
  const r = await stackById(c.env, id);
  const rec = r ? planOf(r).recs[Number(c.req.param("n"))] : null;
  if (!rec) return c.notFound();
  return fromR2(c.env.FILES, rec.key, c.req.header("range"), rec.mime);
});
app.post("/clips/in/:id{[a-f0-9]{16}}/finish", async (c) => {
  const m = await import("../clips/montage");
  const id = c.req.param("id");
  const slot = await m.slotOf(c.env, id, c.req.header("x-key"));
  if (!slot || slot.read) return c.notFound();
  const f = await c.req.formData().catch(() => null);
  const picture = f?.get("picture") as unknown as Blob | string | null;
  let meta: ReturnType<typeof m.readMeta> = null;
  try {
    meta = m.readMeta(JSON.parse(String(f?.get("meta") ?? "")));
  } catch {}
  if (!meta || !picture || typeof picture === "string")
    return c.json({ ok: false, line: "The words or the picture are missing." }, 400);
  return c.json(await m.finishMontage(c.env, id, slot, meta, await picture.arrayBuffer()));
});
app.get("/clips/rec/:file", async (c) => {
  const m = /^([a-f0-9]{48})\.(mp4|webm)$/.exec(c.req.param("file"));
  if (!m) return c.notFound();
  const rec = await one<{ rec_key: string | null; rec_mime: string | null; status: string }>(
    c.env.DB,
    "SELECT rec_key, rec_mime, status FROM clip_commentaries WHERE token = ?",
    [m[1]],
  ).catch(() => null);
  if (!rec?.rec_key || rec.status === "recording") return c.notFound();
  return fromR2(c.env.FILES, rec.rec_key, c.req.header("range"), rec.rec_mime ?? "video/mp4");
});
// A news package's soundbites, from any clip, at the package's unlisted
// address (2026-12-09): /clips/rec/<token>/clip/<id>.mp4 or <id>-v.mp4.
app.get("/clips/rec/:token/clip/:file", async (c) => {
  const token = c.req.param("token");
  const m = /^([a-f0-9]{16})(-v)?\.mp4$/.exec(c.req.param("file"));
  if (!/^[a-f0-9]{48}$/.test(token) || !m) return c.notFound();
  const rec = await one<{ kind: string | null }>(
    c.env.DB,
    "SELECT kind FROM clip_commentaries WHERE token = ?",
    [token],
  ).catch(() => null);
  if (rec?.kind !== "package" && rec?.kind !== "essay" && rec?.kind !== "stack")
    return c.notFound();
  const row = await clipById(c.env, m[1] ?? "");
  const key = m[2] ? row?.vertical_key : row?.clip_key;
  if (!key) return c.notFound();
  return fromR2(c.env.FILES, key, c.req.header("range"), "video/mp4");
});
// One drawn shot of a montage, for the join and for its page
// (clips/montage-make.ts).
app.get("/clips/mt/:token/:file", async (c) => {
  const m = /^([a-f0-9]{24}|whole|sound)\.(mp4|mp3)$/.exec(c.req.param("file"));
  const { shotFile } = await import("../clips/montage-make");
  const key =
    m?.[1] && (m[1] === "sound") === (m[2] === "mp3")
      ? await shotFile(c.env, c.req.param("token"), m[1])
      : null;
  if (!key) return c.notFound();
  return fromR2(
    c.env.FILES,
    key,
    c.req.header("range"),
    m?.[2] === "mp3" ? "audio/mpeg" : "video/mp4",
  );
});
// Each recording of a video put together from parts (clips/stack.ts).
app.get("/clips/rec/:token/rec/:file", async (c) => {
  const m = /^(\d{1,3})\.(mp4|webm|flac)$/.exec(c.req.param("file"));
  const token = c.req.param("token");
  if (!/^[a-f0-9]{48}$/.test(token) || !m) return c.notFound();
  const { recordingAt, studioKey } = await import("../clips/stack");
  const rec = await recordingAt(c.env, token, Number(m[1]));
  if (!rec) return c.notFound();
  // As a studio would have heard it (montage/studio.py).
  if (m[2] === "flac")
    return fromR2(c.env.FILES, studioKey(rec.key), c.req.header("range"), "audio/flac");
  return fromR2(c.env.FILES, rec.key, c.req.header("range"), rec.mime);
});
// A picture shown under one of his lines (clips/shows.ts).
app.get("/clips/rec/:token/pic/:part{[a-z0-9]{4,16}}", async (c) => {
  const token = c.req.param("token");
  if (!/^[a-f0-9]{48}$/.test(token)) return c.notFound();
  const { pictureAt } = await import("../clips/shows");
  const p = await pictureAt(c.env, token, c.req.param("part"));
  if (!p) return c.notFound();
  return fromR2(c.env.FILES, p.key, c.req.header("range"), p.mime);
});
app.get("/clips/rec/:token/:which", async (c) => {
  const token = c.req.param("token");
  const which = c.req.param("which");
  const ok = ["wide.mp4", "tall.mp4", "out.mp4", "out-v.mp4"];
  if (!/^[a-f0-9]{48}$/.test(token) || !ok.includes(which)) return c.notFound();
  const rec = await one<{ clip_id: string; out_id: string | null }>(
    c.env.DB,
    "SELECT clip_id, out_id FROM clip_commentaries WHERE token = ?",
    [token],
  ).catch(() => null);
  // out.mp4 and out-v.mp4: the commentary as made, before it is on the site.
  const out = which.startsWith("out");
  const row = rec ? await clipById(c.env, out ? (rec.out_id ?? "") : rec.clip_id) : null;
  const key = which === "wide.mp4" || which === "out.mp4" ? row?.clip_key : row?.vertical_key;
  if (!key) return c.notFound();
  return fromR2(c.env.FILES, key, c.req.header("range"), "video/mp4");
});

app.get("/clips/:file", async (c) => {
  const file = c.req.param("file");
  // <id>.mp4, <id>.jpg, and the vertical version <id>-v.mp4 (2026-12-08).
  const media = /^([a-f0-9]{16})(-v)?\.(mp4|jpg)$/.exec(file);
  // The close-up tests (2026-12-16): <id>-c.mp4 and <id>-ct.mp4, for the
  // author only.
  const test = /^([a-f0-9]{16})-(c|ct)\.mp4$/.exec(file);
  if (test) {
    if (!signedIn(c)) return c.notFound();
    return fromR2(c.env.FILES, `clips/${file}`, c.req.header("range"), "video/mp4");
  }
  // A clip as Markdown (2026-12-17, site/clip-text.ts), for AI tools.
  const asMd = /^([a-f0-9]{16})\.md$/.exec(file);
  const id = media ? (media[1] ?? "") : asMd ? (asMd[1] ?? "") : file;
  const row = await clipById(c.env, id);
  if (!row || !row.clip_key || (!row.public && !signedIn(c))) return c.notFound();
  if (asMd) {
    const { clipMarkdown } = await import("./clip-text");
    const { recordOf } = await import("../clips/record");
    const rec = await recordOf(c.env, row.id);
    return new Response(clipMarkdown(row, rec?.shown ? rec.record : null), {
      headers: {
        "content-type": "text/markdown; charset=utf-8",
        "cache-control": "public, max-age=300",
      },
    });
  }
  if (media) {
    const vertical = media[2] === "-v";
    if (vertical && (media[3] !== "mp4" || !row.vertical_key)) return c.notFound();
    return fromR2(
      c.env.FILES,
      vertical
        ? (row.vertical_key as string)
        : media[3] === "mp4"
          ? row.clip_key
          : row.clip_key.replace(/\.mp4$/, ".jpg"),
      c.req.header("range"),
      media[3] === "mp4" ? "video/mp4" : "image/jpeg",
    );
  }
  const factChecks = await (await import("../clips/factcheck"))
    .checksOf(c.env, row.id, true)
    .catch(() => []);
  const rec = await (await import("../clips/record")).recordOf(c.env, row.id);
  return html(
    renderClip(row, { signedIn: signedIn(c), factChecks, record: rec?.shown ? rec.record : null }),
  );
});

// A clip's page with what is behind it, before that is on the site
// (2026-12-26, clips/record.ts).
app.get("/admin/clips/:id{[a-f0-9]{16}}/preview", async (c, next) => {
  if (!signedIn(c)) return html(signIn(c.req.path), { status: 401 });
  const row = await clipById(c.env, c.req.param("id"));
  const rec = row ? await (await import("../clips/record")).recordOf(c.env, row.id) : null;
  if (!row || !rec) return next();
  const factChecks = await (await import("../clips/factcheck"))
    .checksOf(c.env, row.id, true)
    .catch(() => []);
  const { nextToRead } = await import("../clips/record");
  const { readingBar } = await import("./pages/clip-record");
  const bar = readingBar({
    id: row.id,
    shown: rec.shown,
    ...(await nextToRead(c.env, row.id)),
    done: c.req.query("done"),
  });
  return html(renderClip(row, { signedIn: true, factChecks, record: rec.record, bar }));
});

// The brand book (2026-12-10): the mark, the words and everything made.
app.get("/admin/brand", async (c) => {
  if (!signedIn(c)) return html(signIn("/admin/brand"), { status: 401 });
  const { renderBrand } = await import("./pages/brand");
  const { brandBook } = await import("./content/store");
  const { allEntries } = await import("./data");
  const clips = await publicClips(c.env, 12).catch(() => []);
  return html(
    renderBrand(brandBook(), {
      covers: allEntries().slice(0, 3),
      clips: clips
        .filter((r) => r.clip_key)
        .slice(0, 4)
        .map((r) => ({ id: r.id, headline: r.headline ?? "" })),
    }),
  );
});

// A brand file, copied to R2 on deploy from content/brand/files.
app.get("/admin/brand/files/:name", async (c) => {
  if (!signedIn(c)) return c.text("Sign in first.", 401);
  const name = c.req.param("name");
  if (!/^[\w.-]{1,120}$/.test(name)) return c.text("No such file.", 404);
  const obj = await c.env.FILES.get(`brand/${name}`);
  if (!obj) return c.text("Not uploaded yet: it goes to storage on the next deploy.", 404);
  const ext = name.split(".").pop()?.toLowerCase() ?? "";
  const type =
    ext === "svg"
      ? "image/svg+xml"
      : ext === "png"
        ? "image/png"
        : ext === "jpg" || ext === "jpeg"
          ? "image/jpeg"
          : ext === "mp4"
            ? "video/mp4"
            : ext === "webp"
              ? "image/webp"
              : "application/octet-stream";
  return new Response(obj.body, {
    headers: { "content-type": type, "cache-control": "private, max-age=3600" },
  });
});

// Settings: one list of what is set up once (pages/setup.ts).
app.get("/admin/setup", async (c) => {
  if (!signedIn(c)) return html(signIn("/admin/setup"), { status: 401 });
  const { renderSetup } = await import("./pages/setup");
  return html(renderSetup({ autopilot: await autopilotOn(c.env).catch(() => false) }));
});

// The Clips list (2026-12-26): every clip, searched, sorted and filtered, with
// a column for each place it can go (clips/board.ts, pages/clips-board.ts).
app.get("/admin/clips", async (c) => {
  if (!signedIn(c)) return html(signIn("/admin/clips"), { status: 401 });
  const B = await import("../clips/board");
  const { renderClipsBoard } = await import("./pages/clips-board");
  const { openPlaces } = await import("./pages/share-sheet");
  const { COMMENTARY_CANDIDATES } = await import("../clips/ytsrc");
  // New since you last looked (2026-12-12): the cookie keeps the previous
  // visit and the latest; the latest moves on only after 15 minutes away, so
  // the page reloading itself when a job ends keeps the marks.
  const now = new Date();
  const [prev, last] = (getCookie(c, "clips_seen") ?? "").split("|");
  const stale = !last || now.getTime() - Date.parse(last) > 15 * 60_000;
  const query = B.readQuery((k) => c.req.query(k), getCookie(c, "clips_view"));
  const reach = await clipReach(c.env);
  const open = openPlaces(reach);
  const a = {
    ...reach,
    seenBefore: stale ? last || null : prev || null,
    flash: { error: c.req.query("error"), done: c.req.query("done") },
    paused: await (await import("../clips/queue")).clippingPaused(c.env),
  };
  const res = html(
    renderClipsBoard(
      {
        ...a,
        query,
        board: await B.board(c.env, query, { talk: COMMENTARY_CANDIDATES, open }, now),
      },
      now,
    ),
  );
  const keep = (name: string, value: string) =>
    res.headers.append(
      "set-cookie",
      `${name}=${encodeURIComponent(value)}; Path=/admin/clips; Max-Age=2592000; HttpOnly; Secure; SameSite=Lax`,
    );
  if (stale) keep("clips_seen", `${last ?? ""}|${now.toISOString()}`);
  // List or pictures: the one he chose last.
  if (c.req.query("view")) keep("clips_view", query.view);
  return res;
});

/** Everywhere a clip can go now, and what is under way: what a row needs. */
async function clipReach(env: Env) {
  const [
    x,
    y1,
    y2,
    y3,
    buffer,
    networks,
    autopilot,
    jobs,
    outlets,
    line,
    places,
    shorts,
    shortFiles,
    ytAuto,
  ] = await Promise.all([
    xHandle(env),
    getSecret(env, "youtube_oauth"),
    getSecret(env, "youtube2_oauth"),
    getSecret(env, "youtube3_oauth"),
    getSecret(env, "buffer_token"),
    import("../clips/social").then((m) => m.connectedNetworks(env)),
    autopilotOn(env),
    jobsNow(env),
    import("../clips/outlets").then((m) => m.outlets(env)).catch(() => []),
    lineUp(env).catch(() => undefined),
    import("../clips/drip").then((m) => m.linePlaces(env)).catch(() => undefined),
    import("../clips/yt-plan").then((m) => m.shortVersions(env)),
    import("../clips/yt-plan").then((m) => m.shortFiles(env)),
    import("../clips/yt-plan").then((m) => m.youtubeAuto(env)).catch(() => false),
  ]);
  return {
    claude: !!claudeRoute(env),
    apify: null,
    x,
    youtube: y1.hint,
    youtube2: y2.hint,
    youtube3: y3.hint,
    buffer: !!buffer.hint,
    networks,
    autopilot,
    jobs,
    outlets,
    line,
    places,
    shorts,
    shortFiles,
    ytAuto,
  };
}

// What goes out by itself, and what the clipper is doing: a page of its own
// since 2026-12-26, where it had stood around the list.
app.get("/admin/clips/posting", async (c) => {
  if (!signedIn(c)) return html(signIn("/admin/clips/posting"), { status: 401 });
  const handle = await xHandle(c.env);
  return html(
    renderClipsPosting({
      m: await adminClips(c.env, ottawaDay()),
      claude: !!claudeRoute(c.env),
      apify: (await apifyToken(c.env))
        ? ((await getSecret(c.env, "apify_token")).hint ?? "set")
        : null,
      x: handle,
      buffer: !!(await getSecret(c.env, "buffer_token")).hint,
      youtube: (await getSecret(c.env, "youtube_oauth")).hint,
      youtube2: (await getSecret(c.env, "youtube2_oauth")).hint,
      youtube3: (await getSecret(c.env, "youtube3_oauth")).hint,
      networks: await (await import("../clips/social")).connectedNetworks(c.env),
      autopilot: await autopilotOn(c.env),
      edits: await (await import("../clips/edits-state")).editStates(c.env),
      next: await nextUp(c.env).catch(() => undefined),
      line: await lineUp(c.env).catch(() => undefined),
      jobs: await jobsNow(c.env),
      pipeline: await clipsPipeline(c.env).catch(() => undefined),
      outlets: await (await import("../clips/outlets")).outlets(c.env).catch(() => []),
      pace: await (await import("../clips/drip")).paces(c.env).catch(() => undefined),
      mainNames: await (await import("../clips/main-channel"))
        .mainNames(c.env)
        .catch(() => undefined),
      upNext: await (await import("../clips/drip")).upNext(c.env).catch(() => undefined),
      yt: (await getSecret(c.env, "youtube_oauth")).hint
        ? await (await import("../clips/yt-plan")).ytBoard(c.env).catch(() => undefined)
        : undefined,
      places: await (await import("../clips/drip")).linePlaces(c.env).catch(() => undefined),
      substack: await (async () => {
        const o = await (await import("../clips/outlets")).outlets(c.env).catch(() => []);
        if (!o.some((x) => x.id === "substack" && x.via)) return undefined;
        return (await import("../clips/substack")).substackNext(c.env).catch(() => undefined);
      })(),
      flash: { error: c.req.query("error"), done: c.req.query("done") },
    }),
  );
});

/** The Clips page's "What's happening now" panel, drawn. */
async function clipsPipeline(env: Env): Promise<import("./pages/clips-pipeline").PipelineParts> {
  const { pipelineNow } = await import("../clips/pipeline");
  const { watchHours } = await import("../clips/queue");
  const { agentStatus, agentOnline } = await import("../clips/homefetch");
  const { pipelineParts } = await import("./pages/clips-pipeline");
  const now = new Date();
  const [p, agent] = await Promise.all([
    pipelineNow(env, now, await watchHours(env)),
    agentStatus(env),
  ]);
  return pipelineParts(p, { agentOnline: agentOnline(agent), now });
}

// The close-up tests (2026-12-16): each beside the letterboxed vertical.
app.get("/admin/clips/closeups", async (c) => {
  if (!signedIn(c)) return html(signIn("/admin/clips/closeups"), { status: 401 });
  const { closeupTests } = await import("../clips/closeup");
  const { renderCloseups } = await import("./pages/clips-closeups");
  const tests = await closeupTests(c.env).catch(() => []);
  const rows = await Promise.all(
    tests.map(async (t) => ({ ...t, clip: await clipById(c.env, t.id).catch(() => null) })),
  );
  return html(renderCloseups(rows));
});

app.get("/admin/clips/week", async (c) => {
  if (!signedIn(c)) return html(signIn("/admin/clips/week"), { status: 401 });
  const { latestWeeks } = await import("../clips/week");
  const { renderWeekPage } = await import("./pages/clips-week");
  const weeks = await latestWeeks(c.env).catch(() => []);
  const withStatus = await Promise.all(
    weeks.map(async (w) => {
      const r = w.clip_id ? await clipById(c.env, w.clip_id).catch(() => null) : null;
      return { ...w, status: r?.status ?? null, substack: r?.substack_sent ?? null };
    }),
  );
  return html(
    renderWeekPage({
      weeks: withStatus,
      flash: { error: c.req.query("error"), done: c.req.query("done") },
    }),
  );
});

// The sources the clipper watches (2026-12-11): on or off, Check now, the
// last week in numbers, when it looks.
app.get("/admin/clips/sources", async (c) => {
  if (!signedIn(c)) return html(signIn("/admin/clips/sources"), { status: 401 });
  const { sourceRanking, sourcesReport, storyRadar } = await import("../clips/source-stats");
  const { sourceSettings, sourcesOff } = await import("../clips/source-state");
  const { CLIP_SOURCES } = await import("../clips/source-registry");
  const { agentStatus, agentOnline, agoWords } = await import("../clips/homefetch");
  const Q = await import("../clips/queue");
  const { all } = await import("../lib/d1");
  const { renderSourcesAdmin } = await import("./pages/clips-sources-admin");
  const today = Q.ottawaDay(new Date());
  const settings = await sourceSettings(c.env);
  const perDayOf = (k: string) =>
    settings[k]?.perDay ?? CLIP_SOURCES.find((x) => x.key === k)?.perDay;
  const [report, off, hours, agent, jobs, radar, ranking] = await Promise.all([
    sourcesReport(c.env, today),
    sourcesOff(c.env),
    Q.watchHours(c.env),
    agentStatus(c.env),
    all<{ target: string | null }>(
      c.env.DB,
      "SELECT target FROM admin_jobs WHERE kind = 'check' AND status IN ('queued', 'running')",
    ).catch(() => []),
    storyRadar(c.env, today).catch(() => []),
    sourceRanking(c.env, today, perDayOf).catch(() => []),
  ]);
  const recess = today < Q.HOUSE_RETURNS;
  return html(
    renderSourcesAdmin({
      report,
      off,
      hours,
      agent: {
        seenAt: agent.seenAt,
        online: agentOnline(agent),
        seen: agoWords(agent.seenAt),
        version: agent.version,
      },
      bars: {
        house: `Posted at ${Q.MIN_POST_SCORE} out of 10 and up; X at ${Q.X_MIN_SCORE}; YouTube at ${Q.YOUTUBE_MIN_SCORE}; a lead, posted first, at ${Q.LEAD_MIN_SCORE}.`,
        outside: `Posted at ${Q.outsideMin()} out of 10 and up (${recess ? `${Q.OUTSIDE_RECESS_SCORE} while the House is away, ${Q.OUTSIDE_MIN_SCORE} once it returns on ${Q.HOUSE_RETURNS}` : `${Q.OUTSIDE_MIN_SCORE} while the House sits`}); X at ${Q.X_MIN_SCORE}; YouTube at ${Q.YOUTUBE_MIN_SCORE}.`,
        commentary: `Posted like any clip outside the House: at ${Q.outsideMin()} out of 10 and up; X at ${Q.X_MIN_SCORE}; YouTube at ${Q.YOUTUBE_MIN_SCORE}. Each cut is marked as a commentary candidate.`,
      },
      checking: new Set(jobs.map((j) => j.target ?? "")),
      settings,
      defaultBar: (k) => (k === "house" ? Q.MIN_POST_SCORE : Q.outsideMin()),
      radar,
      ranking,
      flash: { error: c.req.query("error"), done: c.req.query("done") },
    }),
  );
});

// The event radar (2026-12-16, clips/events.ts).
app.get("/admin/clips/events", async (c) => {
  if (!signedIn(c)) return html(signIn("/admin/clips/events"), { status: 401 });
  const ev = await import("../clips/events");
  const { CLIP_SOURCES } = await import("../clips/source-registry");
  const { sourcesOff } = await import("../clips/source-state");
  const { one, all } = await import("../lib/d1");
  const { renderEventsPage } = await import("./pages/clips-events");
  const now = new Date();
  const names = Object.fromEntries(CLIP_SOURCES.map((s) => [s.key, s.name]));
  const off = await sourcesOff(c.env).catch(() => new Set<string>());
  const prepRows = await all<{ story: string; draft_id: string | null }>(
    c.env.DB,
    "SELECT story, draft_id FROM story_desk WHERE story LIKE 'event:%'",
  ).catch(() => []);
  const prep = Object.fromEntries(
    prepRows.filter((r) => r.draft_id).map((r) => [r.story.slice(6), r.draft_id as string]),
  );
  const stats: Record<string, { recordings: number; read: number; cuts: number }> = {};
  for (const e of ev.EVENTS) {
    const st = ev.stateOf(e, now);
    if (!["on", "harvest", "past"].includes(st) || ev.daysUntil(e, now) < -60) continue;
    const t = ev.eventTitleSql(e);
    if (!t) continue;
    const w = ev.windowOf(e);
    const r = await one<{ recordings: number; read: number; cuts: number }>(
      c.env.DB,
      `SELECT COUNT(*) AS recordings, SUM(CASE WHEN s.status = 'read' THEN 1 ELSE 0 END) AS read,
              (SELECT COUNT(*) FROM clip_moments m JOIN clip_sources s2 ON s2.id = m.source_id
                WHERE m.status = 'cut' AND s2.day BETWEEN ? AND ? AND ${t.where.replaceAll("s.title", "s2.title")}) AS cuts
         FROM clip_sources s WHERE s.day BETWEEN ? AND ? AND ${t.where}`,
      [w.from, w.to, ...t.args, w.from, w.to, ...t.args],
    ).catch(() => null);
    if (r) stats[e.id] = { recordings: r.recordings ?? 0, read: r.read ?? 0, cuts: r.cuts ?? 0 };
  }
  return html(
    renderEventsPage(
      {
        events: ev.EVENTS,
        names,
        off,
        prep,
        stats,
        flash: { error: c.req.query("error"), done: c.req.query("done") },
      },
      now,
    ),
  );
});

// What YouTube tells the clipper (2026-12-15, clips/yt-insights.ts).
app.get("/admin/clips/youtube", async (c) => {
  if (!signedIn(c)) return html(signIn("/admin/clips/youtube"), { status: 401 });
  const yi = await import("../clips/yt-insights");
  const { youtubeConnected } = await import("../clips/youtube");
  const { one, all } = await import("../lib/d1");
  const { renderYouTubePage } = await import("./pages/clips-youtube");
  const [connected, analytics, retention, breakouts, channels, comments, last, jobs] =
    await Promise.all([
      youtubeConnected(c.env),
      yi.analyticsGranted(c.env, 1).catch(() => null),
      yi.retentionRows(c.env).catch(() => []),
      yi.breakouts(c.env, 25).catch(() => []),
      yi.radarChannels(c.env).catch(() => []),
      yi.recentComments(c.env, 60).catch(() => []),
      one<{ at: string | null }>(c.env.DB, "SELECT MAX(checked_at) AS at FROM yt_radar").catch(
        () => null,
      ),
      all<{ id: string }>(
        c.env.DB,
        "SELECT id FROM admin_jobs WHERE kind = 'insights' AND status IN ('queued', 'running')",
      ).catch(() => []),
    ]);
  const lastRead = last?.at
    ? new Date(`${last.at.replace(" ", "T")}Z`).toLocaleString("en-CA", {
        timeZone: "America/Toronto",
        weekday: "short",
        hour: "numeric",
        minute: "2-digit",
      })
    : null;
  return html(
    renderYouTubePage({
      connected,
      // Rows read prove the permission even on a key kept before it was recorded.
      analytics: analytics ?? (retention.length ? true : null),
      retention: retention.flatMap((r) => (r.id ? [{ ...r, id: r.id }] : [])),
      breakouts,
      channels,
      comments,
      lastRead,
      reading: jobs.length > 0,
      networks: await (await import("../clips/buffer-stats")).networkWeek(c.env).catch(() => []),
      demand: await (await import("../clips/demand")).currentDemand(c.env).catch(() => []),
      searches: await (async () => {
        const t = await import("../clips/trends");
        const k = await (await import("./traffic")).gaKey(c.env);
        const last = await t.lastTrendsRead(c.env);
        return {
          trends: await t.currentTrends(c.env),
          at: last.at
            ? new Date(`${last.at.replace(" ", "T")}Z`).toLocaleString("en-CA", {
                timeZone: "America/Toronto",
                weekday: "short",
                hour: "numeric",
                minute: "2-digit",
              })
            : null,
          error: last.error,
          granted: t.trendsGranted(k),
        };
      })().catch(() => undefined),
      shadow: await (async () => {
        const sh = await import("../clips/shadow");
        const r = await sh.shadowReport(c.env);
        return { lines: r.duels.map(sh.duelWords), recorded: r.recorded };
      })().catch(() => undefined),
      titles: await (async () => {
        const t = await import("../clips/title-test");
        return t.titleWords(await t.titleReport(c.env));
      })().catch(() => undefined),
      review: await (async () => {
        const rv = await import("../clips/review");
        const running = await all<{ id: string }>(
          c.env.DB,
          "SELECT id FROM admin_jobs WHERE kind = 'review' AND status IN ('queued', 'running')",
        ).catch(() => []);
        return {
          rules: await rv.rules(c.env),
          last: await rv.lastReview(c.env),
          running: running.length > 0,
        };
      })(),
      flash: { error: c.req.query("error"), done: c.req.query("done") },
    }),
  );
});

// "Clips not on YouTube yet" was a page of its own until 2026-12-26: it is the
// list with both channels' logos pressed.
app.get("/admin/clips/uploads", (c) =>
  c.redirect("/admin/clips?sort=best&off=youtube,youtube2", 302),
);

// Where a video laid out shot by shot had a page until 2026-12-28.
app.get("/admin/productions", (c) => c.redirect(`/admin/studio${new URL(c.req.url).search}`, 302));
app.get("/admin/productions/:slug{[a-z0-9-]+}", (c) =>
  c.redirect(`/admin/studio/open/production:${c.req.param("slug")}`, 302),
);

// Speaking practice (2026-12-10, practice/practice.ts): every piece and take,
// then one step on one piece.
app.get("/admin/practice", async (c) => {
  if (!signedIn(c)) return html(signIn("/admin/practice"), { status: 401 });
  const { takesOf } = await import("../practice/practice");
  const { renderPractice } = await import("./pages/practice");
  const { allArticles, article: art } = await import("./content/store");
  const takes = await takesOf(c.env);
  const count = new Map<string, number>();
  for (const t of takes) count.set(t.plan.piece, (count.get(t.plan.piece) ?? 0) + 1);
  const pieces = allArticles()
    .filter((a) => !a.withdrawn)
    .sort((x, y) => y.date.localeCompare(x.date))
    .slice(0, 40)
    .map((a) => ({
      slug: a.slug,
      title: a.headline || a.title,
      date: a.date,
      takes: count.get(a.slug) ?? 0,
    }));
  return html(
    renderPractice({
      pieces,
      takes: takes.map((t) => {
        const a = art(t.plan.piece);
        return { ...t, title: a ? a.headline || a.title : t.plan.piece };
      }),
      flash: { error: c.req.query("error"), done: c.req.query("done") },
    }),
  );
});
app.get("/admin/practice/:slug{[a-z0-9-]{3,120}}", async (c) => {
  const slug = c.req.param("slug");
  if (!signedIn(c)) return html(signIn(`/admin/practice/${slug}`), { status: 401 });
  const { materialFor, takesOf } = await import("../practice/practice");
  const { renderPracticePiece } = await import("./pages/practice");
  const { essayFootageIds } = await import("../clips/essay");
  const { article: art } = await import("./content/store");
  const a = art(slug);
  if (!a) return c.redirect("/admin/practice?error=No%20such%20piece.", 303);
  const step = Math.min(4, Math.max(1, Number(c.req.query("step")) || 1));
  const have = new Set([1, 2, 3, 4].filter((n) => materialFor(slug, n)));
  const clips: { id: string; headline: string; src: string }[] = [];
  if (step === 4)
    for (const id of await essayFootageIds(c.env, slug).catch(() => [] as string[])) {
      const r = await clipById(c.env, id);
      if (r?.clip_key) clips.push({ id, headline: clipHeadline(r), src: `/clips/${id}.mp4` });
    }
  return html(
    renderPracticePiece({
      slug,
      title: a.headline || a.title,
      step,
      material: materialFor(slug, step),
      have,
      takes: await takesOf(c.env, slug),
      clips,
      clip: c.req.query("clip"),
      flash: { error: c.req.query("error"), done: c.req.query("done") },
    }),
  );
});

app.get("/admin/clips/essays", async (c) => {
  if (!signedIn(c)) return html(signIn("/admin/clips/essays"), { status: 401 });
  const { renderEssays, piecesFor } = await import("./pages/clips-essays");
  const { allArticles } = await import("./content/store");
  const rel = await all<{ related: string | null }>(
    c.env.DB,
    "SELECT related FROM clip_moments WHERE status = 'cut' AND clip_key IS NOT NULL AND related LIKE '%/articles/%' AND COALESCE(kind, 'clip') NOT IN ('commentary', 'package', 'essay')",
  ).catch(() => []);
  const count = new Map<string, number>();
  for (const r of rel) {
    let list: string[] = [];
    try {
      list = JSON.parse(r.related ?? "[]");
    } catch {}
    for (const route of new Set(list)) count.set(route, (count.get(route) ?? 0) + 1);
  }
  const { essayIdeas } = await import("../clips/essay-ideas");
  const ideas = await essayIdeas(c.env).catch(() => []);
  const looking = !!(await one<{ id: string }>(
    c.env.DB,
    "SELECT id FROM admin_jobs WHERE kind = 'ideas' AND status IN ('queued', 'running') LIMIT 1",
  ).catch(() => null));
  return html(
    renderEssays({
      pieces: piecesFor(allArticles(), count),
      ideas,
      looking,
      flash: { error: c.req.query("error"), done: c.req.query("done") },
    }),
  );
});

app.get("/admin/clips/essays/:cid{[a-f0-9]{16}}", async (c) =>
  signedIn(c)
    ? c.redirect(await nowAt(c.env, c.req.param("cid")), 302)
    : html(signIn(c.req.path), { status: 401 }),
);

app.get("/admin/clips/stories", async (c) => {
  if (!signedIn(c)) return html(signIn("/admin/clips/stories"), { status: 401 });
  const { deskStories } = await import("../clips/desk");
  const { renderStoryDesk } = await import("./pages/story-desk");
  const { myStories } = await import("../story/own");
  const { reportCounts, unfiled } = await import("../story/research");
  const userId = await resolveOperatorId(c.env.DB).catch(() => null);
  const [stories, mine, reports, loose] = await Promise.all([
    deskStories(c.env).catch(() => []),
    myStories(c.env, userId),
    userId ? reportCounts(c.env, userId).catch(() => new Map()) : new Map(),
    userId ? unfiled(c.env, userId).catch(() => []) : [],
  ]);
  return html(
    renderStoryDesk({
      stories,
      doors: storyDoors(
        mine,
        new Map(mine.map((s) => [s.slug, storyView(s).clips.length])),
        reports,
        loose.length,
      ),
      subjects: on("clips") ? subjectsFree(subjects()) : "",
      flash: { error: c.req.query("error"), done: c.req.query("done") },
    }),
  );
});

// One story in one place (2026-12-25, src/story/; step 4 of the plan), and the
// lists behind its rows. Reads only; Keep and the names post to /op/stories.
app.get("/admin/stories", (c) => c.redirect("/admin/clips/stories", 302));
// Starting one, and choosing which one something found is kept for.
const typedStory = (q: (k: string) => string | undefined) => {
  const t = (k: string, max: number) => (q(k) ?? "").slice(0, max);
  return {
    title: t("title", 90),
    dek: t("dek", 240),
    names: t("names", 900),
    clip: t("clip", 120),
    kind: t("kind", 10),
    ref: t("ref", 200),
    q: t("q", 200),
    in: t("in", 10),
  };
};
app.get("/admin/stories/new", async (c) => {
  if (!signedIn(c)) return html(signIn("/admin/stories/new"), { status: 401 });
  const { renderNewStory } = await import("./pages/story-start");
  return html(
    renderNewStory(
      typedStory((k) => c.req.query(k)),
      c.req.query("error"),
    ),
  );
});
// Reports from his chats that are in no project yet, each with where to put it.
app.get("/admin/stories/unfiled", async (c) => {
  if (!signedIn(c)) return html(signIn("/admin/clips/stories"), { status: 401 });
  const { unfiled } = await import("../story/research");
  const { myStories } = await import("../story/own");
  const { renderUnfiled } = await import("./pages/project-admin");
  const userId = await resolveOperatorId(c.env.DB).catch(() => null);
  const [reports, mine] = await Promise.all([
    userId ? unfiled(c.env, userId) : [],
    myStories(c.env, userId),
  ]);
  return html(
    renderUnfiled(
      reports,
      mine.filter((s) => !s.closed),
      { error: c.req.query("error"), done: c.req.query("done") },
    ),
  );
});
app.get("/admin/stories/keep", async (c) => {
  if (!signedIn(c)) return html(signIn("/admin/search"), { status: 401 });
  const { KEEPS, read } = await import("../story/store");
  const { myStories } = await import("../story/own");
  const { renderKeepFor } = await import("./pages/story-start");
  const t = typedStory((k) => c.req.query(k));
  const kind = KEEPS.find((k) => k === t.kind);
  const userId = await resolveOperatorId(c.env.DB).catch(() => null);
  const [found, stories] = await Promise.all([
    kind && t.ref ? read(c.env, kind, t.ref).catch(() => null) : null,
    myStories(c.env, userId),
  ]);
  const name = t.q.replace(/["“”]/g, "").trim();
  return html(
    renderKeepFor(
      { ...t, title: t.title || name, names: t.names || name },
      found,
      stories.filter((s) => !s.closed),
    ),
  );
});
app.get("/admin/stories/:slug{[a-z0-9-]+}", async (c, next) => {
  if (!signedIn(c)) return html(signIn("/admin/clips/stories"), { status: 401 });
  const { storyDesk } = await import("../story/view");
  const { followed, myStories } = await import("../story/own");
  const { renderStoryPage } = await import("./pages/story-admin");
  const userId = await resolveOperatorId(c.env.DB).catch(() => null);
  const story = await followed(c.env, userId, c.req.param("slug"));
  if (!story) return next();
  const desk = await storyDesk(c.env, userId, story);
  return html(
    renderStoryPage(desk, {
      connected: !!claudeRoute(c.env),
      by: narrowed((k) => c.req.query(k)),
      others: desk.filed.length
        ? (await myStories(c.env, userId)).filter((s) => !s.closed && s.slug !== story.slug)
        : [],
      show: c.req.query("show"),
      error: c.req.query("error"),
      done: c.req.query("done"),
    }),
  );
});
app.get(
  "/admin/stories/:slug{[a-z0-9-]+}/:part{kept|money|house|video|research}",
  async (c, next) => {
    if (!signedIn(c)) return html(signIn("/admin/clips/stories"), { status: 401 });
    const { storyReports } = await import("../story/view");
    const { followed } = await import("../story/own");
    const { keptMoments, paidTo, saidInHouse, saidOnVideo } = await import("../story/find");
    const { storyStore, storyWork } = await import("../story/store");
    const { inTime } = await import("../find/all");
    const { renderStoryList } = await import("./pages/story-admin");
    const userId = await resolveOperatorId(c.env.DB).catch(() => null);
    const story = await followed(c.env, userId, c.req.param("slug"));
    if (!story) return next();
    const { kept, names } = userId
      ? await storyStore(c.env, userId, story).items()
      : { kept: [], names: story.follow ?? [] };
    const one = names.filter((x) => x.name === c.req.query("name"));
    const by = one.length ? one : names;
    const part = c.req.param("part");
    const list =
      part === "money"
        ? { part, found: await inTime(paidTo(c.env, by)) }
        : part === "house"
          ? { part, found: await inTime(saidInHouse(c.env, by, "", undefined, story.from)) }
          : part === "video"
            ? { part, found: await inTime(saidOnVideo(c.env, by, "", story.from)) }
            : part === "research"
              ? {
                  part,
                  reports: storyReports(
                    story,
                    userId ? await storyWork(c.env, userId, story.slug) : [],
                  ),
                }
              : { part: "kept" as const, kept };
    return html(
      renderStoryList({
        story,
        names,
        kept,
        name: one[0]?.name ?? "",
        list: list as Parameters<typeof renderStoryList>[0]["list"],
        ...(part === "kept"
          ? {
              moments: await keptMoments(
                c.env,
                kept.filter((k) => k.kind === "video").map((k) => k.ref),
              ).catch(() => new Map()),
            }
          : {}),
        error: c.req.query("error"),
        done: c.req.query("done"),
      }),
    );
  },
);

app.get("/admin/clips/stories/brief", async (c) => {
  if (!signedIn(c)) return html(signIn("/admin/clips/stories"), { status: 401 });
  const { briefFor } = await import("../clips/desk");
  const { renderStoryBrief } = await import("./pages/story-desk");
  const story = c.req.query("story") ?? "";
  const made = await briefFor(c.env, story, "article").catch(() => null);
  if (!made)
    return c.redirect(
      "/admin/clips/stories?error=That%20story%20is%20no%20longer%20on%20the%20desk.",
      303,
    );
  return html(renderStoryBrief(made.story.story, made.brief));
});

app.get("/admin/clips/library", async (c) => {
  if (!signedIn(c)) return html(signIn("/admin/clips/library"), { status: 401 });
  const q = (c.req.query("q") ?? "").slice(0, 200);
  const inH = c.req.query("in") === "hansard";
  const name = (c.req.query("name") ?? "").slice(0, 80);
  const { hansardSize, searchHansard } = await import("../clips/hansard");
  const sizes = inH ? await hansardSize(c.env).catch(() => []) : [];
  return html(
    renderFootageLibrary({
      q,
      in: inH ? "hansard" : "video",
      name,
      hansard: inH && q ? await searchHansard(c.env, q, { name, limit: 30 }).catch(() => []) : [],
      hansardSize: sizes.length
        ? {
            sittings: sizes.reduce((n, x) => n + x.sittings, 0),
            items: sizes.reduce((n, x) => n + (x.items ?? 0), 0),
            first: sizes.map((x) => x.first).sort()[0] ?? "",
            last:
              sizes
                .map((x) => x.last)
                .sort()
                .at(-1) ?? "",
          }
        : undefined,
      hits: q && !inH ? await searchFootage(c.env, q).catch(() => []) : [],
      size: await librarySize(c.env),
      flash: { error: c.req.query("error"), done: c.req.query("done") },
    }),
  );
});

/** Where a commentary, a news package or a video essay is now: its finished
 *  video, or the editor. Each had a page of its own until 2026-12-28. */
const nowAt = async (env: Env, id: string): Promise<string> => {
  const r = await commentaryById(env, id);
  if (!r) return "/admin/studio?error=No%20such%20video.";
  if (r.kind === "stack") return `/admin/videos/${r.id}`;
  return r.status === "done" && r.out_id
    ? `/admin/clips/${r.out_id}`
    : `/admin/studio/open/${r.id}`;
};
app.get(
  "/admin/clips/:id{[a-f0-9]{16}}/:was{package|record}/:cid{[a-f0-9]{16}}/:read{read}?",
  async (c) =>
    signedIn(c)
      ? c.redirect(await nowAt(c.env, c.req.param("cid")), 302)
      : html(signIn(c.req.path), { status: 401 }),
);

app.get("/admin/clips/:id{[a-f0-9]{16}}", async (c) => {
  if (!signedIn(c)) return html(signIn(c.req.path), { status: 401 });
  const row = await clipById(c.env, c.req.param("id"));
  if (!row) return c.redirect("/admin/clips?error=No%20such%20clip.", 302);
  const handle = await xHandle(c.env);
  return html(
    renderClipAdmin(row, {
      claude: !!claudeRoute(c.env),
      apify: null,
      x: handle,
      buffer: !!(await getSecret(c.env, "buffer_token")).hint,
      youtube: (await getSecret(c.env, "youtube_oauth")).hint,
      youtube2: (await getSecret(c.env, "youtube2_oauth")).hint,
      youtube3: (await getSecret(c.env, "youtube3_oauth")).hint,
      networks: await (await import("../clips/social")).connectedNetworks(c.env),
      flash: { error: c.req.query("error"), done: c.req.query("done") },
      commentary: await commentariesOf(c.env, row.id),
      record: await (await import("../clips/record")).recordOf(c.env, row.id),
      ...(await (async () => {
        const Y = await import("../clips/yt-plan");
        return {
          shorts: await Y.shortVersions(c.env),
          shortFiles: await Y.shortFiles(c.env),
          ytAuto: await Y.youtubeAuto(c.env).catch(() => false),
          ytHeld: Y.MADE.includes(row.kind ?? "")
            ? (await Y.ytLines(c.env).catch(() => null))?.held.find((h) => h.id === row.id)?.like
            : undefined,
        };
      })()),
      story: await (async () => {
        const user = await resolveOperatorId(c.env.DB).catch(() => null);
        if (!user) return null;
        const { storiesOf } = await import("../story/store");
        const { followed } = await import("../story/own");
        const [slug] = await storiesOf(c.env, user, "clip", row.id);
        return slug ? followed(c.env, user, slug) : null;
      })().catch(() => null),
      jobs: await jobsNow(c.env),
      outlets: await (await import("../clips/outlets")).outlets(c.env).catch(() => []),
      demand: await (async () => {
        const d = await import("../clips/demand");
        const stories = await d.currentDemand(c.env);
        const m = d.clipDemand(`${row.headline ?? ""}\n${row.story ?? ""}`, stories);
        return m.story ? { title: m.story.title, vph: m.story.vph, points: m.points } : null;
      })().catch(() => null),
      search: await (async () => {
        const t = await import("../clips/trends");
        const m = t.clipSearch(
          `${row.headline ?? ""}\n${row.story ?? ""}`,
          await t.currentTrends(c.env),
        );
        return m.trend
          ? { term: m.trend.term, rank: m.trend.rank, kind: m.trend.kind, points: m.points }
          : null;
      })().catch(() => null),
      factChecks: await (async () => {
        const fc = await import("../clips/factcheck");
        return {
          key: !!(await getSecret(c.env, fc.FC_SECRET)).hint,
          checks: await fc.checksOf(c.env, row.id).catch(() => []),
          looked: await fc.lookedAt(c.env, row.id).catch(() => null),
        };
      })(),
    }),
  );
});

app.get("/follow", (c) => {
  const topic = c.req.query("topic");
  const kind = c.req.query("kind");
  return html(
    renderFollow({
      email: c.req.query("email"),
      topics: topic ? [fieldOf(topic)] : [],
      kinds: kind ? kind.split(",") : [],
      signedIn: signedIn(c),
    }),
  );
});

const EMAIL_RE = /^[^@\s]+@[^@\s.]+\.[^@\s]+$/;

/**
 * A subscription request: double opt-in, with the consent record CASL asks
 * for — when, from where, which form, which topics, and the exact sentence
 * the person was shown (computed from what they submitted, which is what the
 * page displayed). Nothing is mailed until a key AND a mailing address exist
 * (lib/email.ts); the row is kept either way, unconfirmed.
 */
app.post("/follow", async (c) => {
  const form = await c.req.formData();
  const email = String(form.get("email") ?? "")
    .trim()
    .toLowerCase();
  const known = new Set(followTopics().map((t) => t.name));
  // An old topic name (a bookmark from before the seven fields) reads as its field.
  const topics = [
    ...new Set(
      form
        .getAll("topic")
        .map((t) => fieldOf(String(t)))
        .filter((t) => known.has(t)),
    ),
  ];
  const kinds = cleanKinds(form.getAll("kind").map(String));
  if (!EMAIL_RE.test(email) || email.length > 254) {
    return html(
      renderFollow({
        email,
        topics,
        kinds,
        error: "That doesn't look like an email address.",
        signedIn: signedIn(c),
      }),
      { status: 400 },
    );
  }
  const userId = await resolveOperatorId(c.env.DB).catch(() => null);
  if (!userId) {
    return html(
      renderFollow({
        email,
        topics,
        kinds,
        error: "The mailing list isn't accepting sign-ups yet.",
        signedIn: signedIn(c),
      }),
      { status: 503 },
    );
  }
  const consent = JSON.stringify({
    at: new Date().toISOString(),
    ip: c.req.header("cf-connecting-ip") ?? "",
    source: "/follow (weekly email form)",
    topics,
    kinds,
    wording: consentWording(topics, kinds),
  });
  const existing = await one<{ id: string; confirmed: number }>(
    c.env.DB,
    "SELECT id, confirmed FROM pub_subscriptions WHERE email = ? AND thesis_id IS NULL AND unsubscribed_at IS NULL",
    [email],
  ).catch(() => null);
  let token: string | null = null;
  if (existing) {
    // A repeat: record the newer topics and consent; a confirmed subscriber
    // is not asked to confirm again.
    if (!existing.confirmed) token = crypto.randomUUID();
    await c.env.DB.prepare(
      `UPDATE pub_subscriptions SET topics = ?, kinds = ?, consent = ?${token ? ", confirmation_token = ?" : ""} WHERE id = ?`,
    )
      .bind(
        ...[
          JSON.stringify(topics),
          JSON.stringify(kinds),
          consent,
          ...(token ? [token] : []),
          existing.id,
        ],
      )
      .run();
  } else {
    token = crypto.randomUUID();
    await c.env.DB.prepare(
      `INSERT INTO pub_subscriptions (id, user_id, email, channels, unsubscribe_token, confirmation_token, topics, kinds, consent)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
      .bind(
        crypto.randomUUID(),
        userId,
        email,
        JSON.stringify(["weekly"]),
        crypto.randomUUID(),
        token,
        JSON.stringify(topics),
        JSON.stringify(kinds),
        consent,
      )
      .run();
  }
  if (token) {
    const { sendConfirmation } = await import("../lib/email");
    const sending = sendConfirmation(c.env, email, token).then(
      () => undefined,
      () => undefined,
    );
    try {
      c.executionCtx.waitUntil(sending);
    } catch {
      // No execution context (tests): the send is already in flight.
    }
  }
  return html(renderFollow({ sent: email, topics, kinds, signedIn: signedIn(c) }));
});

app.get("/ideas", (c) => html(renderIdeas({ signedIn: signedIn(c) })));

// ---- stories (2026-12-24): what the site is following ------------------------
app.get("/stories", (c) =>
  html(renderStories({ field: c.req.query("field") }, { signedIn: signedIn(c) })),
);
app.get("/stories.md", () => new Response(storiesMarkdown(), { headers: mdHeaders }));
app.get("/stories/:slug", (c, next) => {
  const raw = c.req.param("slug");
  const md = raw.endsWith(".md");
  const s = storyDef(md ? raw.slice(0, -3) : raw);
  if (!s) return next();
  // One that holds research has one page, and it is its project's.
  if (projectOf(s.slug)) return c.redirect(`/projects/${raw}`, 302);
  if (md) return new Response(storyMarkdown(s), { headers: mdHeaders });
  return html(renderStory(s, { show: c.req.query("show") }, { signedIn: signedIn(c) }));
});

// ---- projects (2026-12-30): his research, kept by what it is for -------------
app.get("/projects", (c) => html(renderProjects({ signedIn: signedIn(c) })));
app.get("/projects.md", () => new Response(projectsMarkdown(), { headers: mdHeaders }));
app.get("/projects/:slug", (c, next) => {
  const raw = c.req.param("slug");
  const md = raw.endsWith(".md");
  const p = projectOf(md ? raw.slice(0, -3) : raw);
  if (!p) return next();
  if (md) return new Response(projectMarkdown(p), { headers: mdHeaders });
  const by = narrowed((k) => c.req.query(k));
  return html(renderProject(p, by, { signedIn: signedIn(c) }));
});

app.get("/search", (c) =>
  html(
    renderSearch(
      {
        q: c.req.query("q") ?? c.req.query("find"),
        tab: c.req.query("tab"),
        topic: c.req.query("topic"),
        more: c.req.query("more"),
      },
      { signedIn: signedIn(c) },
    ),
  ),
);

// The old per-document URL. Documents live at /p/<id>.
app.get("/library/:slug", (c) => c.redirect(`/p/${encodeURIComponent(c.req.param("slug"))}`, 301));

// Built at request time for any topic with a hub. An unknown slug falls
// through, so the retired subject-search redirect still answers it.
app.get("/topics/:slug", (c, next) => {
  const slug = c.req.param("slug");
  const topic = topicBySlug(slug);
  if (topic)
    return html(
      renderTopic(topic, {
        signedIn: signedIn(c),
        query: libraryQuery((k) => c.req.query(k)),
      }),
    );
  // A topic from before the seven fields (2026-12-01): its tag's page, or its
  // field's (content/fields.json).
  const old = oldTopics().find((t) => topicSlug(t) === slug);
  if (old) return c.redirect(oldTopicHome(old) ?? `/topics/${topicSlug(fieldOf(old))}`, 301);
  return next();
});

// Tags (2026-12-01): open labels under the seven fields. Every tag has a page
// and a feed; following by email is by field.
app.get("/tags", (c) => html(renderTags({ signedIn: signedIn(c) })));
app.get("/tags/:slug", (c, next) => {
  const tag = allTags().find((t) => topicSlug(t.name) === c.req.param("slug"));
  return tag
    ? html(
        renderTopic(tag.name, {
          signedIn: signedIn(c),
          tag: true,
          query: libraryQuery((k) => c.req.query(k)),
        }),
      )
    : next();
});
app.get("/tags/:slug/feed.xml", (c, next) => {
  const tag = allTags().find((t) => topicSlug(t.name) === c.req.param("slug"));
  if (!tag) return next();
  const self = `${FEED_SITE}/tags/${topicSlug(tag.name)}/feed.xml`;
  return new Response(rssFeed(feedItems([], [], tag.name), self, `${tag.name} · Canopticon`), {
    headers: feedHeaders("application/rss+xml; charset=utf-8", self),
  });
});

// One page owns a term: the concept page that preceded the theory now sends
// its readers, and its search standing, to the theory (2026-11-23).
app.get("/concepts/self-extinguishing-maintenance", (c) =>
  c.redirect("/theories/self-extinguishing-maintenance", 301),
);

// Open questions moved from /open to /questions (2026-11-29): the address
// began with "/op", and the operator surface's sign-in caught it, so a reader
// following "Open questions" landed on the admin login. Old links follow.
app.get("/open", (c) => c.redirect(`/questions${new URL(c.req.url).search}`, 301));
app.get("/open/*", (c) => {
  const u = new URL(c.req.url);
  return c.redirect(`/questions${u.pathname.slice(5)}${u.search}`, 301);
});

app.get("/about", (c) => html(renderAbout({ signedIn: signedIn(c) })));
app.get("/checked", (c) =>
  html(
    renderChecked(
      libraryQuery((k) => c.req.query(k)),
      { signedIn: signedIn(c) },
    ),
  ),
);

// The hand-built pages: two concepts, one open problem.
for (const route of ["/concepts/cpai", "/concepts/the-overhearer", "/questions/hot-coffee-whey"]) {
  app.get(route, (c, next) => {
    const p = staticPage(route);
    return p ? html(renderStatic(p, { signedIn: signedIn(c) })) : next();
  });
}

app.get("/concepts/:id", (c, next) => {
  const t = term(c.req.param("id"));
  return t ? html(renderIdea(t, "Concept", { signedIn: signedIn(c) })) : next();
});

// Terms we use (content/glossary.json): standard terms with a page each.
app.get("/glossary", (c) => c.redirect("/lexicon#used", 301));
app.get("/glossary/:id", (c, next) => {
  const g = glossaryTerm(c.req.param("id"));
  return g ? html(renderGlossaryTerm(g, { signedIn: signedIn(c) })) : next();
});

app.get("/questions/:id", (c, next) => {
  const p = problem(c.req.param("id"));
  return p ? html(renderIdea(p, "Open problem", { signedIn: signedIn(c) })) : next();
});

// ---- documents --------------------------------------------------------------

/** A document's plain-text twin: the stored Markdown under a short
 *  front-matter block. One body, two faces (standing rule 3). */
function markdownTwin(
  d: { id: string; title: string; kind: string; topic: string; date: string; body: string },
  route: string,
  lead: string[] = [],
): Response {
  const fm = [
    "---",
    `title: ${JSON.stringify(d.title)}`,
    `kind: ${JSON.stringify(d.kind)}`,
    `topic: ${JSON.stringify(d.topic)}`,
    `date: ${JSON.stringify(d.date || "unknown")}`,
    `url: ${JSON.stringify(`https://canopticon.com${route}`)}`,
    'author: "Chris Telford"',
    'license: "CC BY 4.0"',
    "---",
    "",
  ].join("\n");
  const top = lead.length ? `${lead.join("\n")}\n` : "";
  return new Response(fm + top + d.body.replace(/^\uFEFF?\s*---\r?\n[\s\S]*?\r?\n---\s*/, ""), {
    headers: {
      "content-type": "text/markdown; charset=utf-8",
      "cache-control": "public, max-age=300",
    },
  });
}

/** An upload made after the handoff lives only in D1. It renders with the
 *  same page; it just has no library row, so no curated date label. */
async function uploadedDoc(env: Env, slug: string): Promise<DocView | null> {
  const userId = await resolveOperatorId(env.DB).catch(() => null);
  if (!userId) return null;
  const row = await one<{
    slug: string;
    title: string;
    body_md: string | null;
    published_at: string | null;
    metadata: string | null;
  }>(
    env.DB,
    `SELECT slug, title, body_md, published_at, metadata FROM pieces
      WHERE user_id = ? AND slug = ? AND publication_status IN ('published', 'canonical')
        AND ${OWN_UPLOADS_SQL}`,
    [userId, slug],
  ).catch(() => null);
  if (!row?.body_md) return null;
  let topic = "Other";
  try {
    const meta = JSON.parse(row.metadata ?? "{}") as { topic?: string; library_topic?: string };
    topic = meta.library_topic ?? meta.topic ?? "Other";
  } catch {
    // Unreadable metadata files the document under Other; the page still serves.
  }
  const date = (row.published_at ?? "").slice(0, 10);
  return {
    id: row.slug,
    title: row.title,
    kind: "Research",
    topic,
    date,
    dateLabel: date ? shortDate(date) : "",
    shelf: "",
    body: row.body_md,
    citedBy: [],
  };
}

app.get("/p/:id", async (c, next) => {
  const raw = c.req.param("id");
  if (raw.endsWith(".md")) {
    // Uploads made after the handoff too: their stored body often opens with
    // its own front matter, which the twin replaces rather than repeats.
    const d = researchDoc(raw.slice(0, -3)) ?? (await uploadedDoc(c.env, raw.slice(0, -3)));
    return d ? markdownTwin(d, `/p/${d.id}`) : next();
  }
  if (raw.endsWith(".json")) {
    // The JSON twin of a stored document; D1-only uploads keep the old model.
    const d = researchDoc(raw.slice(0, -5));
    if (!d) return next();
    return new Response(
      JSON.stringify({
        id: d.id,
        url: `https://canopticon.com/p/${d.id}`,
        title: d.title,
        kind: d.kind,
        topic: d.topic,
        date: d.date || null,
        author: "Chris Telford",
        license: "CC BY 4.0",
        markdown: d.body,
      }),
      {
        headers: {
          "content-type": "application/json; charset=utf-8",
          "cache-control": "public, max-age=300",
        },
      },
    );
  }
  const view = docViewFromStore(raw) ?? (await uploadedDoc(c.env, raw));
  if (view) {
    view.shares = sharedSources(view.id);
    const ev = evidence(shownRead(view.id));
    // The record linking itself (site/links.ts): subjects shared with other
    // documents, the concepts it names, and what others answer or measure.
    const links: InlineLink[] = [
      ...subjectLinks(view.id).map((l) => ({
        label: l.label,
        href: l.route,
        title: `Also in: ${l.title}`,
        kind: "subject" as const,
      })),
      ...conceptsNamedIn(view.body).map((t) => ({
        label: t.title,
        href: t.route,
        title: `Concept: ${t.title}`,
        kind: "concept" as const,
      })),
      ...glossaryLinks(),
    ];
    const related = { answered: answeredElsewhere(view.id), measured: measuredElsewhere(view.id) };
    if (!signedIn(c)) return html(renderDocument(view, { evidence: ev, links, related }));
    // The author sees Read it, or the read already made.
    const uid = await resolveOperatorId(c.env.DB).catch(() => null);
    const read = uid ? await d1Reads(c.env, uid).latest(view.id) : null;
    return html(
      renderDocument(view, {
        signedIn: true,
        evidence: ev,
        links,
        related,
        readIt: read?.draftId
          ? { draftId: read.draftId, when: shortDate(read.startedAt.slice(0, 10)) }
          : true,
      }),
    );
  }
  // A retired slug: documents renamed by /v1/admin/reslug keep their old
  // address as an alias, and a citation already in the world must resolve.
  const userId = await resolveOperatorId(c.env.DB).catch(() => null);
  if (userId) {
    const alias = await one<{ slug: string }>(
      c.env.DB,
      `SELECT p.slug FROM piece_slug_aliases a JOIN pieces p ON p.id = a.piece_id
        WHERE a.user_id = ? AND a.old_slug = ?`,
      [userId, raw],
    ).catch(() => null);
    if (alias?.slug && alias.slug !== raw) return c.redirect(`/p/${alias.slug}`, 301);
  }
  return html(renderNotFound(c.req.path, signedIn(c)), { status: 404 });
});

// ---- articles and papers ----------------------------------------------------

/** A hand-built paper takes its short version after the byline, before the
 *  first section (its "In short"), where renderPaper puts it. */
function withGlance(body: string, block: string): string {
  if (!block) return body;
  const by = body.indexOf('href="/about#m-author"');
  const at = by >= 0 ? body.indexOf("<section", by) : -1;
  return at >= 0 ? body.slice(0, at) + block + body.slice(at) : body;
}

app.get("/articles/:slug", async (c, next) => {
  const raw = c.req.param("slug");
  const md = raw.endsWith(".md");
  const slug = md ? raw.slice(0, -3) : raw;
  const a = article(slug);
  if (a) {
    if (md) {
      return markdownTwin(
        { id: a.slug, title: a.title, kind: a.form, topic: a.topic, date: a.date, body: a.body },
        `/articles/${a.slug}`,
        [
          ...updatesMarkdown(a),
          ...zoomMarkdown(a),
          ...glanceMarkdown(a),
          ...sequenceMarkdown(a),
          ...evidenceMarkdown(a),
          ...buildMarkdown(a),
        ],
      );
    }
    return html(renderArticle(a, { signedIn: signedIn(c) }));
  }
  // Papers moved to /papers/ (2026-11-24): the old address still lands.
  if (paper(slug)) return c.redirect(`/papers/${slug}${md ? ".md" : ""}`, 301);
  return next();
});

app.get("/papers/:slug", (c, next) => {
  const raw = c.req.param("slug");
  const md = raw.endsWith(".md");
  const slug = md ? raw.slice(0, -3) : raw;
  const p = paper(slug);
  if (p) {
    // The papers are hand-built in the prototype (term links, numbered
    // citations, the reference list, the series) and are ported as-is
    // (content/pages/paper-*.html). The Markdown stays the source for the
    // twin, the feeds and llms-full.txt.
    const built = staticPage(`/papers/${p.slug}`);
    if (built && !md) {
      // The paper opens on its photograph with its title over it (paperTop);
      // a page built some other way keeps the photograph as a figure.
      const top = paperTop(built.body, p);
      const body = withGlance(
        withSpoken(withFigures(top ?? built.body, p), spokenCards(p.slug)),
        (top ? "" : photoFigure(`/papers/${p.slug}`)) + glance(p) + buildBlock(p),
      );
      // The hand-built page carries its own JSON-LD; the citation tags Google
      // Scholar reads and the Markdown twin's address are added here.
      const head = `${citationMeta(p.title, p.date, `https://canopticon.com/papers/${p.slug}`, p.doi)}\n<link rel="alternate" type="text/markdown" href="/papers/${p.slug}.md" />`;
      return html(renderStatic({ ...built, body }, { signedIn: signedIn(c), head }));
    }
    if (md) {
      return markdownTwin(
        {
          id: p.slug,
          title: p.title,
          kind: "Paper",
          topic: p.topic ?? "",
          date: p.date,
          body: p.body,
        },
        `/papers/${p.slug}`,
        [...glanceMarkdown(p), ...buildMarkdown(p)],
      );
    }
    return html(renderPaper(p, { signedIn: signedIn(c) }));
  }
  return next();
});

// ---- lexicon ------------------------------------------------------------------
app.get("/lexicon", (c) => html(renderLexicon({ signedIn: signedIn(c) })));
app.get(
  "/lexicon.md",
  () =>
    new Response(lexiconMarkdown(), {
      headers: {
        "content-type": "text/markdown; charset=utf-8",
        "cache-control": "public, max-age=300",
      },
    }),
);

// ---- theories -----------------------------------------------------------------
app.get("/theories", (c) =>
  html(
    renderTheories(
      libraryQuery((k) => c.req.query(k)),
      { signedIn: signedIn(c) },
    ),
  ),
);
app.get(
  "/theories.md",
  () =>
    new Response(theoriesMarkdown(), {
      headers: {
        "content-type": "text/markdown; charset=utf-8",
        "cache-control": "public, max-age=300",
      },
    }),
);

app.get("/theories/:slug", (c, next) => {
  const raw = c.req.param("slug");
  const md = raw.endsWith(".md");
  const t = theory(md ? raw.slice(0, -3) : raw);
  if (!t) return next();
  if (md) {
    // One Markdown for the twin, the feeds and llms-full.txt (standing rule 3).
    return markdownTwin(
      {
        id: t.slug,
        title: t.title,
        kind: "Theory",
        topic: t.topic,
        date: t.revised ?? t.date,
        body: theoryMarkdown(t),
      },
      `/theories/${t.slug}`,
    );
  }
  return html(renderTheory(t, { signedIn: signedIn(c) }));
});

// ---- methods (2026-11-28) -------------------------------------------------------
const mdHeaders = {
  "content-type": "text/markdown; charset=utf-8",
  "cache-control": "public, max-age=300",
};
app.get("/methods", (c) =>
  html(
    renderMethods(
      libraryQuery((k) => c.req.query(k)),
      { signedIn: signedIn(c) },
    ),
  ),
);
app.get("/methods.md", () => new Response(methodsMarkdown(), { headers: mdHeaders }));
app.get("/methods/:slug", (c, next) => {
  const raw = c.req.param("slug");
  const md = raw.endsWith(".md");
  const m = method(md ? raw.slice(0, -3) : raw);
  if (!m) return next();
  if (md)
    return markdownTwin(
      {
        id: m.slug,
        title: m.title,
        kind: "Method",
        topic: "Methods",
        date: m.date,
        body: methodMarkdown(m),
      },
      `/methods/${m.slug}`,
    );
  return html(renderMethod(m, { signedIn: signedIn(c) }));
});
// The method as a Claude skill: one SKILL.md, saved into a folder of its name.
app.get("/methods/:slug/SKILL.md", (c, next) => {
  const m = method(c.req.param("slug"));
  if (!m) return next();
  return new Response(methodSkill(m), {
    headers: { ...mdHeaders, "content-disposition": 'attachment; filename="SKILL.md"' },
  });
});

// ---- news (2026-11-30): pieces on current stories ----------------------------
app.get("/news", (c) =>
  html(
    renderNews(
      libraryQuery((k) => c.req.query(k)),
      { signedIn: signedIn(c) },
    ),
  ),
);

// ---- story files (2026-12-09): one record per running story ------------------
app.get("/files", (c) => html(renderFiles({ signedIn: signedIn(c) })));
app.get("/files.md", () => new Response(filesMarkdown(), { headers: mdHeaders }));
app.get("/files/:slug", (c, next) => {
  const raw = c.req.param("slug");
  const md = raw.endsWith(".md");
  const f = storyFile(md ? raw.slice(0, -3) : raw);
  if (!f) return next();
  if (md) return new Response(fileMarkdown(f), { headers: mdHeaders });
  return html(renderFile(f, { signedIn: signedIn(c) }));
});

// ---- proposals (2026-11-30): ideas argued, some with a demo ------------------
app.get("/proposals", (c) =>
  html(
    renderProposals(
      libraryQuery((k) => c.req.query(k)),
      { signedIn: signedIn(c) },
    ),
  ),
);
app.get("/proposals.md", () => new Response(proposalsMarkdown(), { headers: mdHeaders }));
app.get(`/proposals/${TAX_DEMO_SLUG}/demo`, (c) =>
  proposal(TAX_DEMO_SLUG)
    ? html(renderTaxDemo(c.req.query(), { signedIn: signedIn(c) }))
    : c.notFound(),
);
app.get(`/proposals/${ACCOUNT_SLUG}/demo`, (c) =>
  proposal(ACCOUNT_SLUG)
    ? html(renderTaxAccount(c.req.query(), { signedIn: signedIn(c) }))
    : c.notFound(),
);
app.get(`/proposals/${CAPACITY_DEMO_SLUG}/demo`, (c) =>
  proposal(CAPACITY_DEMO_SLUG)
    ? html(renderCapacityDemo(c.req.query(), { signedIn: signedIn(c) }))
    : c.notFound(),
);
app.get(`/proposals/${SHARE_DEMO_SLUG}/demo`, (c) =>
  proposal(SHARE_DEMO_SLUG)
    ? html(renderShareDemo(c.req.query(), { signedIn: signedIn(c) }))
    : c.notFound(),
);
app.get(`/proposals/${LEVY_DEMO_SLUG}/demo`, (c) =>
  proposal(LEVY_DEMO_SLUG)
    ? html(renderLevyDemo(c.req.query(), { signedIn: signedIn(c) }))
    : c.notFound(),
);
app.get("/proposals/:slug", (c, next) => {
  const raw = c.req.param("slug");
  const md = raw.endsWith(".md");
  const p = proposal(md ? raw.slice(0, -3) : raw);
  if (!p) return next();
  if (md)
    return markdownTwin(
      {
        id: p.slug,
        title: p.title,
        kind: "Proposal",
        topic: p.topic,
        date: p.revised ?? p.date,
        body: proposalMarkdown(p),
      },
      `/proposals/${p.slug}`,
    );
  return html(renderProposal(p, { signedIn: signedIn(c) }));
});

// ---- probes (2026-11-28): ideas in progress ---------------------------------
app.get("/probes", (c) =>
  html(
    renderProbes(
      libraryQuery((k) => c.req.query(k)),
      { signedIn: signedIn(c) },
    ),
  ),
);
app.get("/probes.md", () => new Response(probesMarkdown(), { headers: mdHeaders }));
app.get("/probes/:slug", (c, next) => {
  const raw = c.req.param("slug");
  const md = raw.endsWith(".md");
  const p = probe(md ? raw.slice(0, -3) : raw);
  if (!p) return next();
  if (md)
    return markdownTwin(
      {
        id: p.slug,
        title: p.title,
        kind: p.form,
        topic: "Probes",
        date: p.date,
        body: probeMarkdown(p),
      },
      `/probes/${p.slug}`,
    );
  return html(renderProbe(p, { signedIn: signedIn(c) }));
});

// What changed between a paper's last kept version and the current one,
// word by word (pages/changes.ts).
// A table or the chart of an essay or brief, alone on a page another site can
// show in an iframe (site/embed.ts). Frameable by anyone, never indexed.
app.get("/embed/articles/:slug/:what{table-[0-9]+|chart}", (c, next) => {
  const a = article(c.req.param("slug"));
  if (!a || a.withdrawn) return next();
  const what = c.req.param("what") as EmbedWhat;
  const figure = embedFigure(articleFiguresHtml(a), what);
  if (!figure) return next();
  return new Response(renderEmbed(a, what, figure), {
    headers: {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "public, max-age=3600",
      "x-robots-tag": "noindex",
      link: `<https://canopticon.com/articles/${a.slug}>; rel="canonical"`,
    },
  });
});

// A piece's sequence on its own page (2026-12-05, pages/sequence.ts), with its
// Markdown twin and the JSON the video tool reads.
app.get("/articles/:slug/:file{sequence(\\.md|\\.json)?}", (c, next) => {
  const a = article(c.req.param("slug"));
  if (!a || a.withdrawn || !a.sequence?.length) return next();
  const file = c.req.param("file");
  if (file.endsWith(".json"))
    return new Response(`${JSON.stringify(sequenceJson(a), null, 1)}\n`, {
      headers: {
        "content-type": "application/json; charset=utf-8",
        "cache-control": "public, max-age=3600",
        "access-control-allow-origin": "*",
        link: `<https://canopticon.com/articles/${a.slug}/sequence>; rel="canonical"`,
      },
    });
  if (file.endsWith(".md"))
    return new Response(sequenceTwin(a), {
      headers: {
        "content-type": "text/markdown; charset=utf-8",
        "cache-control": "public, max-age=3600",
        link: `<https://canopticon.com/articles/${a.slug}/sequence>; rel="canonical"`,
      },
    });
  return html(renderSequence(a, { signedIn: signedIn(c) }));
});

// A table in an essay or brief, as CSV (site/datasets.ts).
app.get("/articles/:slug/:file{table-[0-9]+\\.csv}", (c, next) => {
  const a = article(c.req.param("slug"));
  const n = Number(/^table-(\d+)/.exec(c.req.param("file"))?.[1] ?? 0);
  const t = a && !a.withdrawn ? pieceTables(a.body).find((x) => x.n === n) : undefined;
  if (!a || !t) return next();
  return new Response(tableCsv(t), {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `inline; filename="${a.slug}-table-${n}.csv"`,
      "cache-control": "public, max-age=3600",
      "access-control-allow-origin": "*",
    },
  });
});

app.get("/articles/:slug/changes", (c, next) =>
  paper(c.req.param("slug")) ? c.redirect(`/papers/${c.req.param("slug")}/changes`, 301) : next(),
);
app.get("/papers/:slug/changes", (c, next) => {
  const p = paper(c.req.param("slug"));
  const kept = p ? paperVersions(p.slug) : [];
  const from = kept[kept.length - 1];
  if (!p || !from) return next();
  const to = { n: p.version ?? from.n + 1, date: p.revised ?? p.date, body: p.body };
  return html(renderChanges(p, from, to, { signedIn: signedIn(c) }));
});

// A paper's earlier versions, kept whole (content/pages/paper-<slug>-v<n>.html,
// route /papers/<slug>/v<n>): revising a paper never erases what it said.
app.get("/articles/:slug/:ver{v[0-9]+}", (c, next) =>
  paper(c.req.param("slug"))
    ? c.redirect(`/papers/${c.req.param("slug")}/${c.req.param("ver")}`, 301)
    : next(),
);
app.get("/papers/:slug/:ver{v[0-9]+}", (c, next) => {
  const built = staticPage(`/papers/${c.req.param("slug")}/${c.req.param("ver")}`);
  if (!built) return next();
  return html(renderStatic(built, { signedIn: signedIn(c) }));
});

export default app;
export { renderNotFound };
