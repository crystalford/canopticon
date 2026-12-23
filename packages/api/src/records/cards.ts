// The cards made from records (2026-12-22; migration 0121, card.ts draws
// one). One card a record. A card keeps the record as it stood when the card
// was made.

import { contextFits } from "./card";
import type { GrantRecord } from "./shape";

export interface RecordCard {
  id: string;
  org: string;
  ref: string;
  record: GrantRecord;
  context: string;
  /** The path of the piece the card goes with ("/essays/…"), or "". */
  piece: string;
  createdAt: string;
  updatedAt: string;
}

interface CardRow {
  id: string;
  org: string;
  ref: string;
  record: string;
  context: string;
  piece: string;
  created_at: string;
  updated_at: string;
}

function cardOf(r: CardRow): RecordCard | null {
  try {
    return {
      id: r.id,
      org: r.org,
      ref: r.ref,
      record: JSON.parse(r.record) as GrantRecord,
      context: r.context,
      piece: r.piece,
      createdAt: r.created_at,
      updatedAt: r.updated_at,
    };
  } catch {
    return null;
  }
}

export async function listCards(db: D1Database, limit = 60): Promise<RecordCard[]> {
  try {
    const { results } = await db
      .prepare("SELECT * FROM record_cards ORDER BY updated_at DESC LIMIT ?")
      .bind(limit)
      .all<CardRow>();
    return results.map(cardOf).filter((c): c is RecordCard => c !== null);
  } catch {
    // The table arrives with migration 0121; before it, there are no cards.
    return [];
  }
}

export async function cardFor(
  db: D1Database,
  org: string,
  ref: string,
): Promise<RecordCard | null> {
  try {
    const row = await db
      .prepare("SELECT * FROM record_cards WHERE org = ? AND ref = ?")
      .bind(org, ref)
      .first<CardRow>();
    return row ? cardOf(row) : null;
  } catch {
    return null;
  }
}

export async function cardById(db: D1Database, id: string): Promise<RecordCard | null> {
  try {
    const row = await db
      .prepare("SELECT * FROM record_cards WHERE id = ?")
      .bind(id)
      .first<CardRow>();
    return row ? cardOf(row) : null;
  } catch {
    return null;
  }
}

/** The longest a context line may be before the card's three lines are tried. */
export const CONTEXT_MAX = 260;

/** What is wrong with a card's words, or "" when they can be saved. */
export function cardProblem(context: string, piece: string): string {
  if (context.length > CONTEXT_MAX || !contextFits(context))
    return "That line is too long for the card: it has three lines, about 200 characters. Shorten it and save again.";
  if (piece && !/^\/[a-z0-9][a-z0-9/_-]*$/i.test(piece))
    return "The piece is given by its address on the site, starting with a slash, like /essays/the-name.";
  return "";
}

/** Make a record's card, or change its words. The record kept is the one
 *  given: the desk passes the record as the file has it now. */
export async function saveCard(
  db: D1Database,
  record: GrantRecord,
  context: string,
  piece: string,
): Promise<RecordCard | null> {
  const now = new Date().toISOString();
  const id = crypto.randomUUID().replace(/-/g, "").slice(0, 12);
  await db
    .prepare(
      "INSERT INTO record_cards (id, org, ref, record, context, piece, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT (org, ref) DO UPDATE SET record = excluded.record, context = excluded.context, piece = excluded.piece, updated_at = excluded.updated_at",
    )
    .bind(id, record.org, record.ref, JSON.stringify(record), context, piece, now, now)
    .run();
  return cardFor(db, record.org, record.ref);
}

export async function removeCard(db: D1Database, org: string, ref: string): Promise<void> {
  await db.prepare("DELETE FROM record_cards WHERE org = ? AND ref = ?").bind(org, ref).run();
}
