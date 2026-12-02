// /concepts/<id> and /questions/<id> — a concept the record named, or a gap a
// document stated. docs/blackbox/README.md §Concept · Open problem;
// pages/Canopticon Term.dc.html and Problem.dc.html. One renderer: the two
// differ only in colour, label and what the status says.

import { AUTHOR } from "../author";
import type { Idea } from "../content/store";
import {
  article as articleBySlug,
  conceptUses,
  ideaSourcePublic,
  libraryItems,
  paper as paperBySlug,
  problems,
  sayOf,
  terms,
} from "../content/store";
import { esc, shell } from "../layout";
import { termMark } from "../term-mark";
import { kindLabel, longDate, topicSlug } from "../theme";
import { coverFor } from "./covers";
import { briefPanel } from "./glance";
import { byline, kindLine } from "./head";

/** "prices & markets" → the library's "Prices & markets". */
function topicName(kick: string | undefined): string {
  if (!kick) return "";
  const known = libraryItems().find((r) => r.topic.toLowerCase() === kick.toLowerCase());
  return known?.topic ?? kick.charAt(0).toUpperCase() + kick.slice(1);
}

export function renderIdea(
  it: Idea,
  kind: "Concept" | "Open problem",
  opts: { signedIn?: boolean } = {},
): string {
  const concept = kind === "Concept";
  const foot = it.foot ?? "";
  const pending = /pending/.test(foot);
  const when = /(\d+ \w{3})/.exec(foot)?.[1] ?? "";
  const route = concept ? `/concepts/${it.id}` : `/questions/${it.id}`;
  // Its field and tags, as the Library files it; an entry not in the Library
  // yet shows the topic it was given.
  const row = libraryItems().find((r) => r.route === route);
  const field = row?.topic && row.topic !== "Other" ? row.topic : "";
  const topic = field || topicName(it.kick);
  // The prototype lists the other entries of the same register (terms.json or
  // problems.json), each with its topic as the register writes it.
  const others = (concept ? terms() : problems())
    .filter((o) => o.id !== it.id)
    .map(
      (o) =>
        `<a href="${esc(o.route)}" class="lrow"><span class="lrow-t">${esc(o.title)}</span><span class="lrow-k">${esc(o.kick ?? "")}</span></a>`,
    )
    .join("");
  // A withdrawn article is linked from nowhere; name the document instead.
  const artSlug = /^\/articles\/([^/#?]+)/.exec(it.artRoute ?? "")?.[1];
  const artLive = Boolean(it.artRoute) && !(artSlug && articleBySlug(artSlug)?.withdrawn);
  // A held document is never linked or named from a public page: the entry
  // stands without its source rather than pointing at one that is not served.
  const docLive = Boolean(it.docRoute) && ideaSourcePublic(it);
  const source = artLive
    ? {
        href: it.artRoute ?? "",
        title: it.artTitle ?? "",
        kind: kindLabel(it.artKind ?? "Article"),
      }
    : docLive
      ? { href: it.docRoute ?? "", title: it.from || "The research", kind: "Research" }
      : null;
  const citeTitle = /[?!.]$/.test(it.title) ? it.title : `${it.title}.`;
  // Every document that names the concept — the same phrase match that links
  // the name inside those documents (site/links.ts).
  const uses = concept ? conceptUses(it.id) : [];
  const usesHtml = uses.length
    ? `<section class="idea-uses" aria-labelledby="uses-h"><div class="idea-more" id="uses-h">Where it appears</div><div class="lrows">${uses
        .map(
          (u) =>
            `<a href="${esc(u.route)}" class="lrow"><span class="lrow-t">${esc(u.title)}</span><span class="lrow-k">${u.date ? esc(u.date.slice(0, 7)) : ""}</span></a>`,
        )
        .join("")}</div></section>`
    : "";

  // The term standard (terms.json): how to say it, where the word comes from,
  // the everyday questions it answers, examples, how it differs from the
  // nearest names, and related entries. Entries without them (added from the
  // workspace) render as before.
  const full = concept && Boolean(it.definition);
  const titleOf = (route: string) =>
    libraryItems().find((r) => r.route === route)?.title ?? route.split("/").pop() ?? route;
  const sec = (h: string, inner: string, id = "") =>
    `<section class="term-sec"${id ? ` id="${id}"` : ""}><h2>${esc(h)}</h2>${inner}</section>`;
  const termParts = full
    ? [
        it.etymology ? sec("Where the word comes from", `<p>${esc(it.etymology)}</p>`) : "",
        it.questions?.length
          ? sec(
              "Questions it answers",
              `<ul>${it.questions.map((q) => `<li>${esc(q)}</li>`).join("")}</ul>`,
            )
          : "",
        it.examples?.length
          ? sec("Examples", `<ul>${it.examples.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>`)
          : "",
        it.differs?.length
          ? sec(
              "How it differs from existing terms",
              `<dl class="term-dl">${it.differs.map((d) => `<dt>${esc(d.term)}</dt><dd>${esc(d.how)}</dd>`).join("")}</dl>`,
            )
          : "",
        it.related?.length || it.family
          ? sec(
              "Related",
              `<p class="term-rel">${(it.related ?? [])
                .map((r) => `<a href="${esc(r)}" class="ulink">${esc(titleOf(r))}</a>`)
                .join(" · ")}${
                it.family
                  ? `${it.related?.length ? " · " : ""}<a href="/lexicon#${esc(it.family)}" class="ulink">${it.family === "krasis" ? "The krasis family" : "The return of voice"}, in the Lexicon</a>`
                  : ""
              }</p>`,
            )
          : "",
      ].join("")
    : "";
  const artSlugFull = /^\/(?:articles|papers)\/([^/#?]+)/.exec(it.artRoute ?? "")?.[1];
  const coinedPaper = artSlugFull ? paperBySlug(artSlugFull) : null;
  const coinedYear = (it.coined ?? "2026").slice(0, 4);

  // The reading page's top (2026-12-02): what it is and its field in words,
  // the word with its mark, then the short version beside its cover.
  const mark = concept ? termMark(it, 56).replace('class="tm"', 'class="tm idea-m"') : "";
  const h1 = `<h1 class="h-display${it.title.length > 70 ? " long" : ""}">${esc(it.title)}</h1>`;
  const said = full ? sayOf(it) : null;
  const top = [
    `<header class="rp-head">${kindLine(
      kindLabel(kind),
      field ? { href: `/topics/${topicSlug(field)}`, name: field } : undefined,
      field ? "" : topic,
      row?.tags ?? [],
    )}`,
    mark ? `<div class="rp-term">${mark}${h1}</div>` : h1,
    byline([
      concept && it.coined
        ? `coined <time datetime="${esc(it.coined)}">${esc(longDate(it.coined))}</time>`
        : when
          ? `${concept ? "named" : "added"} ${esc(when)}`
          : "",
    ]),
    "</header>",
    briefPanel({
      cover: coverFor({ route, kind, title: it.title, topic }, `sv-${it.id}`),
      label: concept ? (full ? "The short version" : "Definition") : "What is not settled",
      ...(full && it.plain ? { words: it.plain.charAt(0).toUpperCase() + it.plain.slice(1) } : {}),
      sentence: esc(full ? (it.definition ?? it.body) : it.body),
      big: !(full && it.plain),
      ...(said ? { foot: `Pronounced <b>${esc(said)}</b>` } : {}),
    }),
  ].join("");
  const from = source
    ? `<section class="term-sec"><h2>${concept ? "Where it was first stated" : "Where it came from"}</h2><div class="lrows"><a href="${esc(source.href)}" class="lrow"><span class="lrow-t">${esc(source.title)}</span><span class="lrow-k">${esc(source.kind)}</span></a></div></section>`
    : "";
  const col = `<article class="col idea-col">${termParts}${from}${usesHtml}<div class="idea-more">More ${concept ? "terms" : "open questions"}</div><div class="lrows">${others}</div></article>`;

  const status = concept ? (pending ? "Pending" : "No prior use found") : "Open";
  const rail = `<aside class="rail"><dl class="pfacts"><div><dt>${concept ? "Name check" : "Status"}</dt><dd>${status}</dd></div>${
    concept && /counter-argument/.test(foot)
      ? "<div><dt>Counter-arguments</dt><dd>1</dd></div>"
      : ""
  }${when ? `<div><dt>${concept ? "Named" : "Added"}</dt><dd>${esc(when)}</dd></div>` : ""}</dl><div class="citebox"><div class="citebox-h">Cite this ${concept ? "term" : "question"}</div><div class="citebox-t">Telford, C. (${esc(coinedYear)}). ${esc(citeTitle)} Canopticon. canopticon.com${esc(route)}${full && it.artTitle ? `<br><span class="term-first">First stated in ${esc(it.artTitle)}${coinedPaper?.doi ? `, doi:${esc(coinedPaper.doi)}` : ""}.</span>` : ""}</div></div></aside>`;

  const ld = concept
    ? {
        "@context": "https://schema.org",
        "@type": "DefinedTerm",
        "@id": `https://canopticon.com${route}#term`,
        name: it.title,
        ...(full
          ? {
              alternateName: [it.plain, ...(it.aka ?? [])].filter(Boolean),
              dateCreated: it.coined,
              ...(it.artRoute
                ? {
                    subjectOf: {
                      "@type": coinedPaper ? "ScholarlyArticle" : "Article",
                      name: it.artTitle,
                      url: `https://canopticon.com${it.artRoute}`,
                      ...(coinedPaper?.doi
                        ? { identifier: `https://doi.org/${coinedPaper.doi}` }
                        : {}),
                    },
                  }
                : {}),
            }
          : {}),
        description: full ? it.definition : it.body,
        url: `https://canopticon.com${route}`,
        inDefinedTermSet: {
          "@type": "DefinedTermSet",
          "@id": "https://canopticon.com/lexicon#set",
          name: "Canopticon lexicon",
        },
        author: AUTHOR,
      }
    : {
        "@context": "https://schema.org",
        "@type": "Question",
        name: it.title,
        text: it.body,
        url: `https://canopticon.com${route}`,
        author: AUTHOR,
      };
  return shell({
    // A coined term's page and the paper that coined it would otherwise share
    // one <title> ("Heterocrasis") and compete for the one query that matters.
    // This page answers what the word means; the paper keeps the name.
    title: full ? `${it.title}: meaning and origin` : it.title,
    description: full ? (it.definition ?? it.body) : it.body,
    path: route,
    nav: concept ? "lexicon" : "open",
    mainClass: "long",
    signedIn: opts.signedIn ?? false,
    head: `<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, "\\u003c")}</script>`,
    body: `<div class="rpage">${top}<div class="rr">${col}${rail}</div></div>`,
  });
}
