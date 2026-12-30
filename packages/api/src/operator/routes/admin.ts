// Admin's buttons (site/pages/admin.ts). docs/blackbox/README.md §Desk:
// "Nothing publishes without Publish." Every action is a plain form POST,
// scoped to the operator's own uploads (OWN_UPLOADS_SQL), and every one has
// an undo except Remove, which says what it does.

import { OWN_UPLOADS_SQL } from "../../admin/runtime";
import { purgeTypedGraphForPiece } from "../../graph/lib/digestion-typed";
import { one, run } from "../../lib/d1";
import { sendDigests } from "../../lib/email";
import { pingIndexNow } from "../../lib/indexnow";
import { isSortedAs } from "../../lib/sort-upload";
import { resolveOperatorId } from "../../public/data";
import { fieldOf } from "../../site/content/store";
import { hubTopics } from "../../site/data";
import { SITE, digestHtml, digestSubject, digestText, subscriberLinks } from "../../site/digest";
import { digestModel, perReader } from "../../site/digest-data";
import { cardPath, html } from "../../site/layout";
import { renderClaude } from "../../site/pages/claude";
import { sharePieces, withoutLink } from "../../site/share";
import {
  connectBluesky,
  connectMastodon,
  disconnect,
  isChannel,
  post,
} from "../../site/share-accounts";
import { openPieces, shareModel } from "../../site/share-data";
import { invalidateUploads } from "../../site/uploads";
import { testClaude } from "../../write/connection";
import { forgetStoredKey, saveStoredKey } from "../../write/stored-key";
import { operatorApp } from "./app";
import { createAndExtract, mimeForName } from "./upload";

const app = operatorApp();

// Desk actions land back on Writing, where their cards are (2026-12-08).
const back = (msg: string) => `/admin/uploads?done=${encodeURIComponent(msg)}`;
const fail = (msg: string) => `/admin/uploads?error=${encodeURIComponent(msg)}`;

interface Owned {
  id: string;
  slug: string;
  title: string;
  publication_status: string;
  published_at: string | null;
}

async function owned(db: D1Database, userId: string, id: string): Promise<Owned | null> {
  return one<Owned>(
    db,
    `SELECT id, slug, title, publication_status, published_at FROM pieces
      WHERE id = ? AND user_id = ? AND ${OWN_UPLOADS_SQL}`,
    [id, userId],
  ).catch(() => null);
}

/** The card's own choices — how it is read, and the topic it files under. */
async function choices(c: { req: { formData(): Promise<FormData> } }): Promise<{
  sortedAs: string | null;
  topic: string | null;
}> {
  const form = await c.req.formData().catch(() => new FormData());
  const s = String(form.get("sorted_as") ?? "");
  const t = String(form.get("topic") ?? "");
  return {
    sortedAs: isSortedAs(s) ? s : null,
    // Only a topic the site has a hub for; anything else files under Other.
    // An old topic name (a form open from before the seven fields) reads as its field.
    topic: hubTopics().some((h) => h.name === fieldOf(t)) ? fieldOf(t) : null,
  };
}

async function setStatus(
  db: D1Database,
  id: string,
  status: string,
  extra: { sortedAs?: string | null; topic?: string | null } = {},
): Promise<void> {
  const sets = ["'$.admin_status', ?"];
  const args: unknown[] = [status];
  if (extra.sortedAs) {
    sets.push("'$.sorted_as', ?", "'$.sorted_why', ?");
    args.push(extra.sortedAs, "was set by you");
  }
  if (extra.topic) {
    sets.push("'$.library_topic', ?");
    args.push(extra.topic);
  }
  await run(
    db,
    `UPDATE pieces SET metadata = json_set(COALESCE(metadata, '{}'), ${sets.join(", ")}) WHERE id = ?`,
    [...args, id],
  );
}

/** What Publish does to one document. Also behind POST /v1/admin/reports/publish. */
export async function publishPiece(
  db: D1Database,
  id: string,
  pick: { sortedAs?: string | null; topic?: string | null } = {},
): Promise<void> {
  await run(
    db,
    // A report from the inbox (admin/reports.ts) is dated the day it was made.
    `UPDATE pieces SET publication_status = 'published',
            published_at = COALESCE(published_at, json_extract(metadata, '$.report_date'), ?)
      WHERE id = ?`,
    [new Date().toISOString(), id],
  );
  await setStatus(db, id, "published", pick);
}

