// The clipper's buttons (2026-12-08, /admin/clips). Every action is a plain
// form POST that redirects back with what happened.

import { bufferChannels, isShort, postInput, postToChannel } from "../../clips/buffer";
import { clipById, clipTitle } from "../../clips/data";
import {
  cutMoment,
  cutNextPlanned,
  cutPlanned,
  ottawaDay,
  pickAndCut,
  planSession,
  runClipWatch,
  setPage,
  spend,
  xKeys,
} from "../../clips/watch";
import { postVideo, whoAmI } from "../../clips/x";
import { one, run } from "../../lib/d1";
import { dropSecret, getSecret, putSecret } from "../../write/stored-key";
import { operatorApp } from "./app";

const app = operatorApp();

const back = (kind: "done" | "error", msg: string, anchor = "") =>
  `/admin/clips?${kind}=${encodeURIComponent(msg.slice(0, 400))}${anchor ? `#${anchor}` : ""}`;

/** Keys are pasted on Settings (2026-12-08) and go back there. */
const toSettings = (kind: "done" | "error", msg: string) =>
  `/admin/settings?${kind}=${encodeURIComponent(msg.slice(0, 400))}`;

const idOf = async (c: { req: { parseBody(): Promise<Record<string, unknown>> } }) => {
  const b = await c.req.parseBody();
  const id = String(b.id ?? "");
  return { id: /^[a-f0-9]{16}$/.test(id) ? id : "", body: b };
};

app.post("/admin/clips/check", async (c) => {
  const r = await runClipWatch(c.env).catch((e: Error) => ({ lines: [`Failed: ${e.message}`] }));
  return c.redirect(back("done", r.lines.join(" ")), 303);
});

app.post("/admin/clips/pick", async (c) => {
  const today = ottawaDay();
  await run(c.env.DB, "DELETE FROM clip_days WHERE day = ? AND moment_id IS NULL", [today]);
  const exists = await one(c.env.DB, "SELECT day FROM clip_days WHERE day = ?", [today]);
  if (exists)
    return c.redirect(
      back("error", "Today's clip is already chosen. Cut another from the candidates below."),
      303,
    );
  const r = await pickAndCut(c.env, today);
  return c.redirect(
    back(r.ok ? "done" : "error", r.lines.join(" "), r.id ? `c-${r.id}` : undefined),
    303,
  );
});

// The editor, by hand: plan the newest Question Period read (again, for the
// cuts not made yet), and cut planned cuts.
app.post("/admin/clips/plan", async (c) => {
  const s = await one<{ id: string }>(
    c.env.DB,
    "SELECT id FROM clip_sources WHERE status = 'read' AND title LIKE 'Question Period%' ORDER BY read_at DESC LIMIT 1",
  );
  if (!s) return c.redirect(back("error", "No Question Period has been read yet."), 303);
  const r = await planSession(c.env, s.id, fetch, { force: true }).catch((e: Error) => ({
    ok: false,
    lines: [e.message],
  }));
  return c.redirect(back(r.ok ? "done" : "error", r.lines.join(" ")), 303);
});

app.post("/admin/clips/cut-planned", async (c) => {
  const { id } = await idOf(c);
  if (id) {
    const r = await cutPlanned(c.env, id);
    return c.redirect(back(r.ok ? "done" : "error", r.line, `c-${id}`), 303);
  }
  const r = await cutNextPlanned(c.env, 3);
  return c.redirect(back("done", r.lines.join(" ") || "Nothing planned to cut."), 303);
});

app.post("/admin/clips/choose", async (c) => {
  const { id } = await idOf(c);
  if (!id) return c.redirect(back("error", "No such moment."), 303);
  await run(
    c.env.DB,
    "UPDATE clip_moments SET status = 'chosen', post = COALESCE(post, quote), updated_at = CURRENT_TIMESTAMP WHERE id = ?",
    [id],
  );
  const cut = await cutMoment(c.env, id);
  return c.redirect(back(cut.ok ? "done" : "error", cut.line, `c-${id}`), 303);
});

