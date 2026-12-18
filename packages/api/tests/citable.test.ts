// Easier to find and cite (2026-12-01): every table in an essay or brief as
// CSV with a schema.org Dataset on its page, a Google News sitemap, and a
// public read-only MCP server at /mcp.

import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import app from "../src/index";
import { allArticles, allMethods, allTheories } from "../src/site/content/store";
import { pieceTables, plain, tableCsv } from "../src/site/datasets";
import { searchHits, twinPath } from "../src/site/mcp";

const env = { ANTHROPIC_API_KEY: "test", LOG_LEVEL: "error" } as never;
const get = (path: string) => app.fetch(new Request(`http://test${path}`), env);
const rpc = (body: unknown) =>
  app.fetch(
    new Request("http://test/mcp", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        accept: "application/json, text/event-stream",
      },
      body: JSON.stringify(body),
    }),
    env,
  );

const withTables = allArticles().find((a) => !a.withdrawn && pieceTables(a.body).length > 0);

describe("tables as data", () => {
  it("cuts pipe tables from the Markdown, under their heading, and writes CSV", () => {
    const t = pieceTables(
      "## What changed?\n\n| Item | Value |\n|---|---|\n| **A**, one | [5](/x) |\n\n*Caption here*\n\n## Sources\n\n| x | y |\n|--|--|\n| 1 | 2 |",
    );
    expect(t).toHaveLength(1);
    expect(t[0]).toMatchObject({ n: 1, heading: "What changed?", caption: "Caption here" });
    expect(tableCsv(t[0] as never)).toBe('Item,Value\r\n"A, one",5\r\n');
    expect(plain("*it* and **bold** [link](/a)")).toBe("it and bold link");
  });

  it("serves each table as CSV and describes it as a Dataset on the page", async () => {
    expect(withTables, "some article has a table").toBeTruthy();
    const slug = withTables?.slug ?? "";
    const csv = await get(`/articles/${slug}/table-1.csv`);
    expect(csv.status).toBe(200);
    expect(csv.headers.get("content-type")).toContain("text/csv");
    const page = await (await get(`/articles/${slug}`)).text();
    expect(page).toContain(`/articles/${slug}/table-1.csv`);
    expect(page).toContain('"@type":"Dataset"');
    expect(page).toContain('id="table-1"');
    expect((await get(`/articles/${slug}/table-99.csv`)).status).toBe(404);
  });
});

describe("the news sitemap", () => {
  it("is a Google News sitemap, listed in robots.txt", async () => {
    const res = await get("/news-sitemap.xml");
    expect(res.status).toBe(200);
    expect(await res.text()).toContain("sitemap-news/0.9");
    expect(await (await get("/robots.txt")).text()).toContain("news-sitemap.xml");
  });
});

describe("the MCP server", () => {
  it("initializes and lists its read-only tools", async () => {
    const init = (await (
      await rpc({
        jsonrpc: "2.0",
        id: 1,
        method: "initialize",
        params: { protocolVersion: "2025-06-18" },
      })
    ).json()) as { result: { protocolVersion: string; serverInfo: { name: string } } };
    expect(init.result.protocolVersion).toBe("2025-06-18");
    expect(init.result.serverInfo.name).toBe("canopticon");
    const list = (await (await rpc({ jsonrpc: "2.0", id: 2, method: "tools/list" })).json()) as {
      result: { tools: Array<{ name: string; annotations: { readOnlyHint: boolean } }> };
    };
    expect(list.result.tools.map((t) => t.name)).toEqual([
      "search",
      "list_recent",
      "read_page",
      "search_videos",
      "what_was_said",
      "get_method",
    ]);
    expect(list.result.tools.every((t) => t.annotations.readOnlyHint)).toBe(true);
  });

  it("searches the site and reads a page as Markdown", async () => {
    const theory = allTheories()[0];
    expect(searchHits(theory?.title ?? "")[0]?.title).toBe(theory?.title);
    const res = (await (
      await rpc({
        jsonrpc: "2.0",
        id: 3,
        method: "tools/call",
        params: {
          name: "read_page",
          arguments: { url: `https://canopticon.com/theories/${theory?.slug}` },
        },
      })
    ).json()) as { result: { content: Array<{ text: string }>; isError?: boolean } };
    expect(res.result.isError).toBeUndefined();
    expect(res.result.content[0]?.text).toContain(theory?.title ?? "");
  });

  it("reads only public pages", () => {
    expect(twinPath("/admin")).toBeNull();
    expect(twinPath("/op/export")).toBeNull();
    expect(twinPath("/articles/../admin")).toBeNull();
    expect(twinPath("https://canopticon.com/methods/x")).toBe("/methods/x.md");
  });

  it("gives a method as a ready-to-run instruction", async () => {
    const m = allMethods()[0];
    const res = (await (
      await rpc({
        jsonrpc: "2.0",
        id: 4,
        method: "tools/call",
        params: { name: "get_method", arguments: { slug: m?.slug } },
      })
    ).json()) as { result: { content: Array<{ text: string }> } };
    expect(res.result.content[0]?.text).toContain(`/methods/${m?.slug}`);
  });

  it("answers notifications with 202, bad JSON with a parse error, GET with 405", async () => {
    expect((await rpc({ jsonrpc: "2.0", method: "notifications/initialized" })).status).toBe(202);
    const bad = await app.fetch(
      new Request("http://test/mcp", { method: "POST", body: "{not json" }),
      env,
    );
    expect(bad.status).toBe(400);
    expect((await get("/mcp")).status).toBe(405);
  });
});

// The registry listing (server.json at the repository root, published by
// the "Publish to the MCP Registry" workflow) must describe the server
// that is actually served.
describe("the MCP Registry listing", () => {
  const listing = JSON.parse(
    readFileSync(new URL("../../../server.json", import.meta.url), "utf8"),
  ) as {
    name: string;
    description: string;
    version: string;
    remotes: { type: string; url: string }[];
  };

  it("names the live address and fits the registry's limits", () => {
    expect(listing.name).toBe("io.github.crystalford/canopticon");
    expect(listing.description.length).toBeLessThanOrEqual(100);
    expect(listing.remotes).toEqual([
      { type: "streamable-http", url: "https://canopticon.com/mcp" },
    ]);
  });

  it("carries the version the server reports", async () => {
    const res = await rpc({
      jsonrpc: "2.0",
      id: 1,
      method: "initialize",
      params: {
        protocolVersion: "2025-06-18",
        capabilities: {},
        clientInfo: { name: "t", version: "1" },
      },
    });
    const body = (await res.json()) as { result: { serverInfo: { version: string } } };
    expect(listing.version).toBe(body.result.serverInfo.version);
  });
});
