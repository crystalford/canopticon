// The Cloudflare Container running ffmpeg + Remotion (packages/video-renderer).
//
// A Container is a Durable Object that proxies fetch() to a long-running
// process inside a container image — built from the Dockerfile at
// packages/video-renderer/Dockerfile and wired via wrangler.toml's
// [[containers]] block (image = "../video-renderer/Dockerfile",
// class_name = "RenderContainer", matching this class's export name).
//
// The base Container.fetch() (from @cloudflare/containers) already starts
// the container on first use and forwards the request to `defaultPort` —
// no custom routing needed here. The video-renderer's Fastify server
// listens on 8080 (PORT env var; packages/video-renderer/src/server.ts).
// render/client.ts calls the DO stub's fetch() directly with a
// POST /render request; the container's own Fastify app owns that route.
import { Container } from "@cloudflare/containers";
import type { Env } from "../env.ts";

/** No call here runs this long: the Worker that makes it is stopped first. */
export const LEFT_MS = 16 * 60_000;

/** What the library keeps to itself about when to sleep. */
interface Sleeper {
  inflightRequests: number;
  isActivityExpired(): boolean;
}

/** Whether calls it still counts as under way were really left. Pure. */
export const wasLeft = (open: number, askedAt: number, now: number): boolean =>
  open > 0 && now - askedAt > LEFT_MS;

// Awake, it is paid for by the second, all 12 GB of it, whether it works or
// waits (2026-12-29, the author: "my Cloudflare bill was $158 last month"). In
// December it was awake 150 hours for 45 hours of processor time. Two things keep
// a renderer up for nothing:
//   - Waiting five minutes after each call. It waits one now.
//   - The library never sleeps while a call is under way, and a call is under
//     way until its answer is read to the end, so one whose reader was stopped
//     half way counts for ever. Aldershot met it in September (src/render.ts
//     there), and a renderer in another project was up 271 hours in a row.
export class RenderContainer extends Container<Env> {
  override defaultPort = 8080;
  /** Past the last call. The clipper's calls come in runs, seconds apart. */
  override sleepAfter = "1m";
  private askedAt = 0;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx as never, env);
    const own = this as unknown as Sleeper;
    const usual = own.isActivityExpired.bind(this);
    own.isActivityExpired = () => {
      if (!wasLeft(own.inflightRequests, this.askedAt, Date.now())) return usual();
      own.inflightRequests = 0;
      return true;
    };
  }

  override fetch(request: Request): Promise<Response> {
    this.askedAt = Date.now();
    return super.fetch(request);
  }
}
