// BUILD THE CONTENT STORE — content/ in, src/site/content/store.gen.json out.
//
// The Black Box handoff (docs/blackbox/README.md) delivered the record as
// files: research documents, articles and papers as Markdown with front
// matter, and the derived lists (library, questions, key figures, concepts,
// open problems, the topic timeline) as JSON. Those files are the source of
// truth and stay readable in the repo. This script compiles them into one JSON
// module the Worker imports, so every surface — page, twin, feed, search —
// reads the same rows (standing rule 3).
//
// It is also the publish gate for rule 1, verbatim or nothing: every <q> in an
// article must be a literal substring of the document it names, ignoring only
// Markdown emphasis and whitespace. One failure stops the build, which stops
// the deploy. Nothing is vouched for.
//
// Run by `wrangler [build]` before every deploy and dry run, and by the
// package's typecheck and test scripts. Plain Node, no dependencies, so it runs
// anywhere the repo does.
//
//   node scripts/build-content.mjs

import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const CONTENT = join(ROOT, "content");
const OUT = join(ROOT, "src", "site", "content", "store.gen.json");

// The cover units (src/site/pages/covers.ts UNIT_NAMES; the test there
// checks these lists match).
export const COVER_UNITS = [
  "flow",
  "paths",
  "sum",
  "bars",
  "pairs",
  "numline",
  "tracks",
  "slope",
  "range",
  "waffle",
  "curve",
  "strips",
  "intervals",
  "steps",
  "handoff",
  "lists",
  "checklist",
  "blocks",
  "term",
  "quote",
  "titled",
];