app.post("/admin/:id/publish", async (c) => {
  const userId = await resolveOperatorId(c.env.DB);
  if (!userId) return c.redirect(fail("No operator user"));
  const p = await owned(c.env.DB, userId, c.req.param("id"));
  if (!p) return c.redirect(fail("That document is not in Admin"));
  await publishPiece(c.env.DB, p.id, await choices(c));
  // The old processing pipeline is retired (2026-12-08): nothing ran it
  // unless Admin stayed open, and its model calls had been failing. The
  // engines still hear of the new page.
  invalidateUploads();
  const ping = pingIndexNow(c.env, [`/p/${p.slug}`, "/library", "/sitemap.xml"]).catch(() => {});
  try {
    c.executionCtx.waitUntil(ping);
  } catch {
    // No execution context (tests): the ping is already running.
  }
  return c.redirect(back(`Published “${p.title}”.`));
});

app.post("/admin/:id/private", async (c) => {
  const userId = await resolveOperatorId(c.env.DB);
  if (!userId) return c.redirect(fail("No operator user"));
  const p = await owned(c.env.DB, userId, c.req.param("id"));
  if (!p) return c.redirect(fail("That document is not in Admin"));
  await setStatus(c.env.DB, p.id, "private", await choices(c));
  return c.redirect(back(`Kept “${p.title}” private.`));
});

app.post("/admin/:id/undo", async (c) => {
  const userId = await resolveOperatorId(c.env.DB);
  if (!userId) return c.redirect(fail("No operator user"));
  const p = await owned(c.env.DB, userId, c.req.param("id"));
  if (!p) return c.redirect(fail("That document is not in Admin"));
  await setStatus(c.env.DB, p.id, "waiting");
  return c.redirect(back(`“${p.title}” is waiting again.`));
});

app.post("/admin/:id/unpublish", async (c) => {
  const userId = await resolveOperatorId(c.env.DB);
  if (!userId) return c.redirect(fail("No operator user"));
  const p = await owned(c.env.DB, userId, c.req.param("id"));
  if (!p) return c.redirect(fail("That document is not in Admin"));
  await run(c.env.DB, "UPDATE pieces SET publication_status = 'working-material' WHERE id = ?", [
    p.id,
  ]);
  await setStatus(c.env.DB, p.id, "waiting");
  invalidateUploads();
  return c.redirect(back(`“${p.title}” is off the site and waiting again.`));
});

// Remove: the graph first (nodes carry no foreign key to pieces, so deleting
// the piece alone would leave its quotes unmoored — CLAUDE.md), then the row.
app.post("/admin/:id/remove", async (c) => {
  const userId = await resolveOperatorId(c.env.DB);
  if (!userId) return c.redirect(fail("No operator user"));
  const p = await owned(c.env.DB, userId, c.req.param("id"));
  if (!p) return c.redirect(fail("That document is not in Admin"));
  await purgeTypedGraphForPiece(c.env, userId, p.id);
  await run(c.env.DB, "DELETE FROM pieces WHERE id = ? AND user_id = ?", [p.id, userId]);
  invalidateUploads();
  return c.redirect(back(`Removed “${p.title}”.`));
});

// Take a line off Home's "Needs you", or put it back (site/needs.ts).
app.post("/home/aside", async (c) => {
  const b = await c.req.parseBody();
  const key = String(b.key ?? "").slice(0, 300);
  const days = Math.min(365, Math.max(0, Number(b.days) || 0));
  if (key) await (await import("../../site/needs")).setAside(c.env, key, days);
  return c.redirect("/admin", 303);
});

// Paste a link: fetch the file once, then the same door as a dropped file.
const MAX_LINK_BYTES = 20 * 1024 * 1024;
app.post("/admin/link", async (c) => {
  const userId = await resolveOperatorId(c.env.DB);
  if (!userId) return c.redirect(fail("No operator user"));
  const form = await c.req.formData();
  let url: URL;
  try {
    url = new URL(String(form.get("url") ?? ""));
    if (url.protocol !== "https:" && url.protocol !== "http:") throw new Error("scheme");
  } catch {
    return c.redirect(fail("That is not a web address."));
  }
  const res = await fetch(url.toString(), { redirect: "follow" }).catch(() => null);
  if (!res?.ok)
    return c.redirect(fail(`Could not fetch ${url.hostname} (${res?.status ?? "no answer"}).`));
  const bytes = new Uint8Array(await res.arrayBuffer());
  if (bytes.length > MAX_LINK_BYTES) return c.redirect(fail("That file is over 20 MB."));
  const type = (res.headers.get("content-type") ?? "").split(";")[0]?.trim() ?? "";
  const last = decodeURIComponent(url.pathname.split("/").pop() || url.hostname);
  let name = /\.[a-z0-9]{2,5}$/i.test(last) ? last : `${last}.txt`;
  let body: Uint8Array = bytes;
  if (type === "text/html") {
    // A web page: keep its text, not its markup.
    const text = new TextDecoder()
      .decode(bytes)
      .replace(/<(script|style|nav|footer|header)[\s\S]*?<\/\1>/gi, "")
      .replace(/<\/(p|div|h[1-6]|li|br|tr)>/gi, "\n\n")
      .replace(/<[^>]+>/g, "")
      .replace(/&nbsp;/g, " ")
      .replace(/&amp;/g, "&")
      .replace(/\n{3,}/g, "\n\n")
      .trim();
    body = new TextEncoder().encode(`Source: ${url.toString()}\n\n${text}`);
    name = `${name.replace(/\.[a-z0-9]{2,5}$/i, "")}.md`;
  }
  const p = await createAndExtract(
    c.env,
    userId,
    body,
    name,
    type === "text/html" ? "text/markdown" : type || mimeForName(name),
    body.length,
    {
      hold: true,
      extraMetadata: { source_url: url.toString() },
    },
  );
  return c.redirect(
    p.duplicate
      ? "/admin/uploads?dedup=1"
      : `/admin/uploads?uploaded=${encodeURIComponent(p.pieceId)}`,
  );
});

