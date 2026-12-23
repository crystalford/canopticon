// A card made from one record (2026-12-22; docs/areas/records-desk.md).
// Another researcher's cards show a single government record and stop there.
// Canopticon's shows the record and, in the one white panel, what the record
// leaves out: a line the author writes. The amount, the recipient, the
// department and the dates are drawn from the stored copy of the record,
// never typed. The look is the covers' (one deep colour, drawn in white).
//
// Pure: a record and a line in, an SVG out. The picture is 1200 by 675, the
// shape X shows whole in the feed. Rendered to PNG by site/og/render.ts,
// which carries Geist at 400, 500 and 600.

import { markAt } from "../site/mark";
import { measure, wrap } from "../site/og/card";
import { HUES, hueFor } from "../site/pages/covers";
import { type GrantRecord, placeOf } from "./shape";

export const RECORD_CARD_W = 1200;
export const RECORD_CARD_H = 675;

const M = 64; // the margin
const WIDE = RECORD_CARD_W - 2 * M;
const FOOT = 78;
const CONTEXT_SIZE = 28;
const CONTEXT_LINES = 3;
const PANEL_PAD = 28;

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function money(v: number | null): string {
  if (v === null) return "No amount given";
  const sign = v < 0 ? "−" : "";
  const a = Math.abs(v);
  const short = (n: number) => String(Number(n.toPrecision(3)));
  if (a >= 1e9) return `${sign}$${short(a / 1e9)} billion`;
  if (a >= 1e6) return `${sign}$${short(a / 1e6)} million`;
  return `${sign}$${Math.round(a).toLocaleString("en-CA")}`;
}

function day(iso: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return "";
  return new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-CA", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

const KIND: Record<string, string> = { G: "Federal grant", C: "Federal contribution" };

/** The context line as the card would set it. A line that does not fit in
 *  three lines is not saved: a card never ends a sentence with an ellipsis. */
export function contextLines(context: string): string[] {
  return wrap(context, CONTEXT_SIZE, "Medium", WIDE - 2 * PANEL_PAD, CONTEXT_LINES + 1);
}
export function contextFits(context: string): boolean {
  return contextLines(context).length <= CONTEXT_LINES;
}

type Weight = "Regular" | "Medium" | "SemiBold";
const WEIGHT: Record<Weight, number> = { Regular: 400, Medium: 500, SemiBold: 600 };

function text(
  x: number,
  y: number,
  t: string,
  size: number,
  weight: Weight,
  o: { fill?: string; op?: number; tight?: number; anchor?: "start" | "end" } = {},
): string {
  return `<text x="${x}" y="${y}" font-family="Geist" font-size="${size}" font-weight="${WEIGHT[weight]}" fill="${o.fill ?? "#ffffff"}"${o.op !== undefined ? ` fill-opacity="${o.op}"` : ""}${o.tight ? ` letter-spacing="${(-o.tight * size).toFixed(2)}"` : ""}${o.anchor === "end" ? ' text-anchor="end"' : ""}>${esc(t)}</text>`;
}

export function recordCardSvg(r: GrantRecord, context: string): string {
  const hue = hueFor(`${r.org}:${r.ref}`) ?? HUES[0];
  const deep = hue?.b ?? "#0e1430";
  const tint = hue?.tint ?? "#6f80c8";
  const parts: string[] = [];

  // The field, as on the covers.
  parts.push(
    `<defs><linearGradient id="f" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${hue?.a ?? "#1b2550"}"/><stop offset="1" stop-color="${deep}"/></linearGradient><pattern id="d" width="24" height="24" patternUnits="userSpaceOnUse"><circle cx="3" cy="3" r="1.6" fill="#ffffff" fill-opacity="0.08"/></pattern></defs>`,
    `<rect width="${RECORD_CARD_W}" height="${RECORD_CARD_H}" fill="url(#f)"/>`,
    `<rect width="${RECORD_CARD_W}" height="${RECORD_CARD_H - FOOT}" fill="url(#d)"/>`,
  );

  // What it is, and whose.
  const kind = [KIND[r.kind] ?? "Federal transfer payment", r.orgTitle].filter(Boolean).join(" · ");
  parts.push(text(M, 86, kind, 26, "Medium", { op: 0.8 }));

  // The amount.
  const amount = money(r.value);
  let size = 128;
  while (size > 72 && measure(amount, size, "SemiBold", -0.045 * size) > WIDE) size -= 4;
  parts.push(text(M - 4, 214, amount, size, "SemiBold", { tight: 0.045 }));

  // Who received it, then when and where.
  const who = wrap(r.recipient || "No recipient named", 40, "SemiBold", WIDE, 2, -0.8);
  who.forEach((line, i) =>
    parts.push(text(M, 276 + i * 46, line, 40, "SemiBold", { tight: 0.02 })),
  );
  const when =
    r.start && r.end ? `${day(r.start)} to ${day(r.end)}` : r.start ? `From ${day(r.start)}` : "";
  const where = placeOf(r);
  const under = [when, where].filter(Boolean).join(" · ");
  if (under)
    parts.push(text(M, 276 + (who.length - 1) * 46 + 42, under, 24, "Regular", { fill: tint }));

  // What the record leaves out: the one white shape.
  const lines = context.trim() ? contextLines(context).slice(0, CONTEXT_LINES) : [];
  if (lines.length) {
    const h = PANEL_PAD - 4 + 22 + 12 + lines.length * 38 + PANEL_PAD - 10;
    const top = RECORD_CARD_H - FOOT - 22 - h;
    parts.push(
      `<rect x="${M}" y="${top}" width="${WIDE}" height="${h}" rx="18" fill="#ffffff"/>`,
      text(M + PANEL_PAD, top + PANEL_PAD + 16, "What the record leaves out", 20, "SemiBold", {
        fill: deep,
        op: 0.66,
      }),
    );
    lines.forEach((line, i) =>
      parts.push(
        text(M + PANEL_PAD, top + PANEL_PAD + 16 + 12 + 28 + i * 38, line, CONTEXT_SIZE, "Medium", {
          fill: deep,
        }),
      ),
    );
  }

  // With no line written yet, the agreement's own title fills the space.
  if (!lines.length && r.title && r.title !== r.recipient && r.title !== r.agreementNumber) {
    const title = wrap(r.title, 30, "Regular", WIDE, 3, 0);
    const top = RECORD_CARD_H - FOOT - 40 - (title.length - 1) * 40;
    title.forEach((line, i) =>
      parts.push(text(M, top + i * 40, line, 30, "Regular", { op: 0.86 })),
    );
  }

  // The foot: where the record is, and the mark.
  parts.push(
    `<rect y="${RECORD_CARD_H - FOOT}" width="${RECORD_CARD_W}" height="${FOOT}" fill="#000000" fill-opacity="0.18"/>`,
    text(
      M,
      RECORD_CARD_H - 30,
      `Government of Canada, grants and contributions · ${r.ref}`,
      20,
      "Regular",
      { op: 0.72 },
    ),
    markAt(RECORD_CARD_W - M - 42, RECORD_CARD_H - FOOT + 18, 42, false),
  );

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${RECORD_CARD_W}" height="${RECORD_CARD_H}" viewBox="0 0 ${RECORD_CARD_W} ${RECORD_CARD_H}">${parts.join("")}</svg>`;
}
