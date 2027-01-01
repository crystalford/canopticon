import { describe, expect, it } from "vitest";
import {
  EXPECT_S,
  type Job,
  barShare,
  jobFor,
  jobView,
  jobsNamed,
  machineGone,
} from "../src/clips/jobs";
import { renderClipAdmin } from "../src/site/pages/clips-admin";
import { SITE_JS } from "../src/site/script";

const job = {
  id: "j1",
  kind: "cut",
  target: "480cc455a1d6433a",
  label: "Cutting: a clip",
  args: null,
  status: "running",
  stage: "Cutting the video",
  pct: 25,
  expect_s: 150,
  line: null,
  page: "/admin/clips/480cc455a1d6433a",
  created_at: "2026-12-09 23:00:00",
  started_at: "2026-12-09 23:00:10",
  finished_at: null,
} as const;

const clip = {
  id: "480cc455a1d6433a",
  day: "2026-12-09",
  kind: "exchange",
  status: "planned",
  score: 9,
  headline: "Poilievre presses Carney on home invasions",
  source_title: "Question Period for HoC Sitting No. 182",
  source_id: "parlvu:46336",
  start_s: 1700,
  end_s: 1880,
  text: "Words",
  segments: JSON.stringify([{ from: 1700, to: 1880 }]),
  public: 0,
  clip_key: null,
};

describe("background jobs", () => {
  it("fills the bar by stage or by time, never full until done", () => {
    expect(barShare({ status: "queued", pct: 0, elapsed: 0, expect: 150 })).toBe(2);
    expect(barShare({ status: "running", pct: 25, elapsed: 15, expect: 150 })).toBe(25);
    expect(barShare({ status: "running", pct: 25, elapsed: 120, expect: 150 })).toBe(80);
    expect(barShare({ status: "running", pct: 25, elapsed: 900, expect: 150 })).toBe(95);
    expect(barShare({ status: "done", pct: 100, elapsed: 160, expect: 150 })).toBe(100);
  });

  it("times a running job from its start", () => {
    const v = jobView(job as never, Date.parse("2026-12-09T23:01:10Z"));
    expect(v.elapsed).toBe(60);
    expect(v.expect).toBe(150);
  });

  it("finds the open job on a clip, not a finished one", () => {
    expect(jobFor([job as never], clip.id)?.id).toBe("j1");
    expect(jobFor([{ ...job, status: "done" } as never], clip.id)).toBeUndefined();
    expect(Object.keys(EXPECT_S)).toContain("commentary");
  });

  it("shows a clip being cut with its bar, and no trim buttons", () => {
    const html = renderClipAdmin(clip as never, {
      claude: true,
      apify: null,
      x: null,
      flash: {},
      jobs: [job as never],
    });
    expect(html).toContain(`data-job-for="${clip.id}"`);
    expect(html).toContain("You can leave this page");
    expect(html).not.toContain("Where it starts and ends");
    expect(html).not.toContain("Cut it again as it is");
    expect(html).toContain("data-jobs");
  });

  it("offers each network not sent yet, one at a time", () => {
    const html = renderClipAdmin(
      {
        ...clip,
        status: "cut",
        public: 1,
        clip_key: "clips/a.mp4",
        vertical_key: "clips/a-v.mp4",
        buffer_sent: JSON.stringify([
          { service: "tiktok", name: "t", id: "1", at: "2026-12-10T12:00:00Z" },
        ]),
      } as never,
      {
        claude: true,
        apify: null,
        x: null,
        buffer: true,
        outlets: ["tiktok", "youtube", "threads"].map((id) => ({
          id,
          name: id,
          via: "Buffer" as const,
          auto: true,
          today: 0,
          limit: null,
          rule: "",
        })),
        flash: {},
      },
    );
    expect(html).toContain("Posted");
    expect(html).toContain('formaction="/op/admin/clips/shorts-now?to=youtube"');
    expect(html).toContain('formaction="/op/admin/clips/shorts-now?to=threads"');
    expect(html).not.toContain('formaction="/op/admin/clips/shorts-now?to=tiktok"');
  });

  it("keeps the page script valid", () => {
    expect(() => new Function(SITE_JS)).not.toThrow();
    expect(SITE_JS).toContain("/op/admin/jobs");
  });
});

