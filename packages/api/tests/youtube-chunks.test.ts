import { describe, expect, it } from "vitest";
import { CHUNK, removeBroken, sendChunks } from "../src/clips/youtube";

const SIZE = CHUNK * 2 + 1000;
const env = {
  FILES: {
    get: async (_k: string, o: { range: { length: number } }) => ({
      arrayBuffer: async () => new ArrayBuffer(o.range.length),
    }),
  },
} as never;
const more = (to: number) =>
  new Response(null, { status: 308, headers: { range: `bytes=0-${to}` } });
const quick = async () => {};

/** YouTube's side: what each call was, and what it answers in turn. */
function side(answers: Array<() => Response>) {
  const asked: string[] = [];
  const f = (async (_u: string, i: RequestInit) => {
    asked.push(new Headers(i.headers).get("content-range") ?? "");
    const a = answers.shift();
    if (!a) throw new Error("asked too often");
    return a();
  }) as unknown as typeof fetch;
  return { asked, f };
}
const drop = () => {
  throw new Error("Network connection lost.");
};
const made = () => new Response('{"id":"abc"}', { status: 200 });

describe("a long video goes to YouTube in pieces (2026-12-27)", () => {
  it("sends each piece once, in order", async () => {
    const y = side([() => more(CHUNK - 1), () => more(CHUNK * 2 - 1), made]);
    expect(await sendChunks(env, "k", SIZE, "https://y", y.f, quick)).toMatchObject({
      status: 200,
    });
    expect(y.asked).toEqual([
      `bytes 0-${CHUNK - 1}/${SIZE}`,
      `bytes ${CHUNK}-${CHUNK * 2 - 1}/${SIZE}`,
      `bytes ${CHUNK * 2}-${SIZE - 1}/${SIZE}`,
    ]);
  });

  it("asks what arrived when the connection drops, and goes on from there", async () => {
    const y = side([
      () => more(CHUNK - 1),
      drop,
      () => more(CHUNK + 999),
      () => more(SIZE - 11),
      made,
    ]);
    expect((await sendChunks(env, "k", SIZE, "https://y", y.f, quick)).status).toBe(200);
    expect(y.asked[2]).toBe(`bytes */${SIZE}`);
    expect(y.asked[3]).toBe(
      `bytes ${CHUNK + 1000}-${CHUNK * 2 + 999}/${SIZE}`.replace(
        String(CHUNK * 2 + 999),
        String(Math.min(CHUNK * 2 + 999, SIZE - 1)),
      ),
    );
  });

  it("learns the video's id when only the last answer was lost", async () => {
    const y = side([() => more(CHUNK - 1), () => more(CHUNK * 2 - 1), drop, made]);
    expect((await sendChunks(env, "k", SIZE, "https://y", y.f, quick)).text).toContain("abc");
    expect(y.asked).toHaveLength(4);
  });

  it("gives up after a while, and passes on a refusal at once", async () => {
    const y = side(Array.from({ length: 6 }, () => drop));
    expect((await sendChunks(env, "k", SIZE, "https://y", y.f, quick)).status).toBe(0);
    const no = side([() => new Response("no", { status: 403 })]);
    expect((await sendChunks(env, "k", SIZE, "https://y", no.f, quick)).status).toBe(403);
    expect(no.asked).toHaveLength(1);
  });
});

describe("uploads that never arrived whole", () => {
  it("are taken down, and anything with a length is left alone", async () => {
    const deleted: string[] = [];
    const f = (async (u: string, i: RequestInit = {}) => {
      const id = /id=([^&]+)/.exec(u)?.[1] ?? "";
      if (i.method === "DELETE") {
        deleted.push(id);
        return new Response(null, { status: 204 });
      }
      const whole = id.startsWith("whole");
      return Response.json({
        items: [
          {
            status: { uploadStatus: whole ? "processed" : "uploaded" },
            contentDetails: { duration: whole ? "PT4M57S" : "P0D" },
          },
        ],
      });
    }) as unknown as typeof fetch;
    expect(await removeBroken("t", ["broken00001", "whole000001"], f)).toEqual([
      "broken00001: taken down",
      "whole000001: left alone, it has a length",
    ]);
    expect(deleted).toEqual(["broken00001"]);
  });
});
