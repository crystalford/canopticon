// The Records desk's buttons (2026-12-22; docs/areas/records-desk.md): make
// or change a record's card, and remove one. Plain form POSTs that land back
// on the record's page.

import { cardProblem, removeCard, saveCard } from "../../records/cards";
import { loaded, record } from "../../records/store";
import { operatorApp } from "./app";

const app = operatorApp();

const page = (org: string, ref: string, extra: Record<string, string>) =>
  `/admin/records/record?${new URLSearchParams({ org, ref, ...extra }).toString()}#card`;

app.post("/records/card", async (c) => {
  const form = await c.req.parseBody();
  const org = String(form.org ?? "").slice(0, 40);
  const ref = String(form.ref ?? "").slice(0, 120);
  const context = String(form.context ?? "")
    .replace(/\s+/g, " ")
    .trim();
  const piece = String(form.piece ?? "").trim();
  const at = await loaded(c.env);
  const r = at ? await record(c.env, at, org, ref).catch(() => null) : null;
  if (!r) return c.redirect("/admin/records?error=That+record+is+not+in+the+file");
  const problem = cardProblem(context, piece);
  if (problem) return c.redirect(page(org, ref, { error: problem, context, piece }));
  await saveCard(c.env.DB, r, context, piece);
  return c.redirect(page(org, ref, { done: "The card is saved." }));
});

app.post("/records/card/remove", async (c) => {
  const form = await c.req.parseBody();
  const org = String(form.org ?? "").slice(0, 40);
  const ref = String(form.ref ?? "").slice(0, 120);
  await removeCard(c.env.DB, org, ref);
  return c.redirect(page(org, ref, { done: "The card is removed. The record is unchanged." }));
});

export default app;
