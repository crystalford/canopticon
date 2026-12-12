import { describe, expect, it } from "vitest";
import {
  YT_CALLBACK,
  authorizeUrl,
  tagsOf,
  tokenRequest,
  youtubeError,
  youtubeForm,
  ytText,
} from "../src/clips/youtube";
import { youtubeRow } from "../src/site/pages/settings";

describe("direct YouTube uploads", () => {
  it("asks Google for an offline token that can upload, and comes back to the site", () => {
    const u = new URL(authorizeUrl({ clientId: "abc.apps.googleusercontent.com", state: "s1" }));
    expect(u.origin + u.pathname).toBe("https://accounts.google.com/o/oauth2/v2/auth");
    expect(u.searchParams.get("redirect_uri")).toBe(YT_CALLBACK);
    expect(u.searchParams.get("access_type")).toBe("offline");
    expect(u.searchParams.get("prompt")).toBe("select_account consent");
    expect(u.searchParams.get("scope")).toContain("youtube.upload");
    expect(u.searchParams.get("state")).toBe("s1");
  });

  it("trades a code for tokens with the client's secret in the form", async () => {
    let sent = "";
    const f = (async (_u: string, init: RequestInit) => {
      sent = String(init.body);
      return new Response(
        JSON.stringify({ access_token: "a1", refresh_token: "r1", expires_in: 3599 }),
      );
    }) as unknown as typeof fetch;
    const t = await tokenRequest(
      { clientId: "id", clientSecret: "sec" },
      { grant_type: "authorization_code", code: "c" },
      f,
    );
    expect(t.ok && t.access).toBe("a1");
    expect(t.ok && t.refresh).toBe("r1");
    expect(sent).toContain("client_secret=sec");
    expect(sent).toContain("grant_type=authorization_code");
  });

  it("goes up as a Short only from a vertical of three minutes or less", () => {
    expect(youtubeForm({ vertical_key: "v", clip_start: 0, clip_end: 90 })).toEqual({
      key: "vertical",
      short: true,
    });
    expect(youtubeForm({ vertical_key: "v", clip_start: 0, clip_end: 240 }).short).toBe(false);
    expect(youtubeForm({ vertical_key: null, clip_start: 0, clip_end: 60 }).key).toBe("wide");
  });

  it("drops the characters YouTube refuses and keeps within its lengths", () => {
    expect(ytText("Poilievre <> Carney", 100)).toBe("Poilievre  Carney");
    const long = ytText("x".repeat(150), 100);
    expect(new TextEncoder().encode(long).length).toBeLessThanOrEqual(100);
    expect(long.endsWith("…")).toBe(true);
  });

  it("says plainly which of YouTube's two limits was hit", () => {
    const body = (reason: string) =>
      JSON.stringify({ error: { message: "m", errors: [{ reason }] } });
    expect(youtubeError(400, body("uploadLimitExceeded"))).toContain("channel");
    expect(youtubeError(403, body("quotaExceeded"))).toContain("quota");
    expect(youtubeError(401, body("authError"))).toBe("YouTube answered 401: m");
  });

  it("tags a clip with its story and speaker", () => {
    expect(tagsOf({ story: "Stellantis", speaker: "Hon. Mélanie Joly" })).toEqual([
      "Stellantis",
      "Mélanie Joly",
      "Canadian politics",
    ]);
  });

  it("Settings shows how to connect, and the channel once connected", () => {
    const off = youtubeRow(null);
    expect(off).toContain('action="/op/admin/clips/youtube/start"');
    expect(off).toContain(YT_CALLBACK);
    expect(off).toContain("Feature eligibility");
    const on = youtubeRow("Canopticon");
    expect(on).toContain("<strong>Canopticon</strong>");
    expect(on).toContain('value="youtube_oauth"');
  });
});