app.post("/admin/clips/recut", async (c) => {
  const { id, body } = await idOf(c);
  if (!id) return c.redirect(back("error", "No such clip."), 303);
  const from = Number(body.from) || 0;
  const to = Number(body.to) || 0;
  // A planned cut moves its first start and last end in the cut itself.
  const planned = await one<{ segments: string | null }>(
    c.env.DB,
    "SELECT segments FROM clip_moments WHERE id = ?",
    [id],
  );
  if (planned?.segments) {
    const r = await cutPlanned(c.env, id, fetch, { from, to });
    return c.redirect(back(r.ok ? "done" : "error", r.line, `c-${id}`), 303);
  }
  await run(
    c.env.DB,
    "UPDATE clip_moments SET start_s = start_s + ?, end_s = end_s + ? WHERE id = ?",
    [from, to, id],
  );
  const cut = await cutMoment(c.env, id);
  return c.redirect(back(cut.ok ? "done" : "error", cut.line, `c-${id}`), 303);
});

app.post("/admin/clips/save", async (c) => {
  const { id, body } = await idOf(c);
  const text = String(body.text ?? "")
    .trim()
    .slice(0, 1000);
  if (!id || !text) return c.redirect(back("error", "Nothing to save."), 303);
  await run(
    c.env.DB,
    "UPDATE clip_moments SET post = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
    [text, id],
  );
  return c.redirect(back("done", "Saved the post.", `c-${id}`), 303);
});

// The clip's page: headline, dek, background, what happens next, and a name
// for each speaker the captions give only as a role ("role = name" a line).
app.post("/admin/clips/page", async (c) => {
  const { id, body } = await idOf(c);
  if (!id) return c.redirect(back("error", "No such clip."), 303);
  const str = (k: string) => String(body[k] ?? "");
  const names = Object.fromEntries(
    str("names")
      .split("\n")
      .map((l) => l.split(" = "))
      .filter((x) => x.length === 2 && x[0]?.trim())
      .map(([k, v]) => [String(k).trim(), String(v).trim()]),
  );
  const r = await setPage(c.env, id, {
    headline: str("headline"),
    dek: str("dek"),
    background: str("background"),
    next: str("next"),
    names,
  });
  return c.redirect(
    back(r.ok ? "done" : "error", r.ok ? "Saved the page." : r.line, `c-${id}`),
    303,
  );
});

// The vertical version to every short-video account connected in Buffer.
app.post("/admin/clips/shorts", async (c) => {
  const { id } = await idOf(c);
  const r = id ? await clipById(c.env, id) : null;
  if (!r?.vertical_key) return c.redirect(back("error", "That clip has no vertical version."), 303);
  if (!r.public) return c.redirect(back("error", "Put the clip on the site first."), 303);
  const token = (await getSecret(c.env, "buffer_token")).value;
  if (!token) return c.redirect(back("error", "Buffer is not connected."), 303);
  const list = await bufferChannels(token);
  if (!list.ok) return c.redirect(back("error", `Buffer: ${list.reason}`, `c-${id}`), 303);
  const shorts = list.channels.filter(isShort);
  if (!shorts.length)
    return c.redirect(
      back("error", "No TikTok, YouTube or Instagram account in Buffer.", `c-${id}`),
      303,
    );
  const url = `https://canopticon.com/clips/${id}-v.mp4`;
  const text = (r.post ?? r.quote ?? "").trim();
  const title = r.headline?.trim() || clipTitle(r);
  const sent: Array<{ service: string; name: string; id: string }> = [];
  const failed: string[] = [];
  for (const ch of shorts) {
    const res = await postToChannel(token, postInput(ch, text, url, title));
    if (res.ok) sent.push({ service: ch.service, name: ch.name, id: res.id });
    else failed.push(`${ch.service}: ${res.reason}`);
  }
  if (sent.length)
    await run(c.env.DB, "UPDATE clip_moments SET buffer_sent = ? WHERE id = ?", [
      JSON.stringify(sent),
      id,
    ]);
  const msg =
    `${sent.length ? `Sent to ${sent.map((s) => s.service).join(", ")}.` : ""}${failed.length ? ` Failed: ${failed.join("; ")}` : ""}`.trim();
  return c.redirect(back(sent.length ? "done" : "error", msg, `c-${id}`), 303);
});

