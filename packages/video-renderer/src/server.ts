// Cloudflare Container entry — the canopticon-video renderer.
//
// Fastify on :8080.
//   POST /render — segment JSON in, MP4 binary out
//   GET  /health — liveness JSON
//
// The Worker calls this Container via env.RENDER_CONTAINER.fetch(...).
// Cloudflare routes the request to a Container instance; this server
// responds. Phase 0's contract:
//
//   request:  POST /render
//             Content-Type: application/json
//             Body: §7b Segment JSON (validated by zod)
//
//   response: 200
//             Content-Type: video/mp4
//             X-Walltime-Ms: <int>
//             X-Est-Cost-Cents: <float>
//             X-Chunks: <int>
//             Body: MP4 binary
//
//   On error: 4xx/5xx
//             Content-Type: application/json
//             Body: { ok: false, error: string }
//
// The Worker writes the MP4 to R2 from the response body. No long-lived
// R2 credentials inside the Container.

import { createReadStream } from "node:fs";
import { SegmentSchema } from "@canopticon/shared/video/segment-schema";
import Fastify, { type FastifyReply } from "fastify";
import { cutCommentary, validCommentary } from "./clip/commentary.js";
import {
  cutAudio,
  cutClip,
  cutMulti,
  grabFrame,
  sheetOf,
  sheetTimes,
  validClip,
  validMulti,
} from "./clip/cut.js";
import { fitVideo, validFit } from "./clip/fit.js";
import { heardIn, validHeard } from "./clip/heard.js";
import {
  DRAWS,
  type Made,
  drawShot,
  endsOf,
  joinShots,
  lookAt,
  montageReady,
  soundOnly,
  studioVoice,
  validJoin,
  validShot,
} from "./clip/montage.js";
import { estimateContainerCostCents } from "./cost/meter.js";
import { renderSegment } from "./render/orchestrator.js";
import { transcribeVideoUrl } from "./sourcing/transcribe-video.js";

const PORT = Number(process.env.PORT ?? 8080);

const app = Fastify({
  logger: { level: process.env.LOG_LEVEL ?? "info" },
  bodyLimit: 5 * 1024 * 1024, // 5 MB — segment JSON should be much smaller
});

app.get("/health", async (_req, _reply) => ({
  ok: true,
  service: "canopticon-video-renderer",
  ts: new Date().toISOString(),
  /** Seconds since it woke: small when it had been asleep. */
  up: Math.round(process.uptime()),
}));

app.post("/render", async (req, reply) => {
  const parsed = SegmentSchema.safeParse(req.body);
  if (!parsed.success) {
    reply.code(400);
    return { ok: false, error: `invalid segment: ${JSON.stringify(parsed.error.format())}` };
  }
  const segment = parsed.data;
  req.log.info({ segmentId: segment.id, template: segment.template }, "render start");
  const result = await renderSegment(segment);
  if (!result.ok || !result.mp4) {
    reply.code(500);
    return { ok: false, error: result.error ?? "unknown render failure" };
  }
  const cost = estimateContainerCostCents(result.walltime_ms);
  reply
    .code(200)
    .header("content-type", "video/mp4")
    .header("x-walltime-ms", String(result.walltime_ms))
    .header("x-est-cost-cents", cost.toFixed(4))
    .header("x-chunks", String(result.chunks))
    .header("x-clips-fetched", String(result.clips_fetched))
    .header("x-captions-aligned", String(result.captions_aligned))
    .header("x-narrator-seconds", result.narrator_seconds.toFixed(2))
    .header("x-beats-snapped", String(result.beats_snapped));
  return result.mp4;
});

// POST /transcribe — full-video transcription for corpus ingestion, not
// video rendering. Body: { url: string }. Returns JSON (not a media
// binary): the plain transcript plus whatever publish metadata yt-dlp
// found (title, channel, publish date, duration). See
// sourcing/transcribe-video.ts for the yt-dlp + whisperx pipeline.
interface TranscribeBody {
  url?: unknown;
  timestamped?: unknown;
}

app.post("/transcribe", async (req, reply) => {
  const body = req.body as TranscribeBody;
  const url = typeof body?.url === "string" ? body.url.trim() : "";
  if (!url) {
    reply.code(400);
    return { ok: false, error: "missing url" };
  }
  const timestamped = body?.timestamped === true;
  req.log.info({ url, timestamped }, "transcribe start");
  const result = await transcribeVideoUrl(url, { timestamped });
  if (!result.ok) {
    reply.code(500);
    return { ok: false, error: result.error ?? "unknown transcription failure" };
  }
  return result;
});

