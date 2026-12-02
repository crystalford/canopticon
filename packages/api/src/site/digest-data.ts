// The weekly email's state in D1 (2026-12-01): who is subscribed, what was
// sent before, and what the next email would carry. Read by Admin's card and
// preview page, and by the Send action. Nothing here sends.

import type { Env } from "../env";
import { cannotSend } from "../lib/email";
import { fieldOf } from "./content/store";
import { type DigestItem, type Picks, jsonList, nextDigest, wants } from "./digest";

export interface Subscriber extends Picks {
  email: string;
  unsubscribeToken: string;
}

export interface DigestModel {
  items: DigestItem[];
  /** Confirmed, not unsubscribed. */
  subscribers: Subscriber[];
  /** Signed up, not yet confirmed. */
  pending: number;
  lastSentAt: string | null;
  /** Why nothing can be sent yet, or null. */
  blocked: string | null;
}

export async function digestModel(
  env: Env,
  userId: string,
  now = new Date(),
): Promise<DigestModel> {
  const rows = await env.DB.prepare(
    `SELECT email, unsubscribe_token, confirmed, topics, kinds FROM pub_subscriptions
      WHERE user_id = ? AND thesis_id IS NULL AND unsubscribed_at IS NULL`,
  )
    .bind(userId)
    .all<{
      email: string;
      unsubscribe_token: string;
      confirmed: number;
      topics: string | null;
      kinds: string | null;
    }>()
    .then((r) => r.results ?? [])
    .catch(() => []);
  // Before migration 0074 has run the table is missing: treat it as no sends.
  const sends = await env.DB.prepare(
    "SELECT sent_at, urls FROM digest_sends ORDER BY sent_at DESC LIMIT 12",
  )
    .all<{ sent_at: string; urls: string }>()
    .then((r) => r.results ?? [])
    .catch(() => []);
  const sent = new Set(sends.flatMap((s) => jsonList(s.urls)));
  const lastSentAt = sends[0]?.sent_at ?? null;
  return {
    items: nextDigest(now, lastSentAt, sent),
    subscribers: rows
      .filter((r) => r.confirmed)
      .map((r) => ({
        email: r.email,
        unsubscribeToken: r.unsubscribe_token,
        // Topics stored before the seven fields read as their fields.
        topics: [...new Set(jsonList(r.topics).map(fieldOf))],
        kinds: jsonList(r.kinds),
      })),
    pending: rows.filter((r) => !r.confirmed).length,
    lastSentAt,
    blocked: cannotSend(env),
  };
}

/** Each subscriber with the pieces their picks select; those with none get
 *  no email this week. */
export function perReader(m: DigestModel): Array<{ sub: Subscriber; items: DigestItem[] }> {
  return m.subscribers
    .map((sub) => ({ sub, items: m.items.filter((i) => wants(i, sub)) }))
    .filter((r) => r.items.length > 0);
}
