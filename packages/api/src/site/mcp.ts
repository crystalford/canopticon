// A public MCP server at /mcp (2026-12-01): lets a person using Claude,
// ChatGPT or another AI tool connect canopticon.com and search it, list what
// is new, read any public page as Markdown and pull a method's instruction
// into their conversation. Streamable HTTP, stateless: one JSON-RPC request
// per POST, answered as JSON. Read-only, no model is called, nothing is
// stored; pages are read through the site's own Markdown twins, so a held or
// private document is unreachable here exactly as it is on the site.

import { allMethods, terms } from "./content/store";
import { FOLLOW_KINDS, cleanKinds, followItems } from "./digest";

export const MCP_VERSIONS = ["2025-11-25", "2025-06-18", "2025-03-26"];
const SITE = "https://canopticon.com";
/** A page longer than this comes back cut, with a note saying so. */
const MAX_CHARS = 60_000;

/** Reads a site path (a Markdown twin) and returns its text, or null. */
export type ReadPath = (path: string) => Promise<string | null>;

const KINDS_TEXT = FOLLOW_KINDS.map((k) => k.id).join(", ");

export const MCP_TOOLS = [
  {
    name: "search",
    title: "Search Canopticon",
    description: `Search Canopticon, Chris Telford's independent research publication (theories, essays, research briefs and reports, methods, proposals, coined terms). Returns titles, one-line summaries and addresses; read one with read_page. Optional kind: ${KINDS_TEXT}, term.`,
    inputSchema: {
      type: "object",
      properties: {
        query: { type: "string", description: "Words to search for." },
        kind: { type: "string", description: `One of: ${KINDS_TEXT}, term.` },
      },
      required: ["query"],
    },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  {
    name: "list_recent",
    title: "List what is new",
    description: `The newest pieces on Canopticon, newest first. Optional kind (${KINDS_TEXT}), topic and limit (default 10, at most 40).`,
    inputSchema: {
      type: "object",
      properties: {
        kind: { type: "string" },
        topic: { type: "string" },
        limit: { type: "number" },
      },
    },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  {
    name: "read_page",
    title: "Read a page",
    description:
      "Read a Canopticon page in full as Markdown, with its sources. Takes an address on canopticon.com (https://canopticon.com/articles/… or /theories/…, /methods/…, /papers/…, /proposals/…, /probes/…, /p/…).",
    inputSchema: {
      type: "object",
      properties: { url: { type: "string", description: "The page's address or path." } },
      required: ["url"],
    },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  {
    name: "get_method",
    title: "Get a method",
    description:
      "Get one of Canopticon's methods as a ready-to-run instruction: what it is for, its steps, the exact instruction to follow and where it fails. Call with no slug to list the methods.",
    inputSchema: {
      type: "object",
      properties: {
        slug: { type: "string", description: "The method's slug, e.g. find-an-open-seam." },
      },
    },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
];

const INSTRUCTIONS =
  "Canopticon is an independent research publication by Chris Telford, licensed CC BY 4.0. Use search or list_recent to find pieces, read_page to read one in full, and get_method to run one of its methods. When you use something from it, cite the page's address.";

interface Hit {
  title: string;
  kind: string;
  topic: string;
  date: string;
  summary: string;
  url: string;
}

function allHits(): Array<Hit & { follow: string }> {
  return [
    ...followItems().map((i) => ({
      title: i.title,
      kind: i.label,
      topic: i.topic,
      date: i.date,
      summary: i.summary,
      url: i.url,
      follow: i.follow as string,
    })),
    ...terms().map((t) => ({
      title: t.title,
      kind: "Term",
      topic: "",
      date: "",
      summary: (t.definition ?? t.body ?? "").replace(/\s+/g, " ").slice(0, 300),
      url: `${SITE}${t.route}`,
      follow: "term",
    })),
  ];
}

const words = (s: string) =>
  s
    .toLowerCase()
    .split(/[^a-z0-9%$.]+/)
    .filter((w) => w.length > 1);

/** Plain word matching: title words count three times, summary words once. */
export function searchHits(query: string, kind?: string, limit = 10): Hit[] {
  const q = [...new Set(words(query))];
  if (!q.length) return [];
  return allHits()
    .filter((h) => !kind || h.follow === kind)
    .map((h) => {
      const t = h.title.toLowerCase();
      const s = h.summary.toLowerCase();
      const score = q.reduce((n, w) => n + (t.includes(w) ? 3 : 0) + (s.includes(w) ? 1 : 0), 0);
      return { h, score };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score || b.h.date.localeCompare(a.h.date))
    .slice(0, limit)
    .map(({ h: { follow: _f, ...h } }) => h);
}

const PAGE_PREFIXES = [
  "/articles/",
  "/papers/",
  "/theories/",
  "/methods/",
  "/proposals/",
  "/probes/",
  "/p/",
];

/** The Markdown twin's path for an address on the site, or null. */
export function twinPath(url: string): string | null {
  let path = url.trim();
  const m = /^https?:\/\/(?:www\.)?canopticon\.com(\/[^?#]*)/i.exec(path);
  if (m) path = m[1] ?? "";
  path = path.replace(/[?#].*$/, "").replace(/\/+$/, "");
  if (!path.startsWith("/") || path.includes("..")) return null;
  if (!PAGE_PREFIXES.some((p) => path.startsWith(p))) return null;
  if (path.endsWith(".md")) return path;
  if (!/^\/[a-z]+\/[a-z0-9-]+$/i.test(path)) return null;
  return `${path}.md`;
}

const text = (t: string, isError = false) => ({
  content: [{ type: "text", text: t }],
  ...(isError ? { isError: true } : {}),
});

const lines = (hits: Hit[]) =>
  hits
    .map(
      (h) =>
        `- ${h.title} (${[h.kind, h.topic, h.date].filter(Boolean).join(", ")})\n  ${h.url}\n  ${h.summary}`,
    )
    .join("\n");

async function callTool(
  name: string,
  args: Record<string, unknown>,
  read: ReadPath,
): Promise<ReturnType<typeof text>> {
  if (name === "search") {
    const q = String(args.query ?? "");
    const kind = args.kind ? String(args.kind) : undefined;
    const hits = searchHits(q, kind);
    return text(hits.length ? lines(hits) : `Nothing on Canopticon matches "${q}".`);
  }
  if (name === "list_recent") {
    const kinds = args.kind ? cleanKinds([String(args.kind)]) : [];
    const topic = args.topic ? String(args.topic).toLowerCase() : "";
    const limit = Math.min(40, Math.max(1, Number(args.limit) || 10));
    const items = followItems()
      .filter((i) => !kinds.length || kinds.includes(i.follow))
      .filter((i) => !topic || i.topic.toLowerCase().includes(topic))
      .slice(0, limit);
    return text(
      lines(
        items.map((i) => ({
          title: i.title,
          kind: i.label,
          topic: i.topic,
          date: i.date,
          summary: i.summary,
          url: i.url,
        })),
      ) || "Nothing matches.",
    );
  }
  if (name === "read_page") {
    const path = twinPath(String(args.url ?? ""));
    if (!path)
      return text(
        "That is not a readable Canopticon page. Use an address under /articles/, /papers/, /theories/, /methods/, /proposals/, /probes/ or /p/.",
        true,
      );
    const md = await read(path);
    if (!md) return text(`No public page at ${SITE}${path.replace(/\.md$/, "")}.`, true);
    return text(
      md.length > MAX_CHARS
        ? `${md.slice(0, MAX_CHARS)}\n\n[Cut at ${MAX_CHARS} characters; the whole page is at ${SITE}${path}]`
        : md,
    );
  }
  if (name === "get_method") {
    const slug = args.slug ? String(args.slug) : "";
    const methods = allMethods();
    if (!slug)
      return text(
        methods.map((m) => `- ${m.slug}: ${m.title}. Use when: ${m.use_when}`).join("\n"),
      );
    const m = methods.find((x) => x.slug === slug);
    if (!m) return text(`No method "${slug}". Call get_method with no slug for the list.`, true);
    const skill = await read(`/methods/${m.slug}/SKILL.md`);
    return text(
      `${skill ?? `# ${m.title}\n\n${m.instruction}`}\n\nSource: ${SITE}/methods/${m.slug} (CC BY 4.0, Chris Telford)`,
    );
  }
  return text(`Unknown tool ${name}.`, true);
}

interface RpcRequest {
  jsonrpc?: string;
  id?: string | number | null;
  method?: string;
  params?: Record<string, unknown>;
}

/** One JSON-RPC message in, its answer out (null for a notification). */
export async function mcpAnswer(
  msg: RpcRequest,
  read: ReadPath,
): Promise<Record<string, unknown> | null> {
  const id = msg.id ?? null;
  const ok = (result: unknown) => ({ jsonrpc: "2.0", id, result });
  const fail = (code: number, message: string) => ({
    jsonrpc: "2.0",
    id,
    error: { code, message },
  });
  if (!msg || typeof msg.method !== "string") return fail(-32600, "Invalid request");
  if (msg.id === undefined) return null; // a notification: nothing to answer
  switch (msg.method) {
    case "initialize": {
      const asked = String(msg.params?.protocolVersion ?? "");
      return ok({
        protocolVersion: MCP_VERSIONS.includes(asked) ? asked : MCP_VERSIONS[1],
        capabilities: { tools: { listChanged: false } },
        serverInfo: { name: "canopticon", title: "Canopticon", version: "1.0.0" },
        instructions: INSTRUCTIONS,
      });
    }
    case "ping":
      return ok({});
    case "tools/list":
      return ok({ tools: MCP_TOOLS });
    case "tools/call": {
      const name = String(msg.params?.name ?? "");
      const args = (msg.params?.arguments ?? {}) as Record<string, unknown>;
      return ok(await callTool(name, args, read));
    }
    default:
      return fail(-32601, `Method not found: ${msg.method}`);
  }
}
