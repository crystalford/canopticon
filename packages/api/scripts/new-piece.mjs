#!/usr/bin/env node
// One command to start a piece (2026-12-01): writes the file with every field
// the build requires, and files it where it must be filed, so nothing is typed
// twice by hand. The Library row's reading time, source count and stat are
// worked out by the build (`derivedLibrary` in build-content.mjs) and are not
// written here. Placeholders read "TODO:"; the build refuses any content file
// that still holds one, so an unfinished piece cannot ship.
//
//   node scripts/new-piece.mjs brief  <slug> --title "…" --topic "…" [--theory slug] [--news]
//   node scripts/new-piece.mjs essay  <slug> --title "…" --topic "…" [--theory slug]
//   node scripts/new-piece.mjs theory <slug> --title "…" --topic "…"
//   node scripts/new-piece.mjs method <slug> --title "…" --theory slug
//   node scripts/new-piece.mjs report <slug> --file path.md --topic "…"
//
// It never overwrites a file, and it inserts rows into the JSON lists as text,
// so their formatting is left as it was.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const CONTENT = join(dirname(fileURLToPath(import.meta.url)), "..", "content");
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function parseArgs(argv) {
  const [kind, slug, ...rest] = argv;
  const opts = {};
  for (let i = 0; i < rest.length; i++) {
    const k = rest[i];
    if (!k.startsWith("--")) continue;
    const next = rest[i + 1];
    if (next === undefined || next.startsWith("--")) opts[k.slice(2)] = true;
    else {
      opts[k.slice(2)] = next;
      i++;
    }
  }
  return { kind, slug, opts };
}

const q = (s) => JSON.stringify(String(s));
const today = (d = new Date()) => d.toISOString().slice(0, 10);
const label = (iso) => `${Number(iso.slice(8, 10))} ${MONTHS[Number(iso.slice(5, 7)) - 1]}`;

export function articleFile({ slug, form, title, topic, theory, news, date }) {
  return `---
slug: ${q(slug)}
kind: "Article"
form: ${q(form)}
topic: ${q(topic)}
title: ${q(title)}
${news && title.length > 70 ? 'headline: "TODO: the headline in 70 characters or fewer: who, what changed, one number."\n' : ""}dek: "TODO: two or three plain sentences: what was looked at, then what it found."
date: ${q(date)}
${news ? "news: true\n" : ""}${theory ? `theory: ${q(theory)}\n` : ""}thesis: "TODO: the points in full, one paragraph."
cite: ${q(`Telford, C. (${date.slice(0, 4)}). ${title}. Canopticon. canopticon.com/articles/${slug}`)}
glance_words: "TODO: what the piece is about, in a few plain words (a subject, never a finding)"
glance_formula: "TODO: a → b || c → d (each arrow a sourced move)"
glance_sentence: "TODO: the first point in one plain sentence"
glance_aloud: "TODO: the top below, as written, if it reads aloud in about thirty seconds"
build:
  - move: "Question|TODO: the question a reader would ask"
  - move: "Evidence|TODO: what carries the first point|1"
  - move: "Evidence|TODO: what carries the second point|2"
  - move: "Limit|TODO: what the evidence does not show"
  - move: "So|TODO: what follows"
---

TODO: the opening, said plainly: what was looked at. This and the points below are the top, read aloud word for word (docs/writing-process.md): sentences under about 20 words, one rounded number per sentence, the source named in words first, no symbols or citation marks.

First, TODO: the first point, starting with the specific case: who, what, the number.

Second, TODO: the second point, the same way.

## TODO: A heading that names the first point's subject

TODO: only the evidence the first point needs: a table for exact figures, a chart for a trend, sources cited as [1]. Counter-evidence goes beside the point it bears on.

## TODO: A heading that names the second point's subject

TODO: the same for the second point [2].

## What the evidence does not show

TODO: the limits, stated as conditions.

## Sources

1. TODO: Author. Title. Publisher, year. https://…
2. TODO: Author. Title. Publisher, year. https://…
`;
}

