// Turn a piece's figure plan into the player's spec (2026-11-28).
//
// The piece is the only source: its title and short version open the video,
// each move of its skeleton is one shot drawing that move's figure over the
// line written for it (or the move itself), and its formula closes it before
// the video loops. Nothing is written here that the piece does not say.
//
//   node plan.mjs <slug> [out.json]
//   node plan.mjs --sequence <slug> [out.json]   (a piece's sequence)
//
// Reads packages/api/src/site/content/store.gen.json, so run the content build
// (`node packages/api/scripts/build-content.mjs`) first.

import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const STORE = join(here, "../api/src/site/content/store.gen.json");

// A move's role sets its colour: what the evidence shows, what limits it, and
// what to do with it.
const COLOUR = {
  evidence: "gist",
  claim: "gist",
  reframe: "gist",
  mechanism: "gist",
  condition: "cue",
  limit: "cue",
  objection: "cue",
  name: "cue",
  opening: "rebuild",
  method: "rebuild",
  so: "rebuild",
};

export function specFor(piece) {
  const moves = (piece.build ?? []).map((m) => {
    const [role = "", text = ""] = String(m.move).split("|");
    return { role: role.trim(), text: text.trim() };
  });
  const plan = new Map((piece.figure_plan ?? []).map((f) => [f.move, f]));
  if (!plan.size) throw new Error(`${piece.slug} has no figure plan`);
  const rows = (d) =>
    String(d)
      .split("||")
      .map((r) => r.trim())
      .filter(Boolean);
  const beats = [
    {
      type: "title",
      dur: 4,
      color: "gist",
      word: piece.title
        .split(" ")
        .sort((a, b) => b.length - a.length)[0]
        .toUpperCase(),
      words: piece.glance_words,
      say: `${piece.title}. ${piece.glance_words}`,
    },
  ];
  moves.forEach((m, i) => {
    const f = plan.get(i + 1);
    if (!f) return;
    const beat = {
      type: f.kind,
      dur: 4,
      move: i + 1,
      role: m.role,
      color: COLOUR[m.role.toLowerCase()] ?? "gist",
      word: m.role.toUpperCase(),
      label: f.title ?? m.role,
      say: f.say ?? m.text,
    };
    if (f.kind === "chain") beat.items = f.data.split("|").map((w) => w.trim());
    if (f.kind === "steps") beat.items = rows(f.data);
    if (f.kind === "compare") {
      beat.rows = rows(f.data).map((r) => r.split("|").map((x) => x.trim()));
      beat.hot = f.hot ?? 0;
    }
    if (f.kind === "loop") beat.items = (piece.cycle ?? []).map((c) => c.split("|")[0].trim());
    if (f.kind === "quote") beat.text = f.data;
    if (f.kind === "steps" || f.kind === "loop") beat.hold = 1.6;
    beats.push(beat);
  });
  beats.push({
    type: "close",
    dur: 4,
    color: "rebuild",
    word: "IDEA",
    lines: String(piece.glance_formula)
      .split("||")
      .map((l) => l.trim()),
    say: piece.glance_sentence,
    hold: 2.6,
  });
  return { kind: piece.form ?? piece.kind, title: piece.title, slug: piece.slug, beats };
}

// A piece's sequence (2026-12-05): its title, then one shot per line, the date
// and the sentence, spoken as written ("November 2024. The work stops…"). No
// preamble and no closing summary: the last line is where it stands now, and
// the video loops from there to the first frame.
export function sequenceSpecFor(piece) {
  const steps = piece.sequence ?? [];
  if (!steps.length) throw new Error(`${piece.slug} has no sequence`);
  const chain = piece.sequence_kind === "chain";
  const when = (s, i) => (chain ? s.when || String(i + 1) : s.when);
  const beats = [
    {
      type: "title",
      dur: 2.6,
      color: "gist",
      word: chain ? "CHAIN" : "TIMELINE",
      words: "",
      label: `${chain ? "CHAIN" : "TIMELINE"}, ${steps.length} LINES`,
      nocap: true,
      say: `${piece.sequence_title}.`,
      hold: 0.4,
    },
  ];
  steps.forEach((s, i) => {
    const last = i === steps.length - 1;
    beats.push({
      type: "event",
      dur: 3,
      move: i + 1,
      role: when(s, i),
      color: last ? "rebuild" : "gist",
      word: chain ? String(i + 1) : String(when(s, i)).split(" ").pop(),
      label: `${i + 1} of ${steps.length}`,
      when: when(s, i),
      text: s.what,
      say: `${when(s, i)}. ${s.what}`,
      nocap: true,
      hold: last ? 2.4 : 0.6,
    });
  });
  return {
    kind: chain ? "Chain" : "Timeline",
    title: piece.sequence_title,
    slug: piece.slug,
    source: `canopticon.com/articles/${piece.slug}/sequence`,
    beats,
  };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const seq = args.includes("--sequence");
  const [slug, out] = args.filter((a) => a !== "--sequence");
  const store = JSON.parse(readFileSync(STORE, "utf8"));
  const piece = store.articles?.[slug] ?? store.papers?.[slug];
  if (!piece) throw new Error(`no essay or paper called ${slug}`);
  const spec = JSON.stringify(seq ? sequenceSpecFor(piece) : specFor(piece), null, 1);
  if (out) writeFileSync(out, `${spec}\n`);
  else process.stdout.write(`${spec}\n`);
}
