import { describe, expect, it } from "vitest";
import { ADSENSE_CLIENT, adsAllowed, shell } from "../src/site/layout";

const page = (path: string, body = "<p>Text</p>") => ({ path, body, title: "T", description: "D" });

describe("AdSense", () => {
  it("loads on an ordinary public page", () => {
    const html = shell(page("/articles/x"));
    expect(html).toContain(`adsbygoogle.js?client=${ADSENSE_CLIENT}`);
  });
  it("stays off clip, video and admin pages", () => {
    for (const p of [
      "/clips/abc",
      "/videos",
      "/videos?in=senate",
      "/embed/clips/a",
      "/said",
      "/files/x",
      "/admin",
    ])
      expect(adsAllowed(page(p))).toBe(false);
  });
  it("stays off any page that shows a clip card or a video", () => {
    expect(adsAllowed(page("/news", '<li class="clip-c">'))).toBe(false);
    expect(adsAllowed(page("/articles/x", "<video src=a></video>"))).toBe(false);
  });
  it("stays off for the signed-in operator and on noindex pages", () => {
    expect(adsAllowed({ ...page("/"), signedIn: true })).toBe(false);
    expect(adsAllowed({ ...page("/search"), noindex: true })).toBe(false);
  });
});
