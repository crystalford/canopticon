import { describe, expect, it } from "vitest";
import { X_SLOTS, nextSlots, ottawaAt, ottawaClock, slotWords } from "../src/clips/queue";
import { X_SCOPES, authorizeUrl, pkce } from "../src/clips/x";

describe("posting slots", () => {
  it("turns an Ottawa clock time into the right moment, winter and summer", () => {
    expect(ottawaAt("2026-12-09", "09:00").toISOString()).toBe("2026-12-09T14:00:00.000Z");
    expect(ottawaAt("2026-07-09", "09:00").toISOString()).toBe("2026-07-09T13:00:00.000Z");
    expect(ottawaClock(new Date("2026-12-09T22:30:00Z"))).toBe("2026-12-09 17:30");
  });

  it("gives the next free weekday and weekend slots, skipping taken and past ones", () => {
    // Tuesday 8 December, 9:20 pm in Ottawa.
    const now = new Date("2026-12-09T02:20:00Z");
    const s = nextSlots(now, ["2026-12-09T14:00:00.000Z"], 6).map((d) => ottawaClock(d));
    expect(s).toEqual([
      "2026-12-09 11:30",
      "2026-12-09 13:00",
      "2026-12-09 17:30",
      "2026-12-10 09:00",
      "2026-12-10 11:30",
      "2026-12-10 13:00",
    ]);
    // Saturday 12 December has the weekend's slots.
    const sat = nextSlots(new Date("2026-12-12T05:00:00Z"), [], X_SLOTS.weekend.length);
    expect(sat.map((d) => ottawaClock(d).slice(11))).toEqual([...X_SLOTS.weekend]);
    expect(slotWords("2026-12-09T14:00:00.000Z")).toBe("Wed 9:00 am");
  });
});

describe("connecting X by OAuth 2.0", () => {
  it("sends the author to X with PKCE and the clipper's scopes", async () => {
    const { verifier, challenge } = await pkce();
    expect(verifier).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(challenge).toMatch(/^[A-Za-z0-9_-]{43}$/);
    const u = new URL(
      authorizeUrl({
        clientId: "abc",
        redirect: "https://canopticon.com/op/admin/clips/x/callback",
        state: "s1",
        challenge,
      }),
    );
    expect(u.origin + u.pathname).toBe("https://x.com/i/oauth2/authorize");
    expect(u.searchParams.get("scope")).toBe(X_SCOPES);
    expect(X_SCOPES).toContain("media.write");
    expect(u.searchParams.get("code_challenge_method")).toBe("S256");
    expect(u.searchParams.get("redirect_uri")).toBe(
      "https://canopticon.com/op/admin/clips/x/callback",
    );
  });
});