// POST /clip — one moment cut from a long recording, captions burned in
// (clip/cut.ts). JSON in, MP4 binary out.
app.post("/clip", async (req, reply) => {
  const parsed = validClip(req.body);
  if (typeof parsed === "string") {
    reply.code(400);
    return { ok: false, error: parsed };
  }
  req.log.info({ start: parsed.start_s, dur: parsed.duration_s }, "clip start");
  const result = await cutClip(parsed);
  if (!result.ok) {
    reply.code(500);
    return { ok: false, error: result.error };
  }
  reply
    .code(200)
    .header("content-type", "video/mp4")
    .header("x-walltime-ms", String(result.ms))
    .header("x-est-cost-cents", estimateContainerCostCents(result.ms).toFixed(4));
  return result.mp4;
});

// POST /multi — several stretches of one recording joined into one video
// (a supercut), captions on the joined timeline. JSON in, MP4 out.
app.post("/multi", async (req, reply) => {
  const parsed = validMulti(req.body);
  if (typeof parsed === "string") {
    reply.code(400);
    return { ok: false, error: parsed };
  }
  req.log.info({ segments: parsed.segments.length, layout: parsed.layout }, "multi start");
  const result = await cutMulti(parsed);
  if (!result.ok) {
    reply.code(500);
    return { ok: false, error: result.error };
  }
  reply
    .code(200)
    .header("content-type", "video/mp4")
    .header("x-duration-s", result.seconds.toFixed(2))
    .header("x-removed-s", result.removed.toFixed(2))
    .header("x-walltime-ms", String(result.ms))
    .header("x-est-cost-cents", estimateContainerCostCents(result.ms).toFixed(4));
  return result.mp4;
});

// POST /commentary — the clip's pieces and the author's takes joined, his
// words captioned, the sign-off at the end (clip/commentary.ts).
app.post("/commentary", async (req, reply) => {
  const parsed = validCommentary(req.body);
  if (typeof parsed === "string") {
    reply.code(400);
    return { ok: false, error: parsed };
  }
  req.log.info({ parts: parsed.parts.length, layout: parsed.layout }, "commentary start");
  const result = await cutCommentary(parsed);
  if (!result.ok) {
    reply.code(500);
    return { ok: false, error: result.error };
  }
  reply
    .code(200)
    .header("content-type", "video/mp4")
    .header("x-walltime-ms", String(result.ms))
    .header("x-est-cost-cents", estimateContainerCostCents(result.ms).toFixed(4));
  return result.mp4;
});

// POST /audio — { url, start_s, duration_s } → MP3 of that stretch.
app.post("/audio", async (req, reply) => {
  const b = req.body as { url?: unknown; start_s?: unknown; duration_s?: unknown };
  if (typeof b?.url !== "string" || !/^https:\/\//.test(b.url)) {
    reply.code(400);
    return { ok: false, error: "url must be https" };
  }
  const r = await cutAudio(b.url, Number(b.start_s) || 0, Number(b.duration_s) || 60);
  if (!r.ok) {
    reply.code(500);
    return { ok: false, error: r.error };
  }
  reply.code(200).header("content-type", "audio/mpeg");
  return r.mp3;
});

// POST /frame — { url, at_s } → one JPEG frame.
app.post("/frame", async (req, reply) => {
  const b = req.body as { url?: unknown; at_s?: unknown };
  if (typeof b?.url !== "string" || !/^https:\/\//.test(b.url)) {
    reply.code(400);
    return { ok: false, error: "url must be https" };
  }
  const r = await grabFrame(b.url, Number(b.at_s) || 0);
  if (!r.ok) {
    reply.code(500);
    return { ok: false, error: r.error };
  }
  reply.code(200).header("content-type", "image/jpeg");
  return r.jpg;
});

// POST /sheet — { url, ats } → small pictures of a recording on one JPEG.
app.post("/sheet", async (req, reply) => {
  const b = req.body as { url?: unknown; ats?: unknown };
  const ats = sheetTimes(b?.ats);
  if (typeof b?.url !== "string" || !/^https:\/\//.test(b.url) || !ats.length) {
    reply.code(400);
    return { ok: false, error: "an https url and the seconds to look at" };
  }
  const r = await sheetOf(b.url, ats);
  if (!r.ok) {
    reply.code(500);
    return { ok: false, error: r.error };
  }
  reply.code(200).header("content-type", "image/jpeg");
  return r.jpg;
});