// "Test the connection" on /admin/claude: one small call, the way the
// workspace makes them, and the page again with what came back.
// The weekly email (2026-12-01). Pressed from /admin/digest after looking at
// the preview; nothing sends on a schedule (standing rule 4). Confirmed
// readers only, each sent only the pieces their picks select; the send is
// recorded with the pieces it carried, so the next email never repeats one.
app.post("/admin/digest/send", async (c) => {
  const userId = await resolveOperatorId(c.env.DB).catch(() => null);
  if (!userId) return c.redirect("/admin?error=No+operator", 303);
  const m = await digestModel(c.env, userId);
  if (m.blocked) {
    return c.redirect(`/admin?error=${encodeURIComponent(`Not sent: ${m.blocked}`)}`, 303);
  }
  const readers = perReader(m);
  if (!readers.length) return c.redirect("/admin?done=Nothing+to+send+this+week", 303);
  const messages = readers.map(({ sub, items }) => {
    const links = subscriberLinks(sub.email, sub.unsubscribeToken);
    return {
      to: sub.email,
      subject: digestSubject(items),
      text: digestText(items, links),
      html: digestHtml(items, links),
      unsubscribe: links.unsubscribe,
    };
  });
  const res = await sendDigests(c.env, messages);
  if (res.sent) {
    await c.env.DB.prepare(
      "INSERT INTO digest_sends (id, urls, recipients, sent, failed, note) VALUES (?, ?, ?, ?, ?, ?)",
    )
      .bind(
        crypto.randomUUID(),
        JSON.stringify(m.items.map((i) => i.url)),
        messages.length,
        res.sent,
        res.failed,
        res.reasons.join(" | ") || null,
      )
      .run();
  }
  const msg = res.failed
    ? `Sent ${res.sent} of ${messages.length}. ${res.reasons[0] ?? ""}`
    : `Sent this week's email to ${res.sent} ${res.sent === 1 ? "reader" : "readers"}.`;
  return c.redirect(`/admin?${res.sent ? "done" : "error"}=${encodeURIComponent(msg)}`, 303);
});

app.post("/admin/claude-test", async (c) => html(renderClaude(c.env, await testClaude(c.env))));

// The Anthropic key, pasted on /admin/claude: saved encrypted, then tested at
// once. A key Anthropic refuses is not kept. The key never comes back to any
// page; the page shows its last four characters.
app.post("/admin/claude-key", async (c) => {
  const form = (await c.req.parseBody().catch(() => ({}))) as Record<string, unknown>;
  const saved = await saveStoredKey(c.env, typeof form.key === "string" ? form.key : "");
  if (!saved.ok) return c.redirect(`/admin/claude?error=${encodeURIComponent(saved.reason)}`, 303);
  const test = await testClaude(c.env);
  if (!test.ok && /^(401|403)\b/.test(test.error)) {
    await forgetStoredKey(c.env);
    return c.redirect(
      `/admin/claude?error=${encodeURIComponent(`Anthropic refused that key (${test.error}). It was not kept.`)}`,
      303,
    );
  }
  return html(renderClaude(c.env, test, { done: "Key saved." }));
});

app.post("/admin/claude-key/forget", async (c) => {
  await forgetStoredKey(c.env);
  return c.redirect(
    `/admin/claude?done=${encodeURIComponent("The pasted key is forgotten.")}`,
    303,
  );
});