describe("the vertical's date", () => {
  it("puts the day beside the room", async () => {
    const { withDate } = await import("../src/clips/watch");
    expect(withDate("House of Commons", "2026-12-09")).toBe("House of Commons, 9 December 2026");
    expect(withDate("", "2026-12-09")).toBe("9 December 2026");
    expect(withDate("Senate of Canada", null)).toBe("Senate of Canada");
  });
});

describe("where each cut is headed", () => {
  it("says when a cut goes to X and to TikTok, or why it does not", async () => {
    const { headed } = await import("../src/site/pages/clips-admin");
    const cut = {
      ...clip,
      status: "cut",
      clip_key: "clips/a.mp4",
      vertical_key: "clips/a-v.mp4",
      clip_start: 0,
      clip_end: 100,
      public: 1,
    };
    const long = {
      ...cut,
      id: "6c7a73cd0a364877",
      clip_end: 700,
      vertical_key: null,
      post_score: 8,
    };
    const at = "2026-12-10T00:00:00.000Z";
    const a = {
      claude: true,
      apify: null,
      x: "thecanopticon",
      buffer: true,
      autopilot: true,
      line: {
        x: new Map([[cut.id, { pos: 1, at, headline: "A" }]]),
        shorts: new Map(),
      },
      places: new Map([
        [
          cut.id,
          [
            { net: "threads" as const, place: 3 },
            { net: "tiktok" as const, place: 1 },
          ],
        ],
      ]),
      flash: {},
    } as never;
    // From each network's own line (2026-12-16).
    expect(headed(cut as never, a)).toBe(
      "Waiting: X next, about 7:00 pm; TikTok next, Threads 3rd in line.",
    );
    expect(headed(long as never, a)).toBe("Too long for a vertical video.");
    // While he posts by hand the logos say it (2026-12-26).
    expect(headed(long as never, { ...(a as object), autopilot: false } as never)).toBe("");
  });
});

describe("the box of finished jobs", () => {
  it("keeps the newest of several that ended on one thing, and every other one", async () => {
    const env = { DB: { prepare: () => ({ bind: () => ({ first: async () => null }) }) } } as never;
    const j = (id: string, target: string | null, status: string) =>
      ({ id, target, status, label: id }) as Job;
    const got = await jobsNamed(env, [
      j("made", "a", "done"),
      j("ready", "a", "done"),
      j("again", "b", "running"),
      j("before", "b", "done"),
      j("none", null, "done"),
    ]);
    expect(got.map((x) => x.id)).toEqual(["made", "again", "none"]);
  });
  it("says when it ended", () => {
    const v = jobView({ finished_at: "2027-01-01 15:36:51", started_at: null } as Job);
    expect(v.at).toBe(Date.parse("2027-01-01T15:36:51Z"));
  });
});

describe("a machine that was not there", () => {
  const gone =
    "Turn 2 could not be drawn (500: Failed to start container: Maximum number of running container instances exceeded).";
  it("is asked again six times, then said plainly", () => {
    let args: string | null = null;
    for (let k = 0; k < 6; k++) {
      const a = machineGone({ kind: "montage", args }, gone);
      expect(a?.args).toBeTruthy();
      args = a?.args ?? null;
    }
    const last = machineGone({ kind: "montage", args }, gone);
    expect(last?.args).toBeUndefined();
    expect(last?.line).not.toContain("container");
  });
  it("knows one that is being swapped over", () => {
    const line =
      'Turn 4 could not be drawn (503: {"error":"Service Unavailable","message":"Service Unavailable","statusCode":503}).';
    expect(machineGone({ kind: "montage", args: null }, line)?.args).toBeTruthy();
  });
  it("leaves a real fault alone, and work that cannot carry on", () => {
    expect(
      machineGone({ kind: "montage", args: null }, "You have not read any of it yet."),
    ).toBeNull();
    expect(
      machineGone(
        { kind: "montage", args: null },
        "The recording behind turn 2 has no video any more.",
      ),
    ).toBeNull();
    expect(machineGone({ kind: "youtube", args: null }, gone)).toBeNull();
  });
});
