import { describe, expect, it } from "vitest";
import {
  SOCIAL_CALLBACK,
  authorizeUrl,
  fileFor,
  finishConnect,
  openNetworks,
} from "../src/clips/social";
import { networksNote, socialRow } from "../src/site/pages/settings-social";

const socialSection = (a: Parameters<typeof socialRow>[1]) =>
  (["instagram", "facebook", "threads", "linkedin", "bluesky", "mastodon"] as const)
    .map((n) => socialRow(n, a))
    .join("") + networksNote();

const clip = (len: number, vertical = true) => ({
  id: "0123456789abcdef",
  vertical_key: vertical ? "clips/x-v.mp4" : null,
  clip_key: "clips/x.mp4",
  clip_start: 0,
  clip_end: len,
  buffer_sent: null as string | null,
});

describe("more networks", () => {
  it("asks each network for posting rights and comes back to the site", () => {
    const ig = new URL(authorizeUrl("instagram", "123", "st"));
    expect(ig.host).toBe("www.instagram.com");
    expect(ig.searchParams.get("scope")).toContain("instagram_business_content_publish");
    expect(ig.searchParams.get("redirect_uri")).toBe(SOCIAL_CALLBACK("instagram"));
    expect(new URL(authorizeUrl("threads", "1", "s")).searchParams.get("scope")).toBe(
      "threads_basic,threads_content_publish",
    );
    expect(new URL(authorizeUrl("facebook", "1", "s")).searchParams.get("scope")).toContain(
      "pages_manage_posts",
    );
    const li = new URL(authorizeUrl("linkedin", "1", "s"));
    expect(li.searchParams.get("scope")).toBe("openid profile w_member_social");
    expect(li.searchParams.get("redirect_uri")).toBe(
      "https://canopticon.com/op/admin/social/linkedin/callback",
    );
  });

  it("gives each network the version it takes", () => {
    const ig = fileFor("instagram", clip(60));
    expect(ig.ok && ig.url).toBe("https://canopticon.com/clips/0123456789abcdef-v.mp4");
    expect(fileFor("instagram", clip(60, false)).ok).toBe(false);
    const fbLong = fileFor("facebook", clip(200));
    expect(fbLong.ok && fbLong.vertical).toBe(false);
    const fbReel = fileFor("facebook", clip(60));
    expect(fbReel.ok && fbReel.vertical).toBe(true);
    expect(fileFor("threads", clip(301)).ok).toBe(false);
    const li = fileFor("linkedin", clip(60));
    expect(li.ok && li.key).toBe("clips/x.mp4");
  });

  it("offers only connected networks the clip has not gone to and can take", () => {
    const r = {
      ...clip(200),
      buffer_sent: JSON.stringify([{ service: "facebook", name: "direct" }]),
    };
    expect(
      openNetworks(r, { instagram: "@a", facebook: "Page", threads: "@a", linkedin: "Chris" }),
    ).toEqual(["instagram", "threads", "linkedin"]);
  });

  it("trades Instagram's code for a lasting token and names the account", async () => {
    const calls: string[] = [];
    const f = (async (u: string) => {
      calls.push(String(u));
      if (String(u).includes("oauth/access_token"))
        return new Response(JSON.stringify({ access_token: "short", user_id: 9 }));
      if (String(u).includes("ig_exchange_token"))
        return new Response(JSON.stringify({ access_token: "long", expires_in: 5183944 }));
      return new Response(JSON.stringify({ user_id: "17841", username: "canoptics" }));
    }) as unknown as typeof fetch;
    const r = await finishConnect("instagram", { clientId: "1", clientSecret: "s" }, "code", f);
    expect(r.ok && r.keys).toMatchObject({ token: "long", account: "17841", name: "@canoptics" });
    expect(calls[1]).toContain("client_secret=s");
  });

  it("Settings spells out every step and why TikTok and Rumble are left out", () => {
    const html = socialSection({ connected: {}, auto: {}, expires: {} });
    for (const n of ["instagram", "threads", "facebook", "linkedin"] as const)
      expect(html).toContain(SOCIAL_CALLBACK(n));
    expect(html).toContain("Instagram Tester");
    expect(html).toContain("Threads Tester");
    expect(html).toContain("Share on LinkedIn");
    expect(html).toContain("Switch to professional account");
    expect(html).toContain("TikTok</strong> stays with Buffer");
    expect(html).toContain("Rumble</strong> has no upload API");
    const on = socialSection({
      connected: { linkedin: "Chris Telford", instagram: "@canoptics" },
      auto: { instagram: true },
      expires: { linkedin: Date.now() + 3 * 86400_000 },
    });
    expect(on).toContain("Connect it again soon");
    expect(on).toContain("Autopilot posts here: turn off");
    expect(on).toContain('action="/op/admin/social/linkedin/drop"');
  });
});
