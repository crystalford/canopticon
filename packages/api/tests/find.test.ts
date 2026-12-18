import { describe, expect, it } from "vitest";
import { bestHit, findMoment, linkSource, quoteSearches } from "../src/clips/find";

describe("find this moment (2026-12-17)", () => {
  it("knows a recording by its link", () => {
    expect(
      linkSource(
        "https://www.cpac.ca/headline-politics/episode/pm-carney?id=CC1680BE-20B6-470C-BC6A-3853D2C70DD0",
      ),
    ).toBe("cpac:cc1680be-20b6-470c-bc6a-3853d2c70dd0");
    expect(linkSource("https://youtu.be/46zLeDgFy7g")).toBe("yt:46zLeDgFy7g");
    expect(linkSource("https://www.youtube.com/watch?v=46zLeDgFy7g&t=30")).toBe("yt:46zLeDgFy7g");
    expect(
      linkSource(
        "https://parlvu.parl.gc.ca/Harmony/en/PowerBrowser/PowerBrowserV2/20261207/-1/46327",
      ),
    ).toBe("parlvu:46327");
    expect(linkSource("https://x.com/ClipsByMario/status/1")).toBeNull();
  });

  it("searches the opening words first, then the longest words", () => {
    const q = quoteSearches("It's quite modest... trade agreements, one views in the round");
    expect(q[0]).toBe(`"It quite modest trade agreements one"`);
    expect(q).toContain("agreements modest");
  });

  it("prefers the linked recording, else the newest day", () => {
    const h = (source_id: string, day: string) => ({ source_id, day }) as never;
    expect(bestHit([h("a", "2026-12-01"), h("b", "2026-12-10")], null)).toMatchObject({
      source_id: "b",
    });
    expect(bestHit([h("a", "2026-12-01"), h("b", "2026-12-10")], "a")).toMatchObject({
      source_id: "a",
    });
  });

  it("reads an unread recording, then cuts the stretch around the words", async () => {
    let read = false;
    const env = {
      DB: {
        prepare: () => ({
          bind: () => ({
            first: async () =>
              read ? { cues_key: "k", status: "read" } : { cues_key: null, status: "seen" },
          }),
        }),
      },
    } as never;
    const cuts: Array<[string, number, number]> = [];
    const r = await findMoment(
      env,
      {
        quote: "We disclosed two things. One, yes",
        link: "https://www.cpac.ca/e?id=cc1680be-20b6-470c-bc6a-3853d2c70dd0",
      },
      fetch,
      {
        read: async () => {
          read = true;
          return ["CPAC read."];
        },
        search: async () =>
          [
            {
              text: "We disclosed two things.",
              source_id: "cpac:cc1680be-20b6-470c-bc6a-3853d2c70dd0",
              t: 724.7,
              t_end: 730.8,
              turn_t0: 0,
              turn_t1: 1080,
              title: "PM Carney in Antigua",
              day: "2026-11-03",
            },
          ] as never,
        cut: async (s, a, b) => {
          cuts.push([s, a, b]);
          return { ok: true, line: "Cut 80 seconds.", id: "c1" };
        },
      },
    );
    expect(r.ok).toBe(true);
    expect(cuts[0]?.[0]).toBe("cpac:cc1680be-20b6-470c-bc6a-3853d2c70dd0");
    expect(cuts[0]?.[1]).toBeCloseTo(719.7);
    expect(r.line).toContain("Read the recording.");
  });
});
