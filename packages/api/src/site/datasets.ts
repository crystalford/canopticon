// The tables in a piece as data (2026-12-01). Every pipe table in an essay or
// brief is served as CSV at /articles/<slug>/table-<n>.csv, linked under the
// table, and described on the page as a schema.org Dataset so dataset search
// engines can find it. Nothing is written twice: the CSV is cut from the same
// Markdown the page renders.

import { AUTHOR } from "./author";
import type { Article } from "./content/store";

export interface PieceTable {
  /** 1-based, in reading order: the n in table-<n>.csv. */
  n: number;
  /** The section heading the table sits under. */
  heading: string;
  /** An italic caption line straight after the table, if any. */
  caption: string;
  header: string[];
  rows: string[][];
}

const cells = (row: string) =>
  row
    .trim()
    .replace(/^\||\|$/g, "")
    .split("|")
    .map((c) => plain(c));

/** Markdown inline to plain text: links to their text, emphasis and code
 *  marks dropped, citation markers kept. */
export function plain(s: string): string {
  return s
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\*\*|__|`/g, "")
    .replace(/(^|[^*])\*([^*]+)\*/g, "$1$2")
    .replace(/<[^>]+>/g, "")
    .trim();
}

/** Every pipe table in a piece's body, in order (none inside a code block,
 *  none after its Sources). */
export function pieceTables(body: string): PieceTable[] {
  const lines = body.split("\n");
  const out: PieceTable[] = [];
  let heading = "";
  let fence = false;
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i] ?? "";
    if (/^```/.test(l)) fence = !fence;
    if (fence) continue;
    const h = /^#{2,4}\s+(.+)$/.exec(l);
    if (h) {
      heading = plain(h[1] ?? "");
      if (/^(Sources|References)\b/i.test(heading)) break;
      continue;
    }
    if (!/^\s*\|/.test(l)) continue;
    const block: string[] = [];
    while (i < lines.length && /^\s*\|/.test(lines[i] ?? "")) block.push(lines[i++] ?? "");
    const body = block.filter((r) => !/^\s*\|?\s*:?-{2,}/.test(r));
    if (body.length < 2) continue;
    // An italic paragraph straight after a table is its caption (as md.ts reads it).
    let j = i;
    while (j < lines.length && !(lines[j] ?? "").trim()) j++;
    const next = (lines[j] ?? "").trim();
    const caption = /^\*[^*].*\*$/.test(next) ? plain(next.slice(1, -1)) : "";
    out.push({
      n: out.length + 1,
      heading,
      caption,
      header: cells(body[0] ?? ""),
      rows: body.slice(1).map(cells),
    });
    i--;
  }
  return out;
}

const csvCell = (s: string) => (/[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);

export function tableCsv(t: PieceTable): string {
  return `${[t.header, ...t.rows].map((r) => r.map(csvCell).join(",")).join("\r\n")}\r\n`;
}

export const tableHref = (slug: string, n: number) => `/articles/${slug}/table-${n}.csv`;

/** The schema.org Dataset for each table of an article. */
export function datasetsLd(a: Article): Array<Record<string, unknown>> {
  const url = `https://canopticon.com/articles/${a.slug}`;
  return pieceTables(a.body).map((t) => {
    const name = `${a.title}: ${t.heading || `table ${t.n}`}`;
    const about = t.caption || `${t.header.join(", ")}.`;
    return {
      "@context": "https://schema.org",
      "@type": "Dataset",
      name,
      description: `Table ${t.n} of "${a.title}" (${a.form.toLowerCase()}, Canopticon), ${t.rows.length} rows. Columns: ${t.header.join(", ")}. ${about}`,
      url: `${url}#table-${t.n}`,
      isPartOf: url,
      creator: AUTHOR,
      license: "https://creativecommons.org/licenses/by/4.0/",
      datePublished: a.date,
      variableMeasured: t.header,
      distribution: {
        "@type": "DataDownload",
        encodingFormat: "text/csv",
        contentUrl: `https://canopticon.com${tableHref(a.slug, t.n)}`,
      },
    };
  });
}

/** Each rendered table gets an anchor and a download link under it, in the
 *  same order pieceTables found them. */
export function withTableLinks(
  html: string,
  slug: string,
  count: number,
  /** More to offer under table n, beside the download (the embed code). */
  more: (n: number) => string = () => "",
): string {
  let n = 0;
  return html.replace(/<figure class="(tbl(?: wide)?)">([\s\S]*?)<\/figure>/g, (m, cls, inner) => {
    n++;
    if (n > count) return m;
    return `<figure class="${cls}" id="table-${n}">${inner}</figure><div class="tbl-dl"><a href="${tableHref(slug, n)}" download>Download this table (CSV)</a>${more(n)}</div>`;
  });
}
