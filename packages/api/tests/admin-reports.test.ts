// The report inbox (admin/reports.ts): a report from one of the author's Claude
// chats waits in Admin with its own date and its artifact id, and is refused if
// a character of it changed on the way. Nothing here publishes.

import { describe, expect, it, vi } from "vitest";

const made: Array<{ text: string; name: string; opts: Record<string, unknown> }> = [];

vi.mock("../src/auth/middleware", () => ({
  requireAuth: () => async (c: { set: (k: string, v: string) => void }, next: () => unknown) => {
    c.set("user_id", "op1");
    await next();
  },
}));
vi.mock("../src/operator/routes/upload", () => ({
  createAndExtract: async (
    _env: unknown,
    _user: string,
    bytes: Uint8Array,
    name: string,
    _type: string,
    _size: number,
    opts: Record<string, unknown>,
  ) => {
    made.push({ text: new TextDecoder().decode(bytes), name, opts });
    return { pieceId: "p1", title: "A report", duplicate: false };
  },
}));

const { default: app } = await import("../src/admin/reports");

const empty = { bind: () => empty, all: async () => ({ results: [] }) };
const send = (body: unknown) =>
  app.request(
    "/reports",
    {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    },
    { DB: { prepare: () => empty } } as never,
  );

const sha = async (s: string) =>
  [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)))]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");

describe("the report inbox", () => {
  it("holds a report, with its date and which artifact it is", async () => {
    const text = "# Rents\n\nWhat the record says: “less”.\n";
    const res = await send({
      text,
      title: "Rents: what the record says",
      date: "2026-12-30",
      artifact_id: "a-1",
      sha256: await sha(text),
    });
    expect(res.status).toBe(200);
    const last = made.at(-1);
    expect(last?.text).toBe(text);
    expect(last?.name).toBe("rents-what-the-record-says.md");
    expect(last?.opts.hold).toBe(true);
    expect(last?.opts.ingestedFrom).toBe("claude-report");
    expect(last?.opts.extraMetadata).toEqual({ artifact_id: "a-1", report_date: "2026-12-30" });
  });

  it("refuses a text that changed on the way, an empty one and one too long", async () => {
    const before = made.length;
    expect((await send({ text: "short", sha256: await sha("shorter") })).status).toBe(422);
    expect((await send({ text: "  " })).status).toBe(400);
    expect((await send({ text: "a".repeat(200_001) })).status).toBe(413);
    expect(made.length).toBe(before);
  });

  it("says what has arrived without its title, which the probe would publish", async () => {
    let asked = "";
    const row = { id: "p1", artifact_id: "a-1", sha256: "x", status: "waiting" };
    const stmt = { bind: () => stmt, all: async () => ({ results: [row] }) };
    const DB = {
      prepare: (sql: string) => {
        asked = sql;
        return stmt;
      },
    };
    const res = await app.request("/reports", {}, { DB } as never);
    expect(await res.json()).toEqual({ count: 1, reports: [row] });
    expect(asked).not.toMatch(/title/);
  });
});