// POST /fit — somebody else's video, whole, fitted to one of the two frames
// for him to answer (clip/fit.ts).
app.post("/fit", async (req, reply) => {
  const parsed = validFit(req.body);
  if (typeof parsed === "string") {
    reply.code(400);
    return { ok: false, error: parsed };
  }
  req.log.info({ seconds: parsed.to - parsed.from, layout: parsed.layout }, "fit start");
  const r = await fitVideo(parsed);
  if (r.ok) reply.header("x-shape", r.tall ? "tall" : "wide");
  return film(reply, r);
});

// A montage: a look at a stretch, one shot drawn, the shots joined
// (clip/montage.ts). The films are sent from disk, never held whole.
app.post("/montage/look", async (req, reply) => {
  const r = await lookAt(req.body);
  if (!r.ok) reply.code(r.bad ? 400 : 500);
  return r;
});

app.post("/montage/ends", async (req, reply) => {
  const r = await endsOf(req.body);
  if (!r.ok) reply.code(r.bad ? 400 : 500);
  return r;
});

// Where the words of a line really are (clip/heard.ts).
app.post("/montage/heard", async (req, reply) => {
  const parsed = validHeard(req.body);
  if (typeof parsed === "string") {
    reply.code(400);
    return { ok: false, error: parsed };
  }
  const r = await heardIn(parsed);
  if (!r.ok) reply.code(500);
  return r;
});

app.get("/montage/ready", async () => ({ ok: true, line: await montageReady() }));

const film = (reply: FastifyReply, r: Made | { ok: false; error: string }, type = "video/mp4") => {
  if (!r.ok) {
    reply.code(500);
    return { ok: false, error: r.error };
  }
  const file = createReadStream(r.path);
  file.on("close", () => void r.done());
  reply
    .code(200)
    .header("content-type", type)
    .header("content-length", String(r.bytes))
    .header("x-bytes", String(r.bytes))
    .header("x-walltime-ms", String(r.ms))
    .header("x-est-cost-cents", estimateContainerCostCents(r.ms).toFixed(4));
  return reply.send(file);
};

app.post("/montage/shot", async (req, reply) => {
  const parsed = validShot(req.body);
  if (typeof parsed === "string") {
    reply.code(400);
    return { ok: false, error: parsed };
  }
  reply.header("x-draws", String(DRAWS));
  return film(reply, await drawShot(parsed));
});

app.post("/montage/join", async (req, reply) => {
  const parsed = validJoin(req.body);
  if (typeof parsed === "string") {
    reply.code(400);
    return { ok: false, error: parsed };
  }
  req.log.info({ shots: parsed.shots.length }, "montage join");
  return film(reply, await joinShots(parsed));
});

app.post("/montage/sound", async (req, reply) => {
  const parsed = validJoin(req.body, true);
  if (typeof parsed === "string") {
    reply.code(400);
    return { ok: false, error: parsed };
  }
  return film(reply, await soundOnly(parsed), "audio/mpeg");
});

// One of his recordings, as a studio would have heard it (montage/studio.py).
app.post("/montage/voice", async (req, reply) => {
  const url = (req.body as { url?: unknown } | null)?.url;
  if (typeof url !== "string" || !/^https:\/\//.test(url)) {
    reply.code(400);
    return { ok: false, error: "Which recording?" };
  }
  const { got, ends } = await studioVoice(url);
  // Always said, so an api that hears nothing knows this is an older renderer.
  reply.header("x-said", ends || "0,0");
  return film(reply, got, "audio/flac");
});

app.setErrorHandler((err: Error, _req, reply) => {
  app.log.error(err);
  reply.code(500).send({ ok: false, error: err.message });
});

// Asked to stop, it finishes the call it is on, takes no more, and stops. The
// first process of a container is not stopped by SIGTERM unless it says so
// (2026-12-29).
for (const s of ["SIGTERM", "SIGINT"] as const)
  process.on(s, () => void app.close().finally(() => process.exit(0)));

const start = async (): Promise<void> => {
  try {
    await app.listen({ port: PORT, host: "0.0.0.0" });
    app.log.info(`canopticon-video-renderer listening on :${PORT}`);
  } catch (err) {
    app.log.error(err);
    process.exit(1);
  }
};

start();
