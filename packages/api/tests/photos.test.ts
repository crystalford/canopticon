import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import app from "../src/index";
import { photoFile, photoFor, photoRoutes } from "../src/site/photos";

const env = { LOG_LEVEL: "error" } as never;
const files = join(__dirname, "../content/brand/files");

describe("the photographs on pieces", () => {
  it("have both sizes, a licence, and a link to the photograph's own page", () => {
    for (const r of photoRoutes()) {
      const p = photoFor(r);
      if (!p) throw new Error(r);
      for (const f of [`${p.name}.webp`, `${p.name}-s.webp`]) {
        expect(existsSync(join(files, `photo-${f}`)), f).toBe(true);
        expect(photoFile(f)).toBe(`brand/photo-${f}`);
      }
      expect(existsSync(join(files, `photo-${p.name}-c.jpg`)), p.name).toBe(true);
      expect(p.href).toMatch(/^https:\/\/(commons\.wikimedia\.org|www\.(flickr|loc)\.)/);
      // A Creative Commons licence is always linked.
      if (p.licence.startsWith("CC")) expect(p.licenceUrl, r).toMatch(/^https:/);
      expect(p.alt.length).toBeGreaterThan(15);
      // A piece has its one plain sentence; a research report shows the
      // sentence it already has.
      if (r.startsWith("/p/")) expect(p.line, r).toBeUndefined();
      else expect(p.line?.length ?? 999, r).toBeLessThan(100);
    }
  });

  it("stand on the piece's own page with what they show, who took them and the licence", async () => {
    for (const r of photoRoutes()) {
      const res = await app.fetch(new Request(`http://test${r}`), env);
      expect(res.status, r).toBe(200);
      const html = await res.text();
      const p = photoFor(r);
      const at = html.indexOf('<header class="rp-head rp-pho">');
      expect(at, r).toBeGreaterThan(0);
      const fig = html.slice(at, html.indexOf("</header>", at));
      expect(fig).toContain(`/photo/${p?.name}.webp`);
      expect(fig).toContain(p?.licence);
    }
  });

  it("serves only its own pictures from storage", () => {
    for (const bad of ["x-header-a.webp", "commons.png", "../commons.webp", "hero-fog.webp"])
      expect(photoFile(bad)).toBeNull();
  });
});