export function theoryFile({ slug, title, topic, date }) {
  return `---
slug: ${q(slug)}
title: ${q(title)}
dek: "TODO: the idea in two sentences."
topic: ${q(topic)}
date: ${q(date)}
version: 1
claim: "TODO: the claim, stated formally."
coined: ${q(`Chris Telford, Canopticon, ${Number(date.slice(8, 10))} ${new Date(date).toLocaleString("en-GB", { month: "long" })} ${date.slice(0, 4)}`)}
related: []
propositions:
  - statement: "TODO: a proposition"
    grade: "Moderate"
    refs: "1"
    basis: "TODO: what it rests on"
  - statement: "TODO: an untested proposition"
    grade: "Proposed"
    basis: "TODO: why it follows; not tested"
glance_words: "TODO: a few words"
glance_formula: "TODO: a → b"
glance_sentence: "TODO: the theory in one sentence"
glance_aloud: "TODO: about thirty seconds to read out"
references:
  - text: "TODO: Author (year). Title. *Journal*, vol(issue), pages. doi:…"
    url: "https://doi.org/TODO"
    read: "abstract"
---

## Definition

TODO

## Prior work

TODO: what already has a name, and what this adds.

## Mechanism

TODO

## Evidence

TODO

## Measures

TODO

## Protocol

TODO

## A four-question check

1. TODO

## Worked examples

TODO

## Scope

TODO

## Counter-evidence

TODO
`;
}

export function methodFile({ slug, title, theory, date }) {
  return `---
slug: ${q(slug)}
title: ${q(title)}
dek: "TODO: what the method does, in two sentences."
theory: ${q(theory)}
version: 1
date: ${q(date)}
glance_formula: "TODO: input → step → step → output"
use_when: "TODO: when to reach for it"
input: "TODO: what it takes"
output: "TODO: what it gives"
steps:
  - step: "TODO: first step"
  - step: "TODO: second step"
  - step: "TODO: third step"
---

TODO: one paragraph tying the method to [its theory](/theories/${theory}).

## What it rests on

- TODO

## Steps

1. TODO: first step, in full.
2. TODO: second step.
3. TODO: third step.

## The instruction

\`\`\`text
TODO: the exact text to paste into a conversation with a language model.
\`\`\`

## Worked example

TODO

## Where it fails

- TODO
`;
}

