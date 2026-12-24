import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { HEROES, HERO_PHOTOS, heroAsked, heroFile, heroFor, heroNear } from "../src/site/heroes";
import { renderFront } from "../src/site/pages/front";

const files = join(__dirname, "../content/brand/files");

describe("the front page's hero", () => {
  it("has both sizes of every photograph, each credited to its archive", () => {
    for (const [name, p] of Object.entries(HERO_PHOTOS)) {
      for (const f of [`${name}.webp`, `${name}-phone.webp`])
        expect(existsSync(join(files, `hero-${f}`)), f).toBe(true);
      expect(p.credit).toMatch(
        /Library of Congress$|Library and Archives Canada, CC BY 2\.0, cropped$/,
      );
      expect(p.href).toMatch(/^https:\/\/www\.(loc\.gov|flickr\.com)\//);
    }
  });

  it("is two short sentences, none said twice", () => {
    for (const h of HEROES) expect(`${h.line} ${h.then}`.length).toBeLessThan(80);
    expect(new Set(HEROES.map((h) => `${h.line} ${h.then}`)).size).toBe(HEROES.length);
  });

  it("keeps a photograph, and the So do we lines, at least a few days apart", () => {
    const n = HEROES.length;
    for (let i = 0; i < n; i++)
      for (let d = 1; d <= 2; d++) {
        const [a, b] = [HEROES[i], HEROES[(i + d) % n]];
        expect(a?.photo).not.toBe(b?.photo);
        if (a?.then === "So do we.") expect(b?.then).not.toBe("So do we.");
      }
  });

  it("changes at midnight in Ottawa and comes round again", () => {
    expect(heroFor(new Date("2026-12-25T04:59:00Z"))).toBe(HEROES[0]);
    expect(heroFor(new Date("2026-12-25T05:01:00Z"))).toBe(HEROES[1]);
    expect(heroFor(new Date(Date.UTC(2026, 11, 24 + HEROES.length, 17)))).toBe(HEROES[0]);
    expect(heroAsked("3")).toBe(HEROES[2]);
    expect(HEROES).toContain(heroAsked("nonsense"));
  });

  it("has arrows to the pair either side, going round at the ends", () => {
    expect(heroNear(HEROES[0] as (typeof HEROES)[0])).toEqual({ before: HEROES.length, after: 2 });
    expect(heroNear(HEROES[HEROES.length - 1] as (typeof HEROES)[0]).after).toBe(1);
    const html = renderFront({ hero: HEROES[4] as (typeof HEROES)[0] });
    expect(html).toContain('href="/?hero=4" rel="nofollow" aria-label="Previous line"');
    expect(html).toContain('href="/?hero=6" rel="nofollow" aria-label="Next line"');
  });

  it("serves only its own pictures from storage", () => {
    expect(heroFile("ball.webp")).toBe("brand/hero-ball.webp");
    expect(heroFile("ball-phone.webp")).toBe("brand/hero-ball-phone.webp");
    for (const bad of ["x-header-a.webp", "constructor.webp", "../ball.webp", "ball.png"])
      expect(heroFile(bad)).toBeNull();
  });
});