const ENTITIES = { "&quot;": '"', "&amp;": "&", "&#39;": "'", "&lt;": "<", "&gt;": ">" };
const unentity = (s) => s.replace(/&(quot|amp|#39|lt|gt);/g, (m) => ENTITIES[m] ?? m);

/** The front-matter subset the handoff uses: JSON-quoted scalars, bare
 *  booleans and numbers, and one list of {id,label} maps (based_on). */
/** An essay's or paper's figures (2026-11-26): a loop (`cycle`, as theories
 *  have) and a bar chart (`chart`: "Label|value" per bar, with chart_title,
 *  chart_unit, chart_source and chart_after). Every value in a chart must be
 *  written in the piece's own text, so a figure can only draw what the piece
 *  already says and sources. */
function figures(at, piece, failures) {
  const out = { ...piece };
  if (Array.isArray(piece.cycle)) {
    out.cycle = piece.cycle.map((c) => String(c.step ?? "")).filter(Boolean);
    if (out.cycle.length < 3 || out.cycle.length > 8)
      failures.push(`${at}: a cycle has 3 to 8 steps`);
  }
  if (Array.isArray(piece.chart)) {
    out.chart = piece.chart.map((c) => String(c.bar ?? "")).filter(Boolean);
    if (out.chart.length < 2) failures.push(`${at}: a chart needs at least two bars`);
    if (!piece.chart_title) failures.push(`${at}: a chart needs chart_title`);
    if (!piece.chart_source)
      failures.push(`${at}: a chart needs chart_source (where its numbers come from)`);
    const text = String(piece.body).replace(/,(?=\d{3})/g, "");
    for (const b of out.chart) {
      const [label, value] = b.split("|").map((x) => x.trim());
      if (!label || !/^-?\d+(\.\d+)?$/.test(value ?? ""))
        failures.push(`${at}: chart bar "${b}" must be "Label|number"`);
      else if (!text.includes(value))
        failures.push(`${at}: chart value ${value} ("${label}") is not in the piece's text`);
    }
  }
  out.figure_plan = figurePlan(at, piece, out, failures);
  out.evidence = evidenceGrid(at, piece, failures);
  out.sequence = sequenceSteps(at, piece, failures);
  return out;
}

/** A sequence (2026-12-05): the story as an ordered list of facts, one line
 *  each, every line with its source. A `timeline` dates each line; a `chain`
 *  runs cause to effect and numbers them. A line can only say what the piece
 *  says: its numbers and quotations must be in the piece's text, and its refs
 *  in the piece's Sources (or `record`, for a piece based on the record). */
export const SEQUENCE_KINDS = ["timeline", "chain"];
function sequenceSteps(at, piece, failures) {
  if (!Array.isArray(piece.sequence)) return undefined;
  const kind = piece.sequence_kind ?? "timeline";
  if (!SEQUENCE_KINDS.includes(kind))
    failures.push(`${at}: sequence_kind must be one of ${SEQUENCE_KINDS.join(", ")}`);
  if (!piece.sequence_title) failures.push(`${at}: a sequence needs sequence_title`);
  if (piece.sequence.length < 3 || piece.sequence.length > 15)
    failures.push(`${at}: a sequence has 3 to 15 lines`);
  const text = String(piece.body).replace(/,(?=\d{3})/g, "");
  const nSources = (String(piece.body).split(/^## Sources\s*$/m)[1] ?? "")
    .split(/^## /m)[0]
    .split("\n")
    .filter((l) => /^\d+\.\s/.test(l)).length;
  return piece.sequence.map((r, i) => {
    const where = `${at}: sequence line ${i + 1}`;
    const step = {
      when: String(r.when ?? "").trim(),
      what: String(r.what ?? "").trim(),
      refs: String(r.refs ?? "").trim(),
    };
    if (!step.what) failures.push(`${where} needs what happened`);
    if (step.what.length > 200) failures.push(`${where} is over 200 characters: one fact a line`);
    if (kind === "timeline" && !step.when) failures.push(`${where} needs a date (when)`);
    for (const n of step.what.replace(/,(?=\d{3})/g, "").match(/\d+(?:\.\d+)?/g) ?? [])
      if (!text.includes(n)) failures.push(`${where}: ${n} is not in the piece's text`);
    for (const q of step.what.match(/"([^"]+)"/g) ?? [])
      if (!String(piece.body).includes(q.slice(1, -1)))
        failures.push(`${where}: the quotation ${q} is not in the piece's text`);
    const refs = step.refs
      .split(",")
      .map((x) => x.trim())
      .filter(Boolean);
    if (!refs.length) failures.push(`${where} needs its source (refs)`);
    for (const ref of refs) {
      if (ref === "record") {
        if (!Array.isArray(piece.based_on) || !piece.based_on.length)
          failures.push(`${where}: cites the record, but the piece is based on no document`);
      } else if (!/^\d+$/.test(ref) || Number(ref) < 1 || Number(ref) > nSources)
        failures.push(`${where}: ref ${ref} is not in its Sources`);
    }
    return step;
  });
}

/** What it is good for (2026-11-29): one row per outcome tested, rated two
 *  ways, the way a reader asks: does it work for this (`verdict`), and how
 *  sure can anyone be (`certainty`, GRADE's four levels in plain words). Each
 *  row says what limits the research (`limits`, from a fixed list, so the
 *  page can count which limit holds the evidence back most often). Every
 *  number in a row's finding or study count must be in the piece's text, and
 *  its refs must exist, as for a chart. */
export const VERDICTS = ["helps", "might", "none", "harm", "unknown"];
export const CERTAINTY = ["high", "moderate", "low", "very low"];
export const LIMITS = [
  "few",
  "small",
  "one group",
  "unblinded",
  "disagree",
  "maker-funded",
  "different form",
  "marker only",
  "no placebo",
  "lab only",
  "stopped early",
  "observational",
  "bias",
];
function evidenceGrid(at, piece, failures) {
  if (!Array.isArray(piece.evidence)) return undefined;
  const text = String(piece.body).replace(/,(?=\d{3})/g, "");
  const nSources = (String(piece.body).split(/^## Sources\s*$/m)[1] ?? "")
    .split(/^## /m)[0]
    .split("\n")
    .filter((l) => /^\d+\.\s/.test(l)).length;
  if (!piece.evidence_title) failures.push(`${at}: an evidence grid needs evidence_title`);
  return piece.evidence.map((r, i) => {
    const where = `${at}: evidence row ${i + 1}`;
    const row = {
      outcome: String(r.outcome ?? ""),
      verdict: String(r.verdict ?? ""),
      certainty: String(r.certainty ?? ""),
      finding: String(r.finding ?? ""),
      studies: String(r.studies ?? ""),
      against: String(r.against ?? ""),
      limits: String(r.limits ?? "")
        .split(",")
        .map((x) => x.trim())
        .filter(Boolean),
      refs: String(r.refs ?? ""),
    };
    if (!row.outcome || !row.finding) failures.push(`${where} needs an outcome and a finding`);
    if (!VERDICTS.includes(row.verdict))
      failures.push(`${where}: verdict must be one of ${VERDICTS.join(", ")}`);
    if (!CERTAINTY.includes(row.certainty))
      failures.push(`${where}: certainty must be one of ${CERTAINTY.join(", ")}`);
    for (const l of row.limits)
      if (!LIMITS.includes(l))
        failures.push(`${where}: limit "${l}" is not one of ${LIMITS.join(", ")}`);
    for (const n of `${row.finding} ${row.studies}`
      .replace(/,(?=\d{3})/g, "")
      .match(/\d+(?:\.\d+)?/g) ?? [])
      if (!text.includes(n)) failures.push(`${where}: ${n} is not in the piece's text`);
    for (const ref of row.refs
      .split(",")
      .map((x) => x.trim())
      .filter(Boolean)) {
      if (ref === "record") {
        if (!Array.isArray(piece.based_on) || !piece.based_on.length)
          failures.push(`${where}: cites the record, but the piece is based on no document`);
      } else if (!/^\d+$/.test(ref) || Number(ref) < 1 || Number(ref) > nSources)
        failures.push(`${where}: ref ${ref} is not in its Sources`);
    }
    return row;
  });
}

/** The figure plan (2026-11-28): one figure per move of the skeleton, drawn
 *  on the page under its move and, frame by frame, by the short-maker
 *  (`packages/shorts`). Kinds: `chain` (cue words, "a|b|c"), `compare` (two
 *  to four rows, "Label|value || Label|value", `hot` the row that matters),
 *  `steps` ("a || b || c"), `loop` (the piece's own cycle) and `quote` (words
 *  from the piece). A figure can only show what the piece says: cue words and
 *  quotations must be in its text, and so must every number. */
const PLAN_KINDS = ["chain", "compare", "steps", "loop", "quote"];
function figurePlan(at, piece, out, failures) {
  if (!Array.isArray(piece.figure_plan)) return undefined;
  const nMoves = Array.isArray(piece.build) ? piece.build.length : 0;
  const flat = (s) => String(s).replace(/[*_]/g, "").replace(/\s+/g, " ").toLowerCase();
  const text = flat(piece.body).replace(/,(?=\d{3})/g, "");
  const seen = new Set();
  return piece.figure_plan.map((f, i) => {
    const where = `${at}: figure ${i + 1}`;
    const fig = {
      move: Number(f.move),
      kind: String(f.kind ?? ""),
      data: String(f.data ?? ""),
      ...(f.title ? { title: String(f.title) } : {}),
      ...(f.say ? { say: String(f.say) } : {}),
      ...(f.hot ? { hot: Number(f.hot) } : {}),
    };
    if (!Number.isInteger(fig.move) || fig.move < 1 || fig.move > nMoves)
      failures.push(`${where} names move ${f.move}, but the build has ${nMoves} moves`);
    else if (seen.has(fig.move)) failures.push(`${where}: move ${fig.move} already has a figure`);
    seen.add(fig.move);
    if (!PLAN_KINDS.includes(fig.kind))
      failures.push(`${where}: kind must be one of ${PLAN_KINDS.join(", ")}`);
    const rows = fig.data
      .split("||")
      .map((r) => r.trim())
      .filter(Boolean);
    if (fig.kind === "chain") {
      const words = fig.data
        .split("|")
        .map((w) => w.trim())
        .filter(Boolean);
      if (words.length < 2 || words.length > 7) failures.push(`${where}: a chain has 2 to 7 words`);
      for (const w of words)
        if (
          !new RegExp(`\\b${w.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`).test(text)
        )
          failures.push(`${where}: cue word "${w}" is not in the piece's text`);
    }
    if (fig.kind === "compare") {
      if (rows.length < 2 || rows.length > 4)
        failures.push(`${where}: a comparison has 2 to 4 rows`);
      for (const r of rows)
        if (r.split("|").length !== 2) failures.push(`${where}: row "${r}" must be "Label|value"`);
      if (fig.hot && (fig.hot < 1 || fig.hot > rows.length))
        failures.push(`${where}: hot must name one of its rows`);
    }
    if (fig.kind === "steps" && (rows.length < 2 || rows.length > 7))
      failures.push(`${where}: steps have 2 to 7 entries`);
    if (fig.kind === "loop" && !out.cycle?.length)
      failures.push(`${where}: a loop draws the piece's cycle, and it has none`);
    if (fig.kind === "quote" && !text.includes(flat(fig.data)))
      failures.push(`${where}: the quotation is not word for word in the piece`);
    for (const n of fig.data.match(/\d+(?:\.\d+)?/g) ?? [])
      if (!text.includes(n)) failures.push(`${where}: ${n} is not in the piece's text`);
    return fig;
  });
}

export function parseFrontMatter(text) {
  const m = /^---\n([\s\S]*?)\n---\n?/.exec(text);
  if (!m) return { meta: {}, body: text };
  const meta = {};
  let list = null;
  let item = null;
  for (const line of m[1].split("\n")) {
    const top = /^([A-Za-z_][\w-]*):\s?(.*)$/.exec(line);
    if (top) {
      const [, key, raw] = top;
      if (raw.trim() === "") {
        list = meta[key] = [];
        item = null;
      } else {
        meta[key] = scalar(raw.trim());
        list = null;
      }
      continue;
    }
    const start = /^\s+-\s+([\w-]+):\s?(.*)$/.exec(line);
    if (start && list) {
      item = { [start[1]]: scalar(start[2].trim()) };
      list.push(item);
      continue;
    }
    const cont = /^\s+([\w-]+):\s?(.*)$/.exec(line);
    if (cont && item) item[cont[1]] = scalar(cont[2].trim());
  }
  return { meta, body: text.slice(m[0].length) };
}

function scalar(raw) {
  if (raw === "true") return true;
  if (raw === "false") return false;
  if (/^-?\d+(\.\d+)?$/.test(raw)) return Number(raw);
  if (raw.startsWith('"')) {
    try {
      return unentity(JSON.parse(raw));
    } catch {
      return unentity(raw.slice(1, -1));
    }
  }
  return unentity(raw);
}

/** What "a literal substring" is measured against — docs/blackbox/ESSAY-CONTRACT.md
 *  §4: the comparison strips Markdown formatting characters, emphasis (**, *)
 *  and code backticks, "and nothing else — never curly/straight quote
 *  normalisation, never whitespace collapsing". Those alter the characters of
 *  a quotation and hide real mismatches. */
/** content/prompts/<name>.md → the text inside its first fenced block (the
 *  prompt to paste), or the whole file when it has none. Optional folder. */
function readPrompts() {
  const dir = join(CONTENT, "prompts");
  const out = {};
  let files = [];
  try {
    files = readdirSync(dir).filter((f) => f.endsWith(".md"));
  } catch {
    return out;
  }
  for (const f of files) {
    const md = readFileSync(join(dir, f), "utf8");
    out[f.slice(0, -3)] = (/```[^\n]*\n([\s\S]*?)```/.exec(md)?.[1] ?? md).trim();
  }
  return out;
}

export function verbatimNormal(s) {
  return s.replace(/[*`]/g, "");
}

/** A spoken file's cards: each "## Title", then "From:" (the passage it
 *  compresses) and "Caveat:" lines, then the text in paragraphs. HTML
 *  comments are notes for the author and are dropped. */
export function parseSpoken(body) {
  const cards = [];
  const src = body.replace(/<!--[\s\S]*?-->/g, "");
  for (const part of src.split(/^## /m).slice(1)) {
    const [head, ...rest] = part.split("\n");
    const card = { title: head.trim(), from: "", caveat: "", paras: [], words: 0, seconds: 0 };
    const text = [];
    for (const line of rest) {
      const from = /^From:\s*(.+)$/.exec(line);
      const caveat = /^Caveat:\s*(.+)$/.exec(line);
      if (from) card.from = from[1].trim();
      else if (caveat) card.caveat = caveat[1].trim();
      else text.push(line);
    }
    card.paras = text
      .join("\n")
      .split(/\n\s*\n/)
      .map((p) => p.replace(/\s+/g, " ").trim())
      .filter(Boolean);
    card.body = card.paras.join("\n\n");
    card.words = card.body.split(/\s+/).filter(Boolean).length;
    // Read aloud, plainly: about 150 words a minute.
    card.seconds = Math.round((card.words / 150) * 60);
    cards.push(card);
  }
  return cards;
}

/** The counts a Library row shows, worked out from the piece itself
 *  (2026-12-01). They had been typed by hand into library.json, and on 51
 *  articles the typed reading time or source count disagreed with the page.
 *  Minutes use the article page's own rule (words ÷ 200); sources are the
 *  numbered entries under "## Sources", else the record documents quoted. */
export function articleCounts(body, statedWords) {
  const text = String(body);
  // An article may state its word count (the record-based ones do); the page
  // reads that first, so the row does too.
  const words = Number(statedWords) || (text.match(/\S+/g) ?? []).length;
  const min = Math.max(1, Math.round(words / 200));
  const quotes = (text.match(/<q doc=/g) ?? []).length;
  const listed = ((text.split(/^## Sources\s*$/m)[1] ?? "").match(/^\d+\.\s/gm) ?? []).length;
  const docs = new Set([...text.matchAll(/<q doc="([^"]+)"/g)].map((m) => m[1])).size;
  const sources = listed || docs;
  const parts = [];
  if (quotes) parts.push(`${quotes} ${quotes === 1 ? "quote" : "quotes"}`);
  if (sources) parts.push(`${sources} ${sources === 1 ? "source" : "sources"}`);
  parts.push(`${min} min`);
  return { min, quotes, sources, stat: parts.join(" · ") };
}

/**
 * Seven fields and open tags (2026-12-01, content/fields.json). Every piece's
 * stored topic is read as before and mapped here: `topic` becomes one of the
 * seven fields (a route in `overrides` picks its own), and the old topic
 * becomes tags (`from[topic].tags`, "Canada" for the Canadian ones), merged
 * with any `tags` the piece names itself (a list, or "a, b"). Everything
 * downstream reads `topic` as the field, so lists, filters, feeds and Follow
 * use fields with no other change. Returns what is wrong: a topic that is
 * neither a field nor a known old topic, or an override for a route that
 * does not exist.
 */
export function applyFields(store, conf) {
  const fields = new Set(conf.fields.map((f) => f.name));
  const bad = [];
  const seen = new Set();
  const asList = (t) =>
    Array.isArray(t)
      ? t.map(String)
      : typeof t === "string" && t.trim()
        ? t
            .split(",")
            .map((x) => x.trim())
            .filter(Boolean)
        : [];
  const fix = (obj, route, where) => {
    if (!obj || typeof obj !== "object") return;
    const topic = String(obj.topic ?? "");
    if (route) seen.add(route);
    const from = conf.from[topic];
    const own = asList(obj.tags);
    if (!topic || topic === "Other") {
      if (own.length) obj.tags = own;
      return;
    }
    if (!from && !fields.has(topic)) bad.push(`${where}: unknown topic "${topic}"`);
    const field = (route && conf.overrides[route]) || from?.field || topic;
    obj.topic = field;
    const tags = [...new Set([...(from?.tags ?? []), ...own])];
    if (tags.length) obj.tags = tags;
  };
  for (const r of store.library) fix(r, r.route, `library ${r.route}`);
  for (const [k, v] of Object.entries(store.articles)) fix(v, `/articles/${k}`, `article ${k}`);
  for (const [k, v] of Object.entries(store.theories)) fix(v, `/theories/${k}`, `theory ${k}`);
  for (const [k, v] of Object.entries(store.papers)) fix(v, `/papers/${k}`, `paper ${k}`);
  for (const [k, v] of Object.entries(store.proposals)) fix(v, `/proposals/${k}`, `proposal ${k}`);
  for (const [k, v] of Object.entries(store.research)) fix(v, `/p/${k}`, `research ${k}`);
  for (const r of [...store.questions, ...store.figures])
    fix(r, null, `question or figure ${r.route}`);
  // Terms and open problems carry their topic lower-cased in `kick`.
  const lower = new Map([...Object.keys(conf.from), ...fields].map((n) => [n.toLowerCase(), n]));
  for (const t of [...store.terms, ...store.problems]) {
    const name = lower.get(String(t.kick ?? "").toLowerCase());
    if (!name) continue;
    const field = conf.overrides[t.route] || conf.from[name]?.field || name;
    t.kick = field.toLowerCase();
  }
  for (const route of Object.keys(conf.overrides))
    if (!seen.has(route)) bad.push(`override for ${route}, which is not a piece`);
  for (const name of Object.values(conf.overrides))
    if (!fields.has(name)) bad.push(`override names "${name}", which is not a field`);
  for (const v of Object.values(conf.from))
    if (!fields.has(v.field)) bad.push(`old topic maps to "${v.field}", which is not a field`);
  store.fields = conf;
  return bad;
}

export function derivedLibrary(rows, articles, theories) {
  return rows.map((r) => {
    const route = String(r.route ?? "");
    if (route.startsWith("/articles/")) {
      const a = articles[route.slice("/articles/".length)];
      return a
        ? {
            ...r,
            ...articleCounts(a.body, a.words),
            ...(a.headline ? { headline: a.headline } : {}),
          }
        : r;
    }
    if (route.startsWith("/theories/")) {
      const t = theories[route.slice("/theories/".length)];
      if (!t) return r;
      const n = t.propositions.length;
      const strong = t.propositions.filter((p) => p.grade === "Strong").length;
      return { ...r, stat: `${n} ${n === 1 ? "proposition" : "propositions"} · ${strong} strong` };
    }
    return r;
  });
}

/** Advisory checks (2026-12-01), printed by the build and never failing it.
 *  `figureNotes`: paragraphs of an essay or brief that state a figure and cite
 *  nothing (no [n], no record quotation, no link), unless the paragraph says
 *  the figure is the piece's own arithmetic or reading. `voiceNotes`: the
 *  author's repeated corrections, as patterns to look at, not rules. */
const FIGURE = /(?<![\w.])(?:\$?\d{1,3}(?:,\d{3})+|\$?\d+\.\d+|\d+(?:\.\d+)?%|\$\d+)(?![\w])/;
export function figureNotes(body) {
  const prose = String(body).split(/^## (?:Sources|References)\s*$/m)[0];
  const out = [];
  for (const para of prose.split(/\n\s*\n/)) {
    const p = para.trim();
    // Headings, tables, code, markup, and the bold answer line that opens a
    // section (it restates the paragraph below, which carries the sources).
    if (!p || /^(#|\||```|<|\*\*[^*]+\*\*$)/.test(p)) continue;
    if (!FIGURE.test(p)) continue;
    if (/\[\d+(?:[,–-]\s*\d+)*\]|<q doc=|\]\(\/|arithmetic|reading|illustration/i.test(p)) continue;
    out.push(p.length > 140 ? `${p.slice(0, 137)}…` : p);
  }
  return out;
}

const VOICE = [
  [
    /\b(?:is|was|are|were)n['’]t [^.;:]{1,40}, (?:it|they|this)(?:['’]s| is| are)\b/i,
    "defines a thing by what it is not",
  ],
  [/, not (?:a|an|the)? ?[a-z]+(?: [a-z]+)?[.,;]/, 'an "X, not Y" construction'],
  [
    /\bwe(?:['’]ll| will) know\b|\bwill tell us whether\b|\bthe test will be\b/i,
    "prediction framing",
  ],
  [
    /word for word from a stored|every quote traceable|everything here can be checked/i,
    "talks about the site's own checking",
  ],
];
export function voiceNotes(body) {
  const prose = String(body).split(/^## (?:Sources|References)\s*$/m)[0];
  const out = [];
  for (const [re, what] of VOICE) {
    const m = re.exec(prose);
    if (m) out.push(`${what}: "${m[0].trim()}"`);
  }
  return out;
}

const readJson = (f) => JSON.parse(readFileSync(join(CONTENT, f), "utf8"));
const mdFiles = (dir) =>
  readdirSync(join(CONTENT, dir))
    .filter((f) => f.endsWith(".md"))
    .sort();

// STALE MARKS (2026-12-03). A piece that quotes, links or rests on a research
// document records the document's hash when the piece was last checked
// against it, in content/checked-sources.json ({ route: { docId: hash } }).
// When a document changes after that (a report replaced with a fuller copy,
// a figure corrected), the piece is listed for a re-check: on every build, in
// the store and on Admin. `--mark-checked` records every piece's current
// hashes, `--mark-checked=<slug>` one piece's; the build itself never writes
// the file, and fails on a piece with sources and no record.
const CHECKED_FILE = "checked-sources.json";

/** A document's text, hashed: what a piece was checked against. */
export function docHash(body) {
  return createHash("sha256").update(String(body)).digest("hex").slice(0, 16);
}

/** The research documents a piece quotes, links to or rests on. */
export function sourceDeps(piece) {
  const deps = new Set();
  const body = String(piece.body ?? "");
  for (const m of body.matchAll(/<q\s+[^>]*doc="([^"]+)"/g)) deps.add(m[1]);
  for (const m of body.matchAll(/<figure\s+data-kind="pull"[^>]*doc="([^"]+)"/g)) deps.add(m[1]);
  for (const m of body.matchAll(/\]\(doc:([^)\s]+)\)/g)) deps.add(m[1]);
  for (const b of piece.based_on ?? []) if (b?.id) deps.add(String(b.id));
  return [...deps].sort();
}

/** Which pieces need a re-check, and which have sources with no record.
 *  `pieces` is [{ route, title, piece }]; `research` the documents by id. */
export function staleMarks(pieces, research, record) {
  const stale = [];
  const unrecorded = [];
  for (const { route, title, piece } of pieces) {
    const deps = sourceDeps(piece).filter((id) => research[id]);
    if (!deps.length) continue;
    const seen = record[route];
    if (!seen) {
      unrecorded.push(route);
      continue;
    }
    const changed = deps.filter((id) => seen[id] !== docHash(research[id].body));
    if (changed.length)
      stale.push({
        route,
        title,
        docs: changed.map((id) => ({ id, title: research[id].title })),
      });
  }
  return { stale, unrecorded };
}

/** Every piece that can quote the record, as staleMarks wants them. */
function checkablePieces(articles, theories) {
  return [
    ...Object.values(articles).map((a) => ({
      route: `/articles/${a.slug}`,
      title: String(a.title ?? a.slug),
      piece: a,
    })),
    ...Object.values(theories).map((x) => ({
      route: `/theories/${x.slug}`,
      title: String(x.title ?? x.slug),
      piece: x,
    })),
  ];
}

/** The brand book (content/brand/brand.json, 2026-12-10): the lines, marks,
 *  banners, cover styles and clip looks made to show what Canopticon is.
 *  Every file named must be in content/brand/files; dates are real; a line's
 *  status and an entry's kind come from fixed lists. */
const BRAND_KINDS = ["Logo", "Banner", "Covers", "Cards", "Clips", "Site", "Ad", "Video"];
const LINE_STATUS = ["in use", "on banners", "tried", "dropped"];
function brandBook(failures) {
  const path = join(CONTENT, "brand", "brand.json");
  if (!existsSync(path)) return { lines: [], entries: [] };
  const book = JSON.parse(readFileSync(path, "utf8"));
  const dir = join(CONTENT, "brand", "files");
  const have = new Set(existsSync(dir) ? readdirSync(dir) : []);
  const day = (d) => /^\d{4}-\d{2}-\d{2}$/.test(d ?? "") && !Number.isNaN(Date.parse(d));
  for (const [i, l] of (book.lines ?? []).entries()) {
    if (!day(l.date)) failures.push(`brand line ${i + 1}: a date YYYY-MM-DD`);
    if (!String(l.text ?? "").trim()) failures.push(`brand line ${i + 1}: no text`);
    if (!LINE_STATUS.includes(l.status))
      failures.push(`brand line ${i + 1}: status must be one of ${LINE_STATUS.join(", ")}`);
  }
  for (const [i, e] of (book.entries ?? []).entries()) {
    const at = `brand entry ${i + 1} (${e.title ?? "untitled"})`;
    if (!day(e.date)) failures.push(`${at}: a date YYYY-MM-DD`);
    if (!BRAND_KINDS.includes(e.kind))
      failures.push(`${at}: kind must be one of ${BRAND_KINDS.join(", ")}`);
    if (!String(e.title ?? "").trim()) failures.push(`${at}: no title`);
    for (const f of e.files ?? [])
      if (!have.has(f.file)) failures.push(`${at}: ${f.file} is not in content/brand/files`);
    if (e.live !== undefined && !["covers", "clips"].includes(e.live))
      failures.push(`${at}: live must be covers or clips`);
  }
  const byDate = (a, b) => b.date.localeCompare(a.date);
  return {
    lines: [...(book.lines ?? [])].sort(byDate),
    entries: [...(book.entries ?? [])].sort(byDate),
  };
}

/** The stories (content/stories.json, 2026-12-24): what the site is following,
 *  each with the pieces that belong to it. A piece is in one story at most; a
 *  news piece in none is listed on its own on /stories. */
function storyList(articles, files, failures) {
  const list = readJson("stories.json");
  const seen = new Map();
  const names = new Set(readJson("fields.json").fields.map((f) => f.name));
  for (const s of list) {
    const at = `stories.json ${s.slug}`;
    if (!/^[a-z0-9-]+$/.test(s.slug ?? "")) failures.push(`${at}: needs a slug`);
    for (const k of ["title", "dek", "photo"]) if (!s[k]) failures.push(`${at}: needs ${k}`);
    if (!names.has(s.field)) failures.push(`${at}: ${s.field} is not a field`);
    if (!articles[s.photo]) failures.push(`${at}: photo names a piece, and ${s.photo} is not one`);
    if (s.file && !files[s.file]) failures.push(`${at}: no story file called ${s.file}`);
    for (const n of s.follow ?? []) if (!n.name) failures.push(`${at}: a name it follows is empty`);
    for (const n of s.follow ?? [])
      if (n.said === "" && n.paid === "") failures.push(`${at}: ${n.name} is looked for nowhere`);
    if (s.from && !/^\d{4}-\d{2}-\d{2}$/.test(s.from)) failures.push(`${at}: from is not a day`);
    if (!s.pieces?.length) failures.push(`${at}: needs pieces`);
    for (const p of s.pieces ?? []) {
      if (!articles[p]) failures.push(`${at}: ${p} is not a piece`);
      if (seen.has(p)) failures.push(`${at}: ${p} is already in ${seen.get(p)}`);
      seen.set(p, s.slug);
    }
  }
  return list;
}

/** Story files (content/files/<slug>.md, 2026-12-09, the author's idea: one
 *  record per running story that grows as we cover it: what each side said,
 *  the figures, the dates, the clips, the pieces, and where two statements do
 *  not fit together). Every quotation is taken from a piece on this site,
 *  checked word for word against that piece's text, with the piece's own
 *  numbered source; or from a clip, whose words are its captions. A
 *  contradiction names two real statements or figures and starts as "check":
 *  only the author's "shown" puts it on the public page. */
export const FILE_STATUSES = ["check", "shown", "dropped"];
function storyFiles(articles, research, failures) {
  const out = {};
  const dir = join(CONTENT, "files");
  if (!existsSync(dir)) return out;
  const plainText = (s) => s.replace(/\*\*|\*|`/g, "");
  const sourceLines = (body) => {
    const block = (body.split(/^## Sources\s*$/m)[1] ?? "").split(/^## /m)[0] ?? "";
    const m = new Map();
    for (const line of block.split("\n")) {
      const x = /^(\d+)\.\s+(.*)$/.exec(line.trim());
      if (x) m.set(Number(x[1]), x[2]);
    }
    return m;
  };
  // A ref is a Sources number or several ("1, 2"), or "arithmetic" for the
  // piece's own sum. Returns the source lines, or null when one is missing.
  const refsOf = (piece, ref) => {
    const r = String(ref ?? "").trim();
    if (!r) return [];
    if (r === "arithmetic") return ["The piece's own arithmetic"];
    const lines = sourceLines(piece.body);
    const got = r.split(",").map((n) => lines.get(Number(n.trim())));
    return got.every(Boolean) ? got : null;
  };
  for (const f of readdirSync(dir).filter((x) => x.endsWith(".md"))) {
    const at = `files/${f}`;
    const { meta, body } = parseFrontMatter(readFileSync(join(dir, f), "utf8"));
    const slug = String(meta.slug ?? f.slice(0, -3));
    const fail = (m) => failures.push(`${at}: ${m}`);
    for (const k of ["title", "dek", "story", "topic", "opened", "updated"])
      if (!meta[k]) fail(`needs ${k}`);
    for (const k of ["opened", "updated", "next_date"])
      if (meta[k] && !/^\d{4}-\d{2}-\d{2}$/.test(String(meta[k]))) fail(`${k} must be YYYY-MM-DD`);
    if (meta.next_date && !meta.next_what) fail("next_date needs next_what");
    if (!body.trim()) fail("needs a short opening under the front matter");
    const list = (v) =>
      String(v ?? "")
        .split(",")
        .map((x) => x.trim())
        .filter(Boolean);
    const pieces = list(meta.pieces);
    for (const p of pieces) if (!articles[p]) fail(`piece ${p} does not exist`);
    const docs = list(meta.research);
    for (const d of docs)
      if (!research[d] || research[d].visibility !== "public")
        fail(`research ${d} is not a public document`);
    const ids = new Set();
    const own = (id, what) => {
      if (!id) fail(`a ${what} needs an id`);
      else if (ids.has(id)) fail(`id ${id} is used twice`);
      else ids.add(id);
    };
    const statements = (Array.isArray(meta.statements) ? meta.statements : []).map((s) => {
      own(s.id, "statement");
      for (const k of ["who", "when", "said"]) if (!s[k]) fail(`statement ${s.id} needs ${k}`);
      const out = { ...s, ref: s.ref === undefined ? undefined : String(s.ref), sources: [] };
      if (s.piece) {
        const a = articles[s.piece];
        if (!a) fail(`statement ${s.id}: piece ${s.piece} does not exist`);
        else {
          if (!plainText(a.body).includes(String(s.said)))
            fail(`statement ${s.id}: its words are not in ${s.piece}`);
          const src = refsOf(a, s.ref);
          if (!src || !src.length) fail(`statement ${s.id}: source ${s.ref} is not in ${s.piece}`);
          else out.sources = src;
          out.pieceTitle = a.headline ?? a.title;
        }
      } else if (s.clip) {
        if (!/^[0-9a-f]{16}$/.test(String(s.clip))) fail(`statement ${s.id}: clip id is malformed`);
      } else fail(`statement ${s.id} needs a piece (with ref) or a clip`);
      return out;
    });
    if (statements.length < 3) fail("needs at least three statements");
    const figures = (Array.isArray(meta.figures) ? meta.figures : []).map((g) => {
      own(g.id, "figure");
      for (const k of ["figure", "what", "piece"]) if (!g[k]) fail(`figure ${g.id} needs ${k}`);
      // A short label for a graphic in a video (2026-12-09), 34 characters at most.
      if (g.label !== undefined && (typeof g.label !== "string" || g.label.length > 34))
        fail(`figure ${g.id}: label must be 34 characters or fewer`);
      const a = articles[g.piece];
      const out = { ...g, figure: String(g.figure), ref: String(g.ref ?? ""), sources: [] };
      if (a) {
        if (!plainText(a.body.split(/^## Sources\s*$/m)[0]).includes(out.figure))
          fail(`figure ${g.id}: ${out.figure} is not in ${g.piece}`);
        const src = refsOf(a, g.ref);
        if (!src || !src.length) fail(`figure ${g.id}: source ${g.ref} is not in ${g.piece}`);
        else out.sources = src;
        out.pieceTitle = a.headline ?? a.title;
      } else if (g.piece) fail(`figure ${g.id}: piece ${g.piece} does not exist`);
      return out;
    });
    const timeline = (Array.isArray(meta.timeline) ? meta.timeline : []).map((t) => {
      if (!t.when || !t.what) fail("a timeline line needs when and what");
      if (t.piece && !articles[t.piece]) fail(`timeline: piece ${t.piece} does not exist`);
      return { ...t, when: String(t.when), what: String(t.what) };
    });
    const known = new Set([...statements.map((s) => s.id), ...figures.map((g) => g.id)]);
    const contradictions = (Array.isArray(meta.contradictions) ? meta.contradictions : []).map(
      (c) => {
        own(c.id, "contradiction");
        for (const k of ["title", "a", "b", "status", "note"])
          if (!c[k]) fail(`contradiction ${c.id} needs ${k}`);
        for (const k of ["a", "b"])
          if (c[k] && !known.has(c[k])) fail(`contradiction ${c.id}: ${c[k]} is not in the file`);
        if (c.a && c.a === c.b) fail(`contradiction ${c.id} sets a statement against itself`);
        if (c.status && !FILE_STATUSES.includes(c.status))
          fail(`contradiction ${c.id}: status must be ${FILE_STATUSES.join(", ")}`);
        return c;
      },
    );
    const open = (Array.isArray(meta.open) ? meta.open : []).map((o) => String(o.question ?? ""));
    if (open.some((q) => !q)) fail("an open line needs a question");
    out[slug] = {
      slug,
      kind: "File",
      title: String(meta.title ?? slug),
      dek: String(meta.dek ?? ""),
      story: String(meta.story ?? ""),
      topic: String(meta.topic ?? ""),
      opened: String(meta.opened ?? ""),
      updated: String(meta.updated ?? ""),
      next_date: meta.next_date ? String(meta.next_date) : undefined,
      next_what: meta.next_what ? String(meta.next_what) : undefined,
      pieces,
      research: docs,
      statements,
      figures,
      timeline,
      contradictions,
      open,
      body,
    };
  }
  return out;
}

function build() {
  const research = {};
  for (const [dir, visibility] of [
    ["research", "public"],
    ["research-held", "held"],
  ]) {
    for (const f of mdFiles(dir)) {
      const { meta, body } = parseFrontMatter(readFileSync(join(CONTENT, dir, f), "utf8"));
      const id = String(meta.id ?? f.slice(0, -3));
      research[id] = {
        id,
        title: String(meta.title ?? id),
        kind: String(meta.kind ?? "Research"),
        topic: String(meta.topic ?? "Other"),
        date: String(meta.date ?? ""),
        shelf: String(meta.shelf ?? ""),
        listed: meta.listed_in_library === true,
        visibility,
        body,
      };
    }
  }

  const figureFails = [];
  const articles = {};
  for (const f of mdFiles("articles")) {
    const { meta, body } = parseFrontMatter(readFileSync(join(CONTENT, "articles", f), "utf8"));
    const slug = String(meta.slug ?? f.slice(0, -3));
    articles[slug] = figures(
      `articles/${f}`,
      { ...meta, slug, kind: "Article", body },
      figureFails,
    );
  }

  const papers = {};
  for (const f of mdFiles("papers")) {
    const { meta, body } = parseFrontMatter(readFileSync(join(CONTENT, "papers", f), "utf8"));
    const slug = String(meta.slug ?? f.slice(0, -3));
    papers[slug] = figures(`papers/${f}`, { ...meta, slug, kind: "Paper", body }, figureFails);
  }

  // Earlier versions of papers, kept whole (content/papers/versions/<slug>-v<n>.md),
  // so a revised paper can show exactly what changed.
  const versions = {};
  for (const f of existsSync(join(CONTENT, "papers", "versions"))
    ? readdirSync(join(CONTENT, "papers", "versions"))
        .filter((x) => x.endsWith(".md"))
        .sort()
    : []) {
    const m = /^(.+)-v(\d+)\.md$/.exec(f);
    if (!m) continue;
    const { meta, body } = parseFrontMatter(
      readFileSync(join(CONTENT, "papers", "versions", f), "utf8"),
    );
    (versions[m[1]] ??= []).push({ n: Number(m[2]), date: String(meta.date ?? ""), body });
  }
  for (const list of Object.values(versions)) list.sort((a, b) => a.n - b.n);

  // Verbatim or nothing.
  const normal = new Map();
  const failures = [...figureFails];
  let checked = 0;

  // Spoken cards (content/spoken/<paper>.md): a paper decanted into pieces
  // of about a minute, to be read aloud. Each names the passage it compresses,
  // and that passage must be in the paper word for word, so a card can always
  // be traced back to what it shortens.
  const spoken = {};
  for (const f of existsSync(join(CONTENT, "spoken")) ? mdFiles("spoken") : []) {
    const { meta, body } = parseFrontMatter(readFileSync(join(CONTENT, "spoken", f), "utf8"));
    const slug = String(meta.paper ?? f.slice(0, -3));
    const p = papers[slug];
    if (!p) {
      failures.push(`spoken/${f}: names no paper (${slug})`);
      continue;
    }
    const cards = parseSpoken(body);
    const whole = verbatimNormal(p.body).replace(/\s+/g, " ");
    for (const c of cards) {
      checked++;
      if (!c.body) failures.push(`spoken/${f}: "${c.title}" has no text`);
      if (!c.from) failures.push(`spoken/${f}: "${c.title}" names no passage (From:)`);
      else if (!whole.includes(verbatimNormal(c.from).replace(/\s+/g, " ")))
        failures.push(
          `spoken/${f}: "${c.title}" — From: not verbatim in ${slug}: "${c.from.slice(0, 90)}"`,
        );
    }
    spoken[slug] = cards;
  }
  // Theories (content/theories/): a named idea stated formally. Their body is
  // written in the article dialect, so every <q> is checked the same way, and
  // the parts that make a theory more than a concept must all be present.
  const theories = {};
  const THEORY_SECTIONS = [
    "Definition",
    "Mechanism",
    "Evidence",
    "Measures",
    "Protocol",
    "Scope",
    "Counter-evidence",
  ];
  const GRADES = ["Strong", "Moderate", "Proposed"];
  for (const f of existsSync(join(CONTENT, "theories")) ? mdFiles("theories") : []) {
    const { meta, body } = parseFrontMatter(readFileSync(join(CONTENT, "theories", f), "utf8"));
    const slug = String(meta.slug ?? f.slice(0, -3));
    const heads = [...body.matchAll(/^## (.+)$/gm)].map((m) => m[1].trim());
    for (const need of THEORY_SECTIONS)
      if (!heads.includes(need)) failures.push(`theories/${f}: missing the "## ${need}" section`);
    if (!heads.includes("Prior work"))
      failures.push(
        `theories/${f}: missing the "## Prior work" section (what already has a name, and what this adds)`,
      );
    // Primary references, numbered in order. A proposition names the ones it
    // rests on ("refs": "1,3"), and its grade sets how many it needs: Strong
    // means measured directly in at least two independent studies, Moderate
    // that it follows from established findings (at least one named),
    // Proposed that it is not yet tested.
    const references = (Array.isArray(meta.references) ? meta.references : []).map((r) => ({
      text: String(r.text ?? ""),
      ...(r.url ? { url: String(r.url) } : {}),
      read: String(r.read ?? ""),
    }));
    if (!references.length) failures.push(`theories/${f}: lists no references`);
    for (const [i, r] of references.entries()) {
      if (!r.text) failures.push(`theories/${f}: reference ${i + 1} has no text`);
      // What was actually read, said on the page: never imply a paper was
      // read in full when only its abstract, or a secondary account, was.
      if (!["full", "abstract", "secondary"].includes(r.read))
        failures.push(
          `theories/${f}: reference ${i + 1} must say what was read (read: full | abstract | secondary)`,
        );
    }
    const NEEDS = { Strong: 2, Moderate: 1, Proposed: 0 };
    const props = (Array.isArray(meta.propositions) ? meta.propositions : []).map((p) => ({
      ...p,
      refs: String(p.refs ?? "")
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean)
        .map(Number),
    }));
    if (!props.length) failures.push(`theories/${f}: states no propositions`);
    for (const [i, p] of props.entries()) {
      const at = `theories/${f}: proposition ${i + 1}`;
      if (!p.statement) failures.push(`${at} has no statement`);
      if (!GRADES.includes(p.grade))
        failures.push(`${at} grade must be one of ${GRADES.join(", ")}`);
      for (const n of p.refs)
        if (!Number.isInteger(n) || n < 1 || n > references.length)
          failures.push(`${at} cites reference ${n}, which is not in the list`);
      const need = NEEDS[p.grade] ?? 0;
      if (new Set(p.refs).size < need)
        failures.push(
          `${at} is graded ${p.grade} and needs at least ${need} reference${need > 1 ? "s" : ""}`,
        );
    }
    const cycle = (Array.isArray(meta.cycle) ? meta.cycle : [])
      .map((c) => String(c.step ?? ""))
      .filter(Boolean);
    if (cycle.length && (cycle.length < 3 || cycle.length > 8))
      failures.push(`theories/${f}: a cycle has 3 to 8 steps`);
    if (
      meta.cycle_cut !== undefined &&
      !(Number.isInteger(meta.cycle_cut) && meta.cycle_cut >= 1 && meta.cycle_cut <= cycle.length)
    )
      failures.push(`theories/${f}: cycle_cut must name one of the cycle's steps`);
    if (!meta.claim) failures.push(`theories/${f}: states no claim`);
    if (meta.doi !== undefined && !/^10\.\d{4,9}\/\S+$/.test(String(meta.doi)))
      failures.push(`theories/${f}: doi must look like 10.xxxx/…`);
    theories[slug] = {
      ...meta,
      slug,
      kind: "Theory",
      body,
      propositions: props,
      references,
      ...(cycle.length ? { cycle } : {}),
    };
  }

  // Methods (content/methods/, 2026-11-28): a theory's protocol made into
  // something to run. Each names the theory it comes from, carries the steps
  // for a person and the exact instruction for a model (one fenced block under
  // "## The instruction"), a worked example and where it fails.
  const methods = {};
  const METHOD_SECTIONS = [
    "What it rests on",
    "Steps",
    "The instruction",
    "Worked example",
    "Where it fails",
  ];
  for (const f of existsSync(join(CONTENT, "methods")) ? mdFiles("methods") : []) {
    const { meta, body } = parseFrontMatter(readFileSync(join(CONTENT, "methods", f), "utf8"));
    const slug = String(meta.slug ?? f.slice(0, -3));
    const at = `methods/${f}`;
    const heads = [...body.matchAll(/^## (.+)$/gm)].map((m) => m[1].trim());
    for (const need of METHOD_SECTIONS)
      if (!heads.includes(need)) failures.push(`${at}: missing the "## ${need}" section`);
    for (const k of [
      "title",
      "dek",
      "theory",
      "glance_formula",
      "use_when",
      "input",
      "output",
      "date",
    ])
      if (!meta[k]) failures.push(`${at}: needs ${k}`);
    if (!Number.isInteger(meta.version) || meta.version < 1)
      failures.push(`${at}: version must be a whole number from 1`);
    if (meta.theory && !theories[meta.theory])
      failures.push(`${at}: theory ${meta.theory} does not exist`);
    const inst = /^## The instruction\s*$[\s\S]*?^```[a-z]*\n([\s\S]*?)^```/m.exec(body);
    if (!inst)
      failures.push(`${at}: "## The instruction" needs one fenced block, the instruction itself`);
    const steps = (Array.isArray(meta.steps) ? meta.steps : [])
      .map((x) => String(x.step ?? ""))
      .filter(Boolean);
    if (steps.length < 3) failures.push(`${at}: needs at least three steps`);
    methods[slug] = {
      ...meta,
      slug,
      kind: "Method",
      body,
      steps,
      instruction: inst?.[1]?.trimEnd() ?? "",
    };
  }

  // Probes (content/probes/, 2026-11-28): the author's ideas in progress —
  // story ideas, scenes, characters, short probes, poems and lyrics, notes on
  // what is being built. Less formal than the rest: a title, a form, a stage,
  // a one-line summary and the body; what sparked it, where there is a source.
  const probes = {};
  const PROBE_FORMS = [
    "Story idea",
    "Scene",
    "Character",
    "Probe",
    "Poem",
    "Lyrics",
    "Build note",
    "Concept",
  ];
  const PROBE_STAGES = ["Seed", "Draft", "Finished"];
  for (const f of existsSync(join(CONTENT, "probes")) ? mdFiles("probes") : []) {
    const { meta, body } = parseFrontMatter(readFileSync(join(CONTENT, "probes", f), "utf8"));
    const slug = String(meta.slug ?? f.slice(0, -3));
    const at = `probes/${f}`;
    for (const k of ["title", "dek", "form", "stage", "date"])
      if (!meta[k]) failures.push(`${at}: needs ${k}`);
    if (meta.form && !PROBE_FORMS.includes(meta.form))
      failures.push(`${at}: form must be one of ${PROBE_FORMS.join(", ")}`);
    if (meta.stage && !PROBE_STAGES.includes(meta.stage))
      failures.push(`${at}: stage must be one of ${PROBE_STAGES.join(", ")}`);
    if (meta.theory && !theories[meta.theory])
      failures.push(`${at}: theory ${meta.theory} does not exist`);
    if (!body.trim()) failures.push(`${at}: the body is empty`);
    probes[slug] = { ...meta, slug, kind: "Probe", body };
  }

  // Proposals (content/proposals/, 2026-11-30): an idea for how something
  // could be done differently, explored and argued from sources, with a demo
  // where one helps. The body is in the article dialect: a numbered Sources
  // list every [n] must fall inside, and a section that meets the objections.
  const proposals = {};
  for (const f of existsSync(join(CONTENT, "proposals")) ? mdFiles("proposals") : []) {
    const { meta, body } = parseFrontMatter(readFileSync(join(CONTENT, "proposals", f), "utf8"));
    const slug = String(meta.slug ?? f.slice(0, -3));
    const at = `proposals/${f}`;
    for (const k of ["title", "dek", "topic", "date", "glance_words", "glance_sentence"])
      if (!meta[k]) failures.push(`${at}: needs ${k}`);
    const src = body.split(/^## Sources\s*$/m)[1];
    if (src === undefined) failures.push(`${at}: needs a ## Sources list`);
    const nSources = ((src ?? "").match(/^\d+\.\s/gm) || []).length;
    const prose = body.split(/^## Sources\s*$/m)[0] ?? "";
    for (const m of prose.matchAll(/\[(\d+)\]/g))
      if (+m[1] < 1 || +m[1] > nSources)
        failures.push(`${at}: [${m[1]}] is not in its ${nSources} sources`);
    if (!/^## .*objection/im.test(prose)) failures.push(`${at}: needs a section on the objections`);
    proposals[slug] = { ...meta, slug, kind: "Proposal", body };
  }

  const files = storyFiles(articles, research, failures);
  const stories = storyList(articles, files, failures);
  const brand = brandBook(failures);

  for (const a of Object.values(articles))
    if (a.news !== undefined && ![true, false, "true", "false"].includes(a.news))
      failures.push(`articles/${a.slug}: news must be true or false`);
  // A short headline (2026-12-05): 70 characters or fewer, and required for a
  // news piece whose title runs longer, since lists, search results and news
  // readers cut long titles off.
  for (const a of Object.values(articles)) {
    const news = a.news === true || a.news === "true";
    if (a.headline !== undefined && (!String(a.headline).trim() || String(a.headline).length > 70))
      failures.push(`articles/${a.slug}: headline must be 70 characters or fewer`);
    if (news && !a.withdrawn && String(a.title).length > 70 && !a.headline)
      failures.push(
        `articles/${a.slug}: a news piece with a title over 70 characters needs a headline`,
      );
  }
  // Dated updates (2026-12-05): a real date on or after the piece's own, and
  // what changed in at most 700 characters.
  for (const a of Object.values(articles)) {
    if (a.updates === undefined) continue;
    if (!Array.isArray(a.updates) || !a.updates.length) {
      failures.push(`articles/${a.slug}: updates must be a list of date and text`);
      continue;
    }
    a.updates = a.updates.map((u, i) => {
      const where = `articles/${a.slug}: update ${i + 1}`;
      const date = String(u.date ?? "");
      const text = String(u.text ?? "").trim();
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(date)))
        failures.push(`${where} needs a date, YYYY-MM-DD`);
      else if (date < String(a.date)) failures.push(`${where} is dated before the piece`);
      if (!text) failures.push(`${where} needs text: what changed`);
      if (text.length > 700) failures.push(`${where} is over 700 characters`);
      return { date, text };
    });
  }
  // A follow-up date for a news piece (2026-12-01): a real date, with why.
  for (const a of Object.values(articles)) {
    if (a.follow_up === undefined) continue;
    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(String(a.follow_up)) ||
      Number.isNaN(Date.parse(String(a.follow_up)))
    )
      failures.push(`articles/${a.slug}: follow_up must be a date, YYYY-MM-DD`);
    if (!a.follow_up_note)
      failures.push(`articles/${a.slug}: follow_up needs a follow_up_note saying why`);
  }
  // Zoom levels (2026-12-06, the author's nesting method): a piece may name
  // the piece one level out (zoom_out, one slug) and the pieces one level in
  // (zoom_in, slugs separated by commas). Each must be a live article, the
  // pair must name each other, and the outer piece must cite the inner one in
  // its text or Sources, so it rests on it rather than retelling it.
  for (const a of Object.values(articles)) {
    const list = (v) =>
      v === undefined
        ? []
        : String(v)
            .split(",")
            .map((x) => x.trim())
            .filter(Boolean);
    if (a.zoom_in !== undefined) a.zoom_in = list(a.zoom_in);
    if (a.zoom_out !== undefined) {
      const out = list(a.zoom_out);
      if (out.length !== 1)
        failures.push(`articles/${a.slug}: zoom_out names one piece, the one a level out`);
      a.zoom_out = out[0];
    }
  }
  for (const a of Object.values(articles)) {
    for (const inner of a.zoom_in ?? []) {
      const b = articles[inner];
      if (!b) {
        failures.push(`articles/${a.slug}: zoom_in ${inner} is not an article`);
        continue;
      }
      if (b.zoom_out !== a.slug)
        failures.push(
          `articles/${a.slug}: zoom_in ${inner}, but ${inner} does not name it as zoom_out`,
        );
      if (!a.body.includes(`/articles/${inner}`))
        failures.push(
          `articles/${a.slug}: zooms in to ${inner} but never cites /articles/${inner}`,
        );
    }
    if (a.zoom_out) {
      const b = articles[a.zoom_out];
      if (!b) failures.push(`articles/${a.slug}: zoom_out ${a.zoom_out} is not an article`);
      else if (!(b.zoom_in ?? []).includes(a.slug))
        failures.push(
          `articles/${a.slug}: zoom_out ${a.zoom_out}, but it does not name this piece in zoom_in`,
        );
    }
  }
  for (const a of Object.values(articles))
    if (a.theory && !theories[a.theory])
      failures.push(`articles/${a.slug}: theory ${a.theory} does not exist`);
  // Every article is an Essay (it argues one of the author's ideas) or a Brief
  // (it answers one question from the evidence), and its Library row agrees.
  {
    const rows = new Map(readJson("library.json").map((r) => [r.route, r]));
    for (const a of Object.values(articles)) {
      if (a.form !== "Essay" && a.form !== "Brief")
        failures.push(`articles/${a.slug}: form must be "Essay" or "Brief"`);
      // Every essay and brief opens with its short version (2026-11-26), as
      // theories do. (Briefs published from the workspace live in D1 and are
      // not checked here.)
      if (a.form === "Essay" || a.form === "Brief")
        for (const k of ["glance_words", "glance_formula", "glance_sentence", "glance_aloud"])
          if (!a[k]) failures.push(`articles/${a.slug}: an essay needs ${k} (its short version)`);
      // Every essay carries its skeleton (2026-11-27): the argument as a chain
      // of moves. A move's refs must be numbers in its Sources list, or
      // "record" where it rests on quoted research documents.
      if (a.form === "Essay" || a.form === "Brief") {
        const moves = Array.isArray(a.build) ? a.build : [];
        if (moves.length < 4)
          failures.push(
            `articles/${a.slug}: an essay or brief needs a build of at least four moves`,
          );
        const srcPart = String(a.body).split(/^## Sources\s*$/m)[1] ?? "";
        const nSources = (srcPart.match(/^\d+\.\s/gm) || []).length;
        moves.forEach((m, i) => {
          const [role, text, refs = ""] = String(m.move ?? "").split("|");
          if (!role?.trim() || !text?.trim())
            failures.push(`articles/${a.slug}: build move ${i + 1} needs "Role|what it says|refs"`);
          for (const r of refs
            .split(",")
            .map((x) => x.trim())
            .filter(Boolean)) {
            if (r === "record") {
              if (!/<q doc=/.test(a.body))
                failures.push(
                  `articles/${a.slug}: build move ${i + 1} says "record" but the essay quotes no record document`,
                );
            } else if (!/^\d+$/.test(r) || +r < 1 || +r > nSources)
              failures.push(
                `articles/${a.slug}: build move ${i + 1} cites [${r}], not in its ${nSources} sources`,
              );
          }
        });
      }
      const row = rows.get(`/articles/${a.slug}`);
      if (row && ["Essay", "Brief", "Article"].includes(row.kind) && row.kind !== a.form)
        failures.push(
          `library.json /articles/${a.slug}: kind ${row.kind} but the article says ${a.form}`,
        );
    }
  }
  for (const p of Object.values(papers)) {
    {
      // A paper's skeleton (2026-11-27): refs are reference numbers, author
      // names found in its reference list, or "series" for the series papers.
      const moves = Array.isArray(p.build) ? p.build : [];
      if (moves.length < 4)
        failures.push(`papers/${p.slug}: a paper needs a build of at least four moves`);
      const refPart = String(p.body)
        .split(/^## (?:References|Papers in the series)/m)
        .slice(1)
        .join(" ");
      moves.forEach((m, i) => {
        const [role, text, refs = ""] = String(m.move ?? "").split("|");
        if (!role?.trim() || !text?.trim())
          failures.push(`papers/${p.slug}: build move ${i + 1} needs "Role|what it says|refs"`);
        for (const r of refs
          .split(",")
          .map((x) => x.trim())
          .filter(Boolean)) {
          const ok =
            r === "series" || (/^\d+$/.test(r) ? refPart.includes(`[${r}]`) : refPart.includes(r));
          if (!ok)
            failures.push(
              `papers/${p.slug}: build move ${i + 1} cites ${r}, not in its references`,
            );
        }
      });
    }
    for (const k of ["glance_words", "glance_formula", "glance_sentence", "glance_aloud"])
      if (!p[k]) failures.push(`papers/${p.slug}: a paper needs ${k} (its short version)`);
    if (p.theory && !theories[p.theory])
      failures.push(`papers/${p.slug}: theory ${p.theory} does not exist`);
    for (const j of String(p.joins ?? "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean))
      if (!theories[j]) failures.push(`papers/${p.slug}: joins theory ${j}, which does not exist`);
    if (p.doi !== undefined && !/^10\.\d{4,9}\/\S+$/.test(String(p.doi)))
      failures.push(`papers/${p.slug}: doi must look like 10.xxxx/…`);
  }
  // A theory may name another as related; the link must land.
  for (const t of Object.values(theories))
    for (const r of Array.isArray(t.related) ? t.related : [])
      if (String(r.route ?? "").startsWith("/theories/") && !theories[r.route.slice(10)])
        failures.push(`theories/${t.slug}: related theory ${r.route} does not exist`);

  // The term standard (2026-11-23): every coined term in terms.json carries a
  // full entry — the sentence an answer engine lifts ("X is …"), how to say
  // it, where the word comes from, when and where it was coined, a plain
  // English handle, the everyday questions it answers, two examples, how it
  // differs from the nearest existing names, related entries that resolve,
  // and the date of the prior-use check.
  const termList = readJson("terms.json");
  const conceptRoutes = new Set([
    ...termList.map((t) => `/concepts/${t.id}`),
    "/concepts/cpai",
    "/concepts/the-overhearer",
  ]);
  for (const t of termList) {
    const at = `terms.json ${t.id}`;
    const def = String(t.definition ?? "");
    if (!def.toLowerCase().startsWith(String(t.title).toLowerCase()))
      failures.push(`${at}: definition must open with the term ("${t.title} is …")`);
    if (def.split(/\s+/).length > 45) failures.push(`${at}: definition over 45 words`);
    for (const k of ["say", "etymology", "plain", "checked"])
      if (!t[k]) failures.push(`${at}: needs "${k}"`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(t.coined ?? "")))
      failures.push(`${at}: coined must be a date (YYYY-MM-DD)`);
    if (
      !Array.isArray(t.questions) ||
      t.questions.length < 2 ||
      t.questions.some((q) => !/\?$/.test(q))
    )
      failures.push(`${at}: needs at least two questions, each ending in "?"`);
    if (!Array.isArray(t.examples) || t.examples.length < 2)
      failures.push(`${at}: needs at least two examples`);
    if (!Array.isArray(t.differs) || !t.differs.length || t.differs.some((d) => !d.term || !d.how))
      failures.push(`${at}: needs at least one "differs" entry (term and how)`);
    for (const r of Array.isArray(t.related) ? t.related : [])
      if (
        !(r.startsWith("/theories/") ? theories[r.slice(10)] : conceptRoutes.has(r)) ||
        r === `/concepts/${t.id}`
      )
        failures.push(`${at}: related ${r} does not resolve`);
  }

  // A coined word's symbol (2026-11-29), its mark: two letters drawn like
  // the logomark. Every coined word has one; the first letter is the word's
  // (past a leading "The"), the second comes later in it, and no two match.
  {
    const seen = new Map();
    for (const t of termList) {
      const at = `terms.json ${t.id}`;
      const sym = t.symbol;
      if (typeof sym !== "string" || !/^[A-Z][a-z]$/.test(sym)) {
        failures.push(`${at}: needs a symbol, a capital and a small letter ("Nc")`);
        continue;
      }
      const word = String(t.title)
        .replace(/^the\s+/i, "")
        .toLowerCase();
      if (word[0] !== sym[0].toLowerCase() || !word.slice(1).includes(sym[1]))
        failures.push(`${at}: symbol ${sym} must start as the word does and take a later letter`);
      if (seen.has(sym)) failures.push(`${at}: symbol ${sym} is also ${seen.get(sym)}'s`);
      seen.set(sym, t.id);
    }
  }

  // A coined word's roots (2026-11-29), drawn as its cover: two "root|meaning"
  // pairs whose roots spell the word and whose meanings are in its etymology.
  for (const t of termList) {
    if (t.roots === undefined) continue;
    const at = `terms.json ${t.id}`;
    const r = Array.isArray(t.roots) ? t.roots.map((x) => String(x).split("|")) : [];
    if (r.length !== 2 || r.some((x) => x.length !== 2 || !x[0] || !x[1]))
      failures.push(`${at}: roots must be two "root|meaning" pairs`);
    else {
      if (
        r
          .map((x) => x[0])
          .join("")
          .toLowerCase() !== String(t.title).toLowerCase()
      )
        failures.push(`${at}: roots must spell the word`);
      for (const [, meaning] of r)
        if (
          !String(t.etymology ?? "")
            .toLowerCase()
            .includes(meaning.toLowerCase())
        )
          failures.push(`${at}: root meaning "${meaning}" is not in its etymology`);
    }
  }

  // Covers (2026-11-29, docs/blackbox/COVERS.md): each listed piece's cover,
  // a chart drawn from its own words. A cover names a known unit, and every
  // word of three letters or more and every figure it shows must be in the
  // piece's own file, so a cover can only say what the piece says.
  const covers = readJson("covers.json");
  {
    const UNITS = new Set(COVER_UNITS);
    // Operators between words are drawn, not words of the piece.
    const NOT_SHOWN = new Set(["+", "−", "=", "→", ">", "×", "≠", "%", ""]);
    const leaves = (v, key, out) => {
      if (["unit", "tick", "plain"].includes(key)) return out;
      if (typeof v === "string") {
        if (!NOT_SHOWN.has(v)) out.push(v);
      } else if (Array.isArray(v)) for (const x of v) leaves(x, "", out);
      else if (v && typeof v === "object")
        for (const [k, x] of Object.entries(v)) leaves(x, k, out);
      return out;
    };
    for (const [key, spec] of Object.entries(covers)) {
      const at = `covers.json ${key}`;
      if (!UNITS.has(spec.unit)) failures.push(`${at}: unknown unit ${spec.unit}`);
      const [section, slug] = key.split("/");
      const file = [join(CONTENT, `${key}.md`), join(CONTENT, "pages", `paper-${slug}.html`)].find(
        (f) => existsSync(f),
      );
      if (
        !file ||
        !["articles", "papers", "theories", "methods", "probes", "proposals"].includes(section)
      ) {
        failures.push(`${at}: no such piece`);
        continue;
      }
      const body = readFileSync(file, "utf8").toLowerCase().replace(/’/g, "'");
      for (const t of leaves(spec, "", [])) {
        for (const w of t.match(/[A-Za-zÀ-ÿ'’-]{3,}/g) ?? []) {
          const word = w
            .toLowerCase()
            .replace(/’/g, "'")
            .replace(/^[-']+|[-']+$/g, "");
          if (!body.includes(word)) failures.push(`${at}: "${word}" is not in the piece`);
        }
        for (const num of t.match(/\d[\d.,–]*\d|\d/g) ?? [])
          if (!body.includes(num)) failures.push(`${at}: ${num} is not in the piece`);
      }
    }
  }

  for (const a of [...Object.values(articles), ...Object.values(theories)]) {
    for (const m of a.body.matchAll(/<q\s+([^>]*)>([\s\S]*?)<\/q>/g)) {
      checked++;
      const doc = /doc="([^"]*)"/.exec(m[1])?.[1];
      const src = doc ? research[doc] : undefined;
      if (!src) {
        failures.push(`${a.slug}: <q> names no stored document (${doc ?? "none"})`);
        continue;
      }
      if (!normal.has(doc)) normal.set(doc, verbatimNormal(src.body));
      if (!normal.get(doc).includes(verbatimNormal(m[2]))) {
        failures.push(`${a.slug}: not verbatim in ${doc}: "${m[2].slice(0, 90)}"`);
      }
    }
    // A pull quote is a quotation too: its text, less the curly quotes the
    // figure wraps it in, must be in the document it names.
    for (const m of a.body.matchAll(
      /<figure\s+data-kind="pull"([^>]*)>\n([\s\S]*?)\n<\/figure>/g,
    )) {
      checked++;
      const doc = /doc="([^"]*)"/.exec(m[1])?.[1];
      const src = doc ? research[doc] : undefined;
      const text = m[2].trim().replace(/^[“"]|[”"]$/g, "");
      if (!src) failures.push(`${a.slug}: pull quote names no stored document (${doc ?? "none"})`);
      else {
        if (!normal.has(doc)) normal.set(doc, verbatimNormal(src.body));
        if (!normal.get(doc).includes(verbatimNormal(text)))
          failures.push(`${a.slug}: pull quote not verbatim in ${doc}: "${text.slice(0, 90)}"`);
      }
    }
    for (const m of a.body.matchAll(/\]\(doc:([^)\s]+)\)/g)) {
      if (!research[m[1]]) failures.push(`${a.slug}: links to a missing document ${m[1]}`);
    }
    for (const b of a.based_on ?? []) {
      if (!research[b.id]) failures.push(`${a.slug}: based on a missing document ${b.id}`);
    }
  }
  // Terms we use (2026-11-30): standard terms the site relies on and did not
  // coin, each with a sourced definition, how the site uses it, and the pieces
  // that use it, found here by matching the term and its aliases in prose.
  // A term earns a page only when at least two public pieces use it.
  const glossary = readJson("glossary.json");
  {
    const prose = (body) =>
      String(body ?? "")
        .split(/\n## (?:Sources|References)\b/)[0]
        .toLowerCase();
    const pieces = [
      ...Object.values(articles).map((a) => ({
        route: `/articles/${a.slug}`,
        title: a.title,
        kind: a.form ?? "Essay",
        text: prose(a.body),
      })),
      ...Object.values(theories).map((t) => ({
        route: `/theories/${t.slug}`,
        title: t.title,
        kind: "Theory",
        text: prose(`${t.claim}\n${t.body}`),
      })),
      ...Object.values(papers).map((p) => ({
        route: `/papers/${p.slug}`,
        title: p.title,
        kind: "Essay",
        text: prose(p.body),
      })),
      ...Object.values(methods).map((m) => ({
        route: `/methods/${m.slug}`,
        title: m.title,
        kind: "Method",
        text: prose(m.body),
      })),
      ...Object.values(research)
        .filter((r) => r.visibility === "public")
        .map((r) => ({
          route: `/p/${r.id}`,
          title: r.title,
          kind: "Research",
          text: prose(r.body),
        })),
    ];
    const word = (c) => !!c && /[\p{L}\p{N}]/u.test(c);
    const has = (text, phrase) => {
      const n = phrase.toLowerCase();
      for (let at = text.indexOf(n); at >= 0; at = text.indexOf(n, at + 1)) {
        const end = at + n.length;
        if (word(text[at - 1])) continue;
        if (!word(text[end]) || (text[end] === "s" && !word(text[end + 1]))) return true;
      }
      return false;
    };
    const ids = new Set();
    for (const g of glossary) {
      const at = `glossary.json ${g.id}`;
      if (!/^[a-z0-9-]+$/.test(String(g.id ?? "")))
        failures.push(`${at}: needs an id of small letters and dashes`);
      if (ids.has(g.id)) failures.push(`${at}: id used twice`);
      ids.add(g.id);
      const def = String(g.definition ?? "");
      const opening = def.toLowerCase().replace(/^(a|an|the)\s+/, "");
      if (!opening.startsWith(String(g.term ?? "").toLowerCase()))
        failures.push(`${at}: definition must open with the term ("${g.term} is …")`);
      if (def.split(/\s+/).length > 45) failures.push(`${at}: definition over 45 words`);
      if (!g.source?.name || !/^https:\/\//.test(String(g.source?.url ?? "")))
        failures.push(`${at}: needs a source with a name and an https address`);
      if (!g.use) failures.push(`${at}: needs "use", how the site uses the term`);
      for (const b of Array.isArray(g.builds) ? g.builds : [])
        if (!String(b.route ?? "").startsWith("/theories/") || !theories[b.route.slice(10)])
          failures.push(`${at}: builds ${b.route} is not a theory`);
      const phrases = [g.term, ...(Array.isArray(g.aliases) ? g.aliases : [])];
      g.appears = pieces
        .filter((p) => phrases.some((ph) => has(p.text, ph)))
        .map(({ route, title, kind }) => ({ route, title, kind }));
      if (g.appears.length < 2)
        failures.push(
          `${at}: used in ${g.appears.length} public piece(s); a term needs two to have a page`,
        );
    }
  }

  // `scripts/new-piece.mjs` writes "TODO:" where a person has to write; an
  // unfinished piece cannot ship (2026-12-01).
  for (const dir of ["articles", "theories", "methods", "research", "proposals", "probes"])
    for (const f of mdFiles(dir))
      if (readFileSync(join(CONTENT, dir, f), "utf8").includes("TODO:"))
        failures.push(`${dir}/${f}: still has a TODO: to fill`);
  for (const f of ["library.json", "research-index.json"])
    if (readFileSync(join(CONTENT, f), "utf8").includes("TODO:"))
      failures.push(`${f}: still has a TODO: to fill`);

  // Stale marks: record on request, else check against the record.
  const recordPath = join(CONTENT, CHECKED_FILE);
  const record = existsSync(recordPath) ? JSON.parse(readFileSync(recordPath, "utf8")) : {};
  const markArg = process.argv.find((x) => x.startsWith("--mark-checked"));
  if (markArg) {
    const one = markArg.includes("=") ? markArg.split("=")[1] : "";
    let n = 0;
    for (const { route, piece } of checkablePieces(articles, theories)) {
      if (one && !route.endsWith(`/${one}`)) continue;
      const deps = sourceDeps(piece).filter((id) => research[id]);
      if (!deps.length) continue;
      record[route] = Object.fromEntries(deps.map((id) => [id, docHash(research[id].body)]));
      n++;
    }
    const sorted = Object.fromEntries(
      Object.keys(record)
        .sort()
        .map((k) => [k, record[k]]),
    );
    writeFileSync(recordPath, `${JSON.stringify(sorted, null, 1)}\n`);
    console.log(`checked-sources: recorded ${n} piece${n === 1 ? "" : "s"}`);
  }
  const marks = staleMarks(checkablePieces(articles, theories), research, record);
  for (const route of marks.unrecorded)
    failures.push(
      `${route}: quotes or rests on the record but has no entry in ${CHECKED_FILE}; check it, then run node scripts/build-content.mjs --mark-checked=${route.split("/").pop()}`,
    );

  if (failures.length) {
    console.error(`content: ${failures.length} of ${checked} checks failed — nothing publishes:`);
    for (const f of failures) console.error(`  ${f}`);
    process.exit(1);
  }

  // Hand-built pages ported as-is (docs/blackbox/README.md: "Three concepts
  // and one open problem have hand-built long pages; port them as-is"), plus
  // About. Each file opens with a <!--meta {json} --> line naming its route.
  const pages = {};
  for (const f of readdirSync(join(CONTENT, "pages"))
    .filter((x) => x.endsWith(".html"))
    .sort()) {
    const text = readFileSync(join(CONTENT, "pages", f), "utf8");
    const m = /^<!--meta (.*?) -->\n/.exec(text);
    if (!m) {
      console.error(`content: pages/${f} has no meta line`);
      process.exit(1);
    }
    const meta = JSON.parse(m[1]);
    pages[meta.route] = { ...meta, body: text.slice(m[0].length) };
  }

  const store = {
    library: derivedLibrary(readJson("library.json"), articles, theories),
    questions: readJson("questions.json"),
    figures: readJson("key-figures.json"),
    terms: readJson("terms.json"),
    glossary,
    problems: readJson("problems.json"),
    timeline: readJson("topic-timeline.json"),
    research,
    articles,
    papers,
    spoken,
    versions,
    theories,
    methods,
    probes,
    proposals,
    files,
    stories,
    brand,
    covers,
    pages,
    // Per-article details the hand-built prototype pages carry and the
    // Markdown export did not: short contents labels, the named sources, the
    // "one of a pair" note, curated read-next picks.
    articleExtras: readJson("article-extras.json"),
    prompts: readPrompts(),
    // The writing standard (docs/writing-process.md, 5 December 2026) and
    // then the essay contract, whole: the workspace's instructions to Claude
    // are these files, so the standard and the drafter cannot drift apart.
    // Where they disagree, the writing standard wins; it comes first.
    contract: `${readFileSync(join(ROOT, "..", "..", "docs", "writing-process.md"), "utf8")}\n\n---\n\n${readFileSync(join(ROOT, "..", "..", "docs", "blackbox", "ESSAY-CONTRACT.md"), "utf8")}`,
    verified: { quotes: checked },
    // Pieces whose quoted or cited documents changed since they were checked.
    stale: marks.stale,
  };
  const fieldFail = applyFields(store, readJson("fields.json"));
  // Series (2026-12-01): a piece may belong to a named series; only these.
  for (const [slug, a] of Object.entries(store.articles))
    if (a.series !== undefined && !["checked"].includes(String(a.series)))
      fieldFail.push(`article ${slug}: unknown series "${a.series}" (known: checked)`);
  if (fieldFail.length) {
    console.error("content: fields (fields.json):");
    for (const f of fieldFail) console.error(`  ${f}`);
    process.exit(1);
  }
  mkdirSync(dirname(OUT), { recursive: true });
  writeFileSync(OUT, JSON.stringify(store));
  const held = Object.values(research).filter((r) => r.visibility === "held").length;
  console.log(
    `content: ${Object.keys(research).length} documents (${held} held), ${Object.keys(articles).length} articles, ${Object.keys(papers).length} papers, ${checked} quotes verified`,
  );
  if (marks.stale.length) {
    console.log(
      `stale: ${marks.stale.length} piece${marks.stale.length === 1 ? "" : "s"} to re-check against changed sources:`,
    );
    for (const s of marks.stale) console.log(`  ${s.route}: ${s.docs.map((d) => d.id).join(", ")}`);
  }
  // Advisory notes: a count on every build, the detail on request
  // (`--notes` for every piece, `--notes=<slug>` for one). Never a failure.
  const want = process.argv.find((x) => x.startsWith("--notes"));
  const only = want?.includes("=") ? want.split("=")[1] : "";
  let figs = 0;
  let voice = 0;
  for (const a of Object.values(articles)) {
    if (only && a.slug !== only) continue;
    const f = figureNotes(a.body);
    const v = voiceNotes(a.body);
    figs += f.length;
    voice += v.length;
    if (want && (f.length || v.length)) {
      console.log(`\n  ${a.slug}`);
      for (const p of f) console.log(`    figure with no source: ${p}`);
      for (const p of v) console.log(`    voice: ${p}`);
    }
  }
  console.log(
    `notes (advisory): ${figs} paragraph${figs === 1 ? "" : "s"} with a figure and no source, ${voice} voice note${voice === 1 ? "" : "s"}${want ? "" : "; --notes to list"}`,
  );
}

if (process.argv[1] === fileURLToPath(import.meta.url)) build();
