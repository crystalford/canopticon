// Every cover as the site draws it, on one page (docs/blackbox/COVERS.md).
//
//   pnpm tsx scripts/covers-sheet.mts <outDir>
//
// Writes <outDir>/covers-site.html: every piece in content/covers.json, then
// one of each cover drawn from a type's own fields (a report, a term, an open
// question, a scene, a poem, a story idea).

import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import covers from "../content/covers.json" with { type: "json" };
import { allProbes, coverSpec, libraryItems, terms } from "../src/site/content/store";
import { allEntries } from "../src/site/data";
import { type CoverSpec, coverFor, drawCover } from "../src/site/pages/covers";

const out = process.argv[2] ?? "covers-out";
mkdirSync(out, { recursive: true });
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");

const cell = (svg: string, cap: string, unit: string) =>
  `<figure><div class="c">${svg}</div><figcaption>${esc(cap)} <b>${esc(unit)}</b></figcaption></figure>`;

const groups: Record<string, string[]> = {};
const byRoute = new Map(allEntries().map((e) => [e.route, e]));
for (const [key, spec] of Object.entries(covers as Record<string, CoverSpec>)) {
  const g = key.split("/")[0] ?? "";
  const e = byRoute.get(`/${key}`);
  const svg = e
    ? coverFor(e.subject, `s-${key.replace(/[^a-z0-9]+/gi, "-")}`)
    : drawCover(spec, `s-${key.replace(/[^a-z0-9]+/gi, "-")}`).svg;
  (groups[g] ??= []).push(cell(svg, key.split("/")[1] ?? key, spec.unit));
}
const NAMES: Record<string, string> = {
  theories: "Theories",
  methods: "Methods",
  articles: "Essays and briefs",
  papers: "Papers",
  probes: "Probes",
};

// By type: real pieces with no chosen cover.
const entries = allEntries().filter((e) => !coverSpec(e.route.replace(/^\//, "")));
const pick = (pred: (e: (typeof entries)[number]) => boolean, n = 1) =>
  entries.filter(pred).slice(0, n);
const byType = [
  ...pick((e) => e.type === "Report", 3),
  ...pick((e) => e.type === "Investigation"),
  ...pick((e) => e.type === "Term" && Boolean(terms().find((t) => t.route === e.route)?.roots), 2),
  ...pick((e) => e.type === "Term" && !terms().find((t) => t.route === e.route)?.roots),
  ...pick((e) => e.type === "Open question", 2),
  ...pick(
    (e) =>
      e.route.startsWith("/probes/") &&
      allProbes().find((p) => `/probes/${p.slug}` === e.route)?.form === "Scene",
    2,
  ),
  ...pick(
    (e) =>
      e.route.startsWith("/probes/") &&
      allProbes().find((p) => `/probes/${p.slug}` === e.route)?.form === "Poem",
  ),
  ...pick(
    (e) =>
      e.route.startsWith("/probes/") &&
      allProbes().find((p) => `/probes/${p.slug}` === e.route)?.form === "Story idea",
  ),
  ...pick(
    (e) =>
      e.route.startsWith("/probes/") &&
      allProbes().find((p) => `/probes/${p.slug}` === e.route)?.form === "Concept",
  ),
];
const typeCells = byType.map((e, i) =>
  cell(coverFor(e.subject, `t${i}`), `${e.type}: ${e.title}`, "by type"),
);

const css =
  "body{margin:0;padding:30px 36px 40px;background:#eef1f5;font-family:Geist,sans-serif;color:#0b0c0f}h1{font-size:28px;letter-spacing:-.03em;margin:0 0 4px}p{font-size:14px;color:#3a4150;margin:0 0 6px}h2{font-size:18px;margin:28px 0 12px}.g{display:grid;grid-template-columns:repeat(5,1fr);gap:18px 14px}figure{margin:0;min-width:0}.c{border-radius:9px;overflow:hidden;aspect-ratio:16/10}.c svg{display:block;width:100%;height:100%}figcaption{font-size:10.5px;color:#5d6370;margin-top:5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}figcaption b{color:#2b50d6;font-weight:600}";
let html = `<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Geist:wght@300..900&family=IBM+Plex+Mono:wght@400;500;600&display=swap"><style>${css}</style><h1>Every cover, as the site draws it</h1><p>${Object.keys(covers).length} chosen covers from content/covers.json, drawn by src/site/pages/covers.ts, then covers drawn from a type's own fields. ${libraryItems().length} library rows.</p>`;
for (const [k, name] of Object.entries(NAMES))
  if (groups[k]) html += `<h2>${name}</h2><div class="g">${groups[k].join("")}</div>`;
html += `<h2>Drawn from their type</h2><div class="g">${typeCells.join("")}</div>`;
writeFileSync(join(out, "covers-site.html"), html);
console.log(join(out, "covers-site.html"));
