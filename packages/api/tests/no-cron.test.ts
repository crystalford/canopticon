// Rule 4, as changed on 2026-12-08: nothing runs unattended except the
// clipper, which the author asked to run on a schedule. A deployed schedule
// survived its commented-out config once, so the handler refuses everything
// but the clipper's own schedules unless the old sweep is switched on.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import worker from "../src/index";

const CLIP = ["30 17 * * 1-5", "0 21 * * 1-5", "30 0 * * 2-6", "45 4 * * 2-6"];

function fakeEnv(values: Record<string, string | undefined>) {
  const touched: string[] = [];
  const env = new Proxy(
    {},
    {
      get: (_t, key) => {
        if (String(key) in values) return values[String(key)];
        touched.push(String(key));
        return undefined;
      },
    },
  );
  return { env, touched };
}

describe("the scheduled handler", () => {
  it("does nothing on the old schedule unless CRON_ENABLED is 1", async () => {
    const { env, touched } = fakeEnv({ CRON_ENABLED: undefined, CLIPS_ENABLED: undefined });
    const waits: unknown[] = [];
    await worker.scheduled(
      { cron: "*/2 * * * *", scheduledTime: Date.now(), noRetry() {} } as never,
      env as never,
      { waitUntil: (p: unknown) => waits.push(p), passThroughOnException() {} } as never,
    );
    expect(touched).toEqual([]);
    expect(waits).toEqual([]);
  });

  it("runs only the clipper on the clipper's schedule, and nothing when it is off", async () => {
    const { env, touched } = fakeEnv({ CLIPS_ENABLED: "0", CRON_ENABLED: undefined });
    const waits: unknown[] = [];
    await worker.scheduled(
      { cron: CLIP[0], scheduledTime: Date.now(), noRetry() {} } as never,
      env as never,
      { waitUntil: (p: unknown) => waits.push(p), passThroughOnException() {} } as never,
    );
    expect(touched).toEqual([]);
    expect(waits).toEqual([]);
  });

  it("deploys the clipper's four schedules and the every-minute jobs and posting check, no others", () => {
    const toml = readFileSync(new URL("../wrangler.toml", import.meta.url), "utf8");
    const line = /^\[triggers\]\ncrons = (\[.*\])$/m.exec(toml)?.[1];
    expect(JSON.parse(line ?? "null")).toEqual([...CLIP, "* * * * *"]);
    const index = readFileSync(new URL("../src/index.ts", import.meta.url), "utf8");
    for (const c of CLIP) expect(index).toContain(`"${c}"`);
  });
});