// ---- Send it out (2026-12-03, a piece's page under /admin/published) ---------------------------------
// Connect an account by pasting its key (tested at once, stored encrypted,
// never shown again), post a piece to it, and mark a piece as sent. Every
// post is made by a button; nothing posts on a schedule (standing rule 4).

/** Back to the piece it was pressed on, or the list of what is not sent. */
const backToShare = (kind: "done" | "error", msg: string, route = "") =>
  `/admin/published${route ? `/piece?at=${encodeURIComponent(route)}&` : "?show=unsent&"}${kind}=${encodeURIComponent(msg)}`;
// Accounts are connected on Settings (2026-12-08) and go back there.
const toSettings = (kind: "done" | "error", msg: string) =>
  `/admin/settings?${kind}=${encodeURIComponent(msg)}`;
const field = (form: Record<string, unknown>, name: string) =>
  typeof form[name] === "string" ? (form[name] as string) : "";

app.post("/admin/share/connect", async (c) => {
  const form = (await c.req.parseBody().catch(() => ({}))) as Record<string, unknown>;
  const channel = field(form, "channel");
  if (!isChannel(channel)) return c.redirect(toSettings("error", "Unknown account."), 303);
  const res =
    channel === "bluesky"
      ? await connectBluesky(c.env, field(form, "a"), field(form, "b"))
      : await connectMastodon(c.env, field(form, "a"), field(form, "b"));
  return c.redirect(
    res.ok ? toSettings("done", `Connected as ${res.as}.`) : toSettings("error", res.reason),
    303,
  );
});

app.post("/admin/share/disconnect", async (c) => {
  const form = (await c.req.parseBody().catch(() => ({}))) as Record<string, unknown>;
  const channel = field(form, "channel");
  if (isChannel(channel)) await disconnect(c.env, channel);
  return c.redirect(toSettings("done", "Disconnected. The key is forgotten."), 303);
});

app.post("/admin/share/post", async (c) => {
  const form = (await c.req.parseBody().catch(() => ({}))) as Record<string, unknown>;
  const route = field(form, "route");
  const channel = field(form, "channel");
  const piece = sharePieces().find((p) => p.route === route);
  if (!piece || !isChannel(channel))
    return c.redirect(backToShare("error", "That piece or account is not known."), 303);
  const typed = field(form, "text").replace(/\r\n/g, "\n");
  const res = await post(c.env, channel, {
    // On Bluesky the piece's link rides in the card under the post.
    text: channel === "bluesky" ? withoutLink(typed, piece.url) : typed,
    url: piece.url,
    title: piece.title,
    description: piece.sentence,
    cardUrl: `${SITE}${cardPath(piece.route)}`,
  });
  if (!res.ok) return c.redirect(backToShare("error", res.reason, route), 303);
  await run(c.env.DB, "INSERT INTO share_sends (id, route, channel, url) VALUES (?, ?, ?, ?)", [
    crypto.randomUUID(),
    route,
    channel,
    res.url,
  ]).catch(() => undefined);
  return c.redirect(backToShare("done", `Posted as ${res.as}: ${res.url}`, route), 303);
});

app.post("/admin/share/done", async (c) => {
  const form = (await c.req.parseBody().catch(() => ({}))) as Record<string, unknown>;
  const route = field(form, "route");
  if (sharePieces().some((p) => p.route === route))
    await run(c.env.DB, "INSERT INTO share_sends (id, route, channel) VALUES (?, ?, 'done')", [
      crypto.randomUUID(),
      route,
    ]).catch(() => undefined);
  return c.redirect(backToShare("done", "Marked as sent.", route), 303);
});

// Clears a backlog: every new piece still listed is folded under Marked as
// sent (each can be put back).
app.post("/admin/share/done-all", async (c) => {
  const open = openPieces(await shareModel(c.env));
  if (open.length)
    await c.env.DB.batch(
      open.map((p) =>
        c.env.DB.prepare("INSERT INTO share_sends (id, route, channel) VALUES (?, ?, 'done')").bind(
          crypto.randomUUID(),
          p.route,
        ),
      ),
    ).catch(() => undefined);
  return c.redirect(
    backToShare("done", `Marked ${open.length} ${open.length === 1 ? "piece" : "pieces"} as sent.`),
    303,
  );
});

app.post("/admin/share/undo", async (c) => {
  const form = (await c.req.parseBody().catch(() => ({}))) as Record<string, unknown>;
  const route = field(form, "route");
  await run(c.env.DB, "DELETE FROM share_sends WHERE route = ? AND channel = 'done'", [
    route,
  ]).catch(() => undefined);
  return c.redirect(backToShare("done", "The mark is off.", route), 303);
});

export default app;
