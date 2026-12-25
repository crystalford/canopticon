// /topics/<slug> — everything on one subject, built at request time from the
// same rows the Library reads. docs/blackbox/README.md §Topic;
// pages/Canopticon Topic.dc.html. Sections in order: writing, concepts, open
// problems, research, questions, key figures, and — only when the research
// cites at least four dated works — the works it cites, by year.

import { AUTHOR } from "../author";
import { fields, libraryItems, oldTopicsFor, researchDoc, timeline } from "../content/store";
import { allTags } from "../data";
import { esc, pageHead, shell } from "../layout";
import { passageHref } from "../md";
import { topicSlug } from "../theme";
import { placeTabs, trailTo } from "../types";
import { type ListQuery, renderListing } from "./listing";

/** Tag notes appear only where the author wrote one; every field has its
 *  note in content/fields.json. */
const TAG_NOTES: Record<string, string> = {
  McLuhan:
    "The record's largest line of work: a seven-paper series that takes McLuhan's \"sense ratios\" literally, the research documents that test it, and the concepts it named. They share one question: whether the balance of the senses is a physiological fact that media, drugs and illness each re-temper.",
  Canada:
    "Everything on Canada, across every subject: the economy, politics and power, and its media.",
};

/** A field's page, or (with `tag`) a tag's page (2026-12-01): the Library's
 *  list with the field or tag already chosen, a bar of filters, the field's
 *  tags to narrow by, and — only when the research cites at least four dated
 *  works — the works it cites, by year. */
export function renderTopic(
  topic: string,
  opts: { signedIn?: boolean; tag?: boolean; query?: ListQuery } = {},
): string {
  const tag = opts.tag === true;
  const slug = topicSlug(topic);

  // Works the research cites — only from documents a reader can open, and
  // only when there are enough of them to be a timeline rather than a list.
  const works = [...new Set([topic, ...oldTopicsFor(topic, tag)])]
    .flatMap((t) => timeline(t))
    .map((w) => ({
      ...w,
      docs: w.docs.flatMap((x) => {
        const d = researchDoc(x.id);
        return d ? [{ title: d.title, href: passageHref(d.id, x.q) }] : [];
      }),
    }))
    .filter((w) => w.docs.length);
  const worksHtml =
    works.length >= 4
      ? `<section id="works" class="tsec" style="margin:40px 0 24px"><div class="ruled-h" style="margin-bottom:6px"><h2>Works the research cites</h2><span class="sec-m">${works.length}</span></div><p class="works-p">Books and other dated works named in this ${tag ? "tag" : "field"}'s research documents, by year. Each document opens the passage that cites it.</p><div class="stack">${works
          .map(
            (w) =>
              `<div class="work"><span class="work-y">${w.year}</span><div class="work-b"><span class="work-t"><em>${esc(w.title)}</em>${w.author ? `<span> · ${esc(w.author)}</span>` : ""}</span><div class="pills">${w.docs
                .map(
                  (d) =>
                    `<a href="${esc(d.href)}" title="${esc(d.title)}" class="work-doc">${esc(d.title)}</a>`,
                )
                .join("")}</div></div></div>`,
          )
          .join("")}</div></section>`
      : "";

  const note = tag ? TAG_NOTES[topic] : fields().find((f) => f.name === topic)?.note;
  const feed = tag ? `/tags/${slug}/feed.xml` : `/feeds/${slug}.xml`;
  // A field's page lists the tags its pieces carry, so a reader can narrow.
  const tagCounts = new Map<string, number>();
  if (!tag)
    for (const d of libraryItems())
      if (d.topic === topic && d.shelf !== "investigation" && d.kind !== "Project")
        for (const t of d.tags ?? []) tagCounts.set(t, (tagCounts.get(t) ?? 0) + 1);
  const tagLinks = [...tagCounts]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(
      ([t, n]) =>
        `<a href="/tags/${esc(topicSlug(t))}" class="tagchip">${esc(t)} <span>${n}</span></a>`,
    )
    .join("");

  const ld = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: `${topic} · Canopticon`,
    url: `https://canopticon.com/${tag ? "tags" : "topics"}/${slug}`,
    about: topic,
    author: AUTHOR,
  };
  const base = `/${tag ? "tags" : "topics"}/${slug}`;
  return renderListing(
    {
      base,
      title: topic,
      dek: note ? esc(note) : "",
      trail: tag ? trailTo({ tag: topic }) : trailTo({ field: topic }),
      follow: tag
        ? { rss: feed }
        : {
            follow: `/follow?topic=${encodeURIComponent(topic)}`,
            rss: feed,
            label: "Follow this subject",
          },
      fixed: tag ? { tag: topic } : { field: topic },
      facets: tag ? ["type", "field", "collection", "len"] : ["type", "tag", "collection", "len"],
      layout: "bar",
      view: "rows",
      one: "piece",
      many: "pieces",
      ...(tagLinks ? { headAfter: `<div class="tagchips">${tagLinks}</div>` } : {}),
      after: worksHtml,
      shell: {
        title: tag ? `${topic}, everything tagged` : topic,
        description:
          note ??
          `Everything Canopticon has on ${topic}: theories, essays, research documents, terms and open questions.`,
        path: base,
        nav: "library",
        head: `<link rel="alternate" type="application/rss+xml" title="${esc(topic)} · Canopticon" href="${feed}" />\n<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, "\\u003c")}</script>`,
      },
    },
    opts.query ?? {},
    { signedIn: opts.signedIn ?? false },
  );
}

/** /tags: every tag in use, grouped by nothing, biggest first. */
export function renderTags(opts: { signedIn?: boolean } = {}): string {
  const tags = allTags();
  const body = `${pageHead({
    title: "Tags",
    trail: trailTo({ tags: true }),
    after: placeTabs("/tags"),
    dek: "Tags are open labels under the seven subjects: a place, a person, a question that runs across several. Each has its own page and feed. Following by email is by subject.",
  })}<div class="tagchips big">${tags
    .map(
      (t) =>
        `<a href="/tags/${esc(topicSlug(t.name))}" class="tagchip">${esc(t.name)} <span>${t.count}</span></a>`,
    )
    .join("")}</div>`;
  return shell({
    title: "Tags",
    description: "Every tag on Canopticon, with how many pieces carry it.",
    path: "/tags",
    nav: "library",
    signedIn: opts.signedIn ?? false,
    body,
  });
}