export function countSources(md) {
  const part = String(md).split(/^#{1,3} (?:Sources|References|Works cited)[^\n]*$/im)[1] ?? "";
  return (part.match(/^\s*(?:\d+\.|\[\d+\]|-)\s+\S/gm) ?? []).length;
}

/** Insert a row at the head of a JSON array file, as text. */
export function prependRow(text, row) {
  if (!text.startsWith("[\n"))
    throw new Error("expected a JSON array starting with [ and a newline");
  const block = ` ${JSON.stringify(row, null, 1).replace(/\n/g, "\n ")},\n`;
  return `[\n${block}${text.slice(2)}`;
}

/** Insert a keyed entry at the head of a JSON object file, as text. */
export function prependEntry(text, key, value) {
  if (!text.startsWith("{\n"))
    throw new Error("expected a JSON object starting with { and a newline");
  const block = ` ${JSON.stringify(key)}: ${JSON.stringify(value, null, 1).replace(/\n/g, "\n ")},\n`;
  return `{\n${block}${text.slice(2)}`;
}

function need(opts, ...keys) {
  const missing = keys.filter((k) => !opts[k] || opts[k] === true);
  if (missing.length) {
    console.error(`missing: ${missing.map((k) => `--${k}`).join(", ")}`);
    process.exit(1);
  }
}

function write(path, text) {
  if (existsSync(path)) {
    console.error(`${path} already exists; not overwriting it`);
    process.exit(1);
  }
  writeFileSync(path, text);
  console.log(`wrote ${path}`);
}

function addLibraryRow(row) {
  const p = join(CONTENT, "library.json");
  const text = readFileSync(p, "utf8");
  if (text.includes(`"route": ${JSON.stringify(row.route)}`)) {
    console.log(`library.json already lists ${row.route}`);
    return;
  }
  const next = prependRow(text, row);
  JSON.parse(next);
  writeFileSync(p, next);
  console.log(`added ${row.route} to library.json`);
}

function main() {
  const { kind, slug, opts } = parseArgs(process.argv.slice(2));
  if (!kind || !slug || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
    console.error("usage: new-piece.mjs brief|essay|theory|method|report <slug> [options]");
    process.exit(1);
  }
  const date = typeof opts.date === "string" ? opts.date : today();
  const base = { kind: "", topic: opts.topic, date, dateLabel: label(date) };
  if (kind === "brief" || kind === "essay") {
    need(opts, "title", "topic");
    const form = kind === "brief" ? "Brief" : "Essay";
    if (opts.theory && !existsSync(join(CONTENT, "theories", `${opts.theory}.md`))) {
      console.error(`no theory ${opts.theory}`);
      process.exit(1);
    }
    write(
      join(CONTENT, "articles", `${slug}.md`),
      articleFile({
        slug,
        form,
        title: opts.title,
        topic: opts.topic,
        theory: opts.theory,
        news: !!opts.news,
        date,
      }),
    );
    addLibraryRow({
      ...base,
      kind: form,
      title: opts.title,
      dek: "TODO: the dek, as in the file",
      route: `/articles/${slug}`,
    });
  } else if (kind === "theory") {
    need(opts, "title", "topic");
    write(
      join(CONTENT, "theories", `${slug}.md`),
      theoryFile({ slug, title: opts.title, topic: opts.topic, date }),
    );
    addLibraryRow({
      ...base,
      kind: "Theory",
      title: opts.title,
      dek: "TODO: the dek, as in the file",
      route: `/theories/${slug}`,
    });
  } else if (kind === "method") {
    need(opts, "title", "theory");
    if (!existsSync(join(CONTENT, "theories", `${opts.theory}.md`))) {
      console.error(`no theory ${opts.theory}`);
      process.exit(1);
    }
    write(
      join(CONTENT, "methods", `${slug}.md`),
      methodFile({ slug, title: opts.title, theory: opts.theory, date }),
    );
    console.log(
      "methods have no Library row; remember a cover unit no other method uses (covers_list.py)",
    );
  } else if (kind === "report") {
    need(opts, "file", "topic");
    const body = readFileSync(String(opts.file), "utf8").trim();
    const title = String(opts.title || (body.match(/^#\s+(.+)$/m)?.[1] ?? "")).trim();
    if (!title) {
      console.error("the report has no # title line; pass --title");
      process.exit(1);
    }
    const fm = `---\nid: ${slug}\ntitle: ${q(title)}\nkind: "Research"\ntopic: ${q(opts.topic)}\ndate: ${q(date)}\nshelf: ""\nlisted_in_library: true\nsource_file: "uploads/${slug}.md"\n---\n\n`;
    write(join(CONTENT, "research", `${slug}.md`), `${fm}${body}\n`);
    const ip = join(CONTENT, "research-index.json");
    const itext = readFileSync(ip, "utf8");
    if (!itext.includes(`"${slug}":`)) {
      const next = prependEntry(itext, slug, {
        title,
        src: `uploads/${slug}.md`,
        kind: "Research",
        topic: opts.topic,
        date,
        dateLabel: label(date),
        shelf: "",
      });
      JSON.parse(next);
      writeFileSync(ip, next);
      console.log(`added ${slug} to research-index.json`);
    }
    const n = countSources(body);
    addLibraryRow({
      href: `Canopticon%20Doc.dc.html?d=${slug}`,
      ...base,
      kind: "Research",
      sub: "Research",
      title,
      dek: "TODO: two sentences on what the report finds",
      ...(n ? { stat: `${n} sources` } : {}),
      doc: slug,
      route: `/p/${slug}`,
    });
  } else {
    console.error(`unknown kind ${kind}`);
    process.exit(1);
  }
  console.log(
    "next: fill every TODO, add a cover line in docs/blackbox/prototypes/covers_list.py, run covers_write.py, then build; if it quotes or rests on the record, run build-content.mjs --mark-checked=<slug> once it is checked",
  );
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main();
