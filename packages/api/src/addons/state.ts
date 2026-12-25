// Which add-ons are switched off, and how the pages ask (2026-12-25). The
// set is read once for a request and kept with it, so a page deep inside a
// render can ask on("clips") without it being handed down through every
// function. Outside Admin nothing is kept, and everything is on.

import { AsyncLocalStorage } from "node:async_hooks";
import { PUBLICATION } from "../chat/store";
import type { Env } from "../env";
import { all, run } from "../lib/d1";
import { resolveOperatorId } from "../public/data";
import { type AddOnId, works } from "./list";

const here = new AsyncLocalStorage<ReadonlySet<string>>();

/** Whether an add-on is on, for whoever this request is for. */
export const on = (id: AddOnId): boolean => works(id, here.getStore() ?? new Set());

/** Run something with the add-ons that are off known to everything in it. */
export const withAddOns = <T>(off: ReadonlySet<string>, fn: () => T): T => here.run(off, fn);

export async function addOnsOff(env: Env, userId: string): Promise<Set<string>> {
  const rows = await all<{ addon: string }>(
    env.DB,
    "SELECT addon FROM addons_off WHERE user_id = ? AND publication = ?",
    [userId, PUBLICATION],
  );
  return new Set(rows.map((r) => r.addon));
}

export async function setAddOn(env: Env, userId: string, id: AddOnId, to: boolean): Promise<void> {
  if (to)
    await run(
      env.DB,
      "DELETE FROM addons_off WHERE user_id = ? AND publication = ? AND addon = ?",
      [userId, PUBLICATION, id],
    );
  else
    await run(
      env.DB,
      "INSERT INTO addons_off (user_id, publication, addon, at) VALUES (?, ?, ?, ?) ON CONFLICT DO NOTHING",
      [userId, PUBLICATION, id, new Date().toISOString()],
    );
}

/** Whether the author has one on, for what runs without a page: the clipper's
 *  checks and the posts that go out on their own. `unknown` is the answer
 *  when it cannot be read; nothing is posted on a guess. */
export async function isOn(env: Env, id: AddOnId, unknown = true): Promise<boolean> {
  try {
    const userId = await resolveOperatorId(env.DB);
    return !userId || works(id, await addOnsOff(env, userId));
  } catch {
    return unknown;
  }
}
