// POST /clip — server-to-server (2026-12-08, the clipper). The publication
// Worker sends a source address, a start, a length and the caption cues; the
// Container cuts the moment with ffmpeg (video-renderer/src/clip/cut.ts) and
// the MP4 comes straight back in the response. This Worker keeps nothing: the
// caller stores the clip in its own bucket.

import { Hono } from "hono";
import type { Env } from "../env";

const app = new Hono<{ Bindings: Env }>();

interface ContainerNamespaceLike {
  get(id: DurableObjectId): { fetch(request: Request): Promise<Response> };
  idFromName(name: string): DurableObjectId;
}

async function forward(
  c: {
    env: Env;
    req: { header(n: string): string | undefined; text(): Promise<string> };
    json: (b: unknown, s?: number) => Response;
  },
  path: string,
): Promise<Response> {
  if (!c.env.VIDEO_INTERNAL_TOKEN)
    return c.json({ ok: false, error: "VIDEO_INTERNAL_TOKEN not configured" }, 503);
  if (c.req.header("x-internal-token") !== c.env.VIDEO_INTERNAL_TOKEN)
    return c.json({ ok: false, error: "unauthorized" }, 401);
  const body = await c.req.text();
  const ns = c.env.RENDER_CONTAINER as unknown as ContainerNamespaceLike;
  // One instance name for clips, so a clip waits behind another clip and not
  // behind a long render. Drawing a film's turns is shared out over a few more
  // (2027-01-01, the api's montage-make.ts).
  const lane = Number(c.req.header("x-lane") ?? 0);
  const stub = ns.get(ns.idFromName(lane === 1 || lane === 2 ? `clipper-${lane}` : "clipper"));
  try {
    const res = await stub.fetch(
      new Request(`https://render${path}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body,
      }),
    );
    const headers = new Headers();
    for (const h of [
      "content-type",
      "x-walltime-ms",
      "x-est-cost-cents",
      "x-duration-s",
      "x-removed-s",
      "x-bytes",
      "x-shape",
      "x-draws",
      "x-said",
    ]) {
      const v = res.headers.get(h);
      if (v) headers.set(h, v);
    }
    return new Response(res.body, { status: res.status, headers });
  } catch (err) {
    return c.json({ ok: false, error: (err as Error).message }, 502);
  }
}

app.post("/clip", (c) => forward(c as never, "/clip"));
app.post("/clip/audio", (c) => forward(c as never, "/audio"));
app.post("/clip/frame", (c) => forward(c as never, "/frame"));
app.post("/clip/multi", (c) => forward(c as never, "/multi"));
app.post("/clip/commentary", (c) => forward(c as never, "/commentary"));
app.post("/clip/sheet", (c) => forward(c as never, "/sheet"));
app.post("/clip/fit", (c) => forward(c as never, "/fit"));
app.post("/clip/montage/look", (c) => forward(c as never, "/montage/look"));
app.post("/clip/montage/ends", (c) => forward(c as never, "/montage/ends"));
app.post("/clip/montage/heard", (c) => forward(c as never, "/montage/heard"));
app.post("/clip/montage/sound", (c) => forward(c as never, "/montage/sound"));
app.post("/clip/montage/voice", (c) => forward(c as never, "/montage/voice"));
app.post("/clip/montage/shot", (c) => forward(c as never, "/montage/shot"));
app.post("/clip/montage/join", (c) => forward(c as never, "/montage/join"));

/** Whether the cutter's container starts and answers, and if not, why. */
app.get("/clip/health", async (c) => {
  if (
    c.req.header("x-internal-token") !== c.env.VIDEO_INTERNAL_TOKEN ||
    !c.env.VIDEO_INTERNAL_TOKEN
  )
    return c.json({ ok: false, error: "unauthorized" }, 401);
  const ns = c.env.RENDER_CONTAINER as unknown as ContainerNamespaceLike;
  const stub = ns.get(ns.idFromName("clipper"));
  const t0 = Date.now();
  try {
    const res = await stub.fetch(new Request("https://render/health"));
    // Whether it can draw a montage too (OpenCV and the rest are in its image).
    const drawing = await stub
      .fetch(new Request("https://render/montage/ready"))
      .then(async (r) => ((await r.json()) as { line?: string }).line ?? `answered ${r.status}`)
      .catch((e: Error) => e.message);
    return c.json({
      ok: res.ok,
      status: res.status,
      body: (await res.text()).slice(0, 600),
      montage: drawing.slice(0, 200),
      ms: Date.now() - t0,
    });
  } catch (err) {
    return c.json({ ok: false, error: (err as Error).message, ms: Date.now() - t0 }, 502);
  }
});

export default app;