app.post("/admin/clips/post", async (c) => {
  const { id, body } = await idOf(c);
  const r = id ? await clipById(c.env, id) : null;
  if (!r?.clip_key) return c.redirect(back("error", "That clip has no video yet."), 303);
  if (r.x_id) return c.redirect(back("error", "That clip is already on X."), 303);
  const keys = await xKeys(c.env);
  if (!keys) return c.redirect(back("error", "X is not connected."), 303);
  const text = String(body.text ?? r.post ?? "").trim();
  if (text) await run(c.env.DB, "UPDATE clip_moments SET post = ? WHERE id = ?", [text, id]);
  const mp4 = await c.env.FILES.get(r.clip_key);
  if (!mp4) return c.redirect(back("error", "The video file is missing."), 303);
  const res = await postVideo(keys, await mp4.arrayBuffer(), text || clipTitle(r));
  if (!res.ok) return c.redirect(back("error", `X: ${res.reason}`, `c-${id}`), 303);
  await spend(c.env, "x-post", 1.5);
  await run(
    c.env.DB,
    "UPDATE clip_moments SET x_id = ?, x_url = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
    [res.id, res.url, id],
  );
  return c.redirect(back("done", "Posted to X.", `c-${id}`), 303);
});

for (const [path, sql, msg] of [
  ["hide", "UPDATE clip_moments SET public = 0 WHERE id = ?", "Taken off the site."],
  [
    "show",
    "UPDATE clip_moments SET public = 1 WHERE id = ? AND clip_key IS NOT NULL",
    "Put on the site.",
  ],
  [
    "dismiss",
    "UPDATE clip_moments SET status = 'dismissed', public = 0 WHERE id = ?",
    "Dismissed.",
  ],
] as const) {
  app.post(`/admin/clips/${path}`, async (c) => {
    const { id } = await idOf(c);
    if (id) await run(c.env.DB, sql, [id]);
    return c.redirect(back("done", msg), 303);
  });
}

app.post("/admin/clips/keys/apify", async (c) => {
  const b = await c.req.parseBody();
  const token = String(b.token ?? "").trim();
  if (!token) return c.redirect(toSettings("error", "Paste the token."), 303);
  const test = await fetch(
    `https://api.apify.com/v2/users/me?token=${encodeURIComponent(token)}`,
  ).catch(() => null);
  if (!test?.ok)
    return c.redirect(
      toSettings("error", `Apify did not accept that token (${test?.status ?? "no answer"}).`),
      303,
    );
  const saved = await putSecret(c.env, "apify_token", token, token.slice(-4));
  return c.redirect(
    saved.ok ? toSettings("done", "Apify is connected.") : toSettings("error", saved.reason),
    303,
  );
});

app.post("/admin/clips/keys/x", async (c) => {
  const b = await c.req.parseBody();
  const keys = {
    apiKey: String(b.apiKey ?? "").trim(),
    apiSecret: String(b.apiSecret ?? "").trim(),
    token: String(b.token ?? "").trim(),
    tokenSecret: String(b.tokenSecret ?? "").trim(),
  };
  if (!keys.apiKey || !keys.apiSecret || !keys.token || !keys.tokenSecret)
    return c.redirect(toSettings("error", "All four keys are needed."), 303);
  const who = await whoAmI(keys);
  if (!who.ok) return c.redirect(toSettings("error", who.reason), 303);
  const saved = await putSecret(c.env, "x_keys", JSON.stringify(keys), `@${who.handle}`);
  return c.redirect(
    saved.ok
      ? toSettings("done", `X is connected as @${who.handle}.`)
      : toSettings("error", saved.reason),
    303,
  );
});

// Buffer (2026-12-08): the key is tested by listing the account's channels.
app.post("/admin/clips/keys/buffer", async (c) => {
  const b = await c.req.parseBody();
  const token = String(b.token ?? "").trim();
  if (!token) return c.redirect(toSettings("error", "Paste the key."), 303);
  const test = await bufferChannels(token);
  if (!test.ok) return c.redirect(toSettings("error", `Buffer: ${test.reason}`), 303);
  const shorts = test.channels.filter(isShort);
  const saved = await putSecret(
    c.env,
    "buffer_token",
    token,
    shorts.map((s) => `${s.service}:${s.name}`).join(", ") || token.slice(-4),
  );
  return c.redirect(
    saved.ok
      ? toSettings(
          "done",
          `Buffer is connected${shorts.length ? `: ${shorts.map((s) => s.service).join(", ")}` : ", but no TikTok, YouTube or Instagram account is connected in Buffer yet"}.`,
        )
      : toSettings("error", saved.reason),
    303,
  );
});

app.post("/admin/clips/keys/drop", async (c) => {
  const b = await c.req.parseBody();
  const name = String(b.name ?? "");
  if (name === "apify_token" || name === "x_keys" || name === "buffer_token")
    await dropSecret(c.env, name);
  return c.redirect(toSettings("done", "Removed."), 303);
});

export default app;
