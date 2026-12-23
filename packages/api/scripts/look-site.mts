// LOOK AT THE BLACK BOX SITE — serve the real app against the seeded fixture
// and screenshot the given paths at the given widths.
//
//   CHROMIUM_PATH=/opt/pw-browsers/chromium-1194/chrome-linux/chrome \
//     pnpm tsx scripts/look-site.mts <outDir> <width> <path> [path…]
//
// Each path may carry "@y:height" to clip, e.g. "/library@0:1400".
// LOOK_DARK=1 looks at it in dark mode.
// Same posture as scripts/look.mts: playwright is not a dependency.

import http from "node:http";
import path from "node:path";
import { chromium } from "playwright";
import app from "../src/index.ts";

const [outDir = ".look", width = "1280", ...paths] = process.argv.slice(2);
const { env } = await import("./fixture.mts");
const server = http.createServer(async (req, res) => {
  try {
    const headers = new Headers();
    for (const [k, v] of Object.entries(req.headers)) if (typeof v === "string") headers.set(k, v);
    let r = await app.fetch(new Request(`http://local${req.url ?? "/"}`, { headers }), env);
    // A record's card is drawn by resvg compiled to WebAssembly, which the
    // Worker's bundler loads and this script's runner cannot. Draw it here
    // with the same library and fonts, so the picture in the page is the
    // picture the site serves.
    if (r.status === 404 && (req.url ?? "").startsWith("/admin/records/card.png")) {
      const png = await recordCardPng(new URL(`http://local${req.url}`).searchParams);
      if (png) r = new Response(png, { headers: { "content-type": "image/png" } });
    }
    res.writeHead(r.status, Object.fromEntries(r.headers));
    res.end(Buffer.from(await r.arrayBuffer()));
  } catch (e) {
    res.writeHead(500).end(String(e));
  }
});
async function recordCardPng(q: URLSearchParams): Promise<Uint8Array | null> {
  const { readFileSync } = await import("node:fs");
  const { createRequire } = await import("node:module");
  const { Resvg, initWasm } = await import("@resvg/resvg-wasm");
  const { cardFor } = await import("../src/records/cards.ts");
  const { recordCardSvg } = await import("../src/records/card.ts");
  const card = await cardFor(env.DB, q.get("org") ?? "", q.get("ref") ?? "");
  if (!card) return null;
  await initWasm(
    readFileSync(createRequire(import.meta.url).resolve("@resvg/resvg-wasm/index_bg.wasm")),
  ).catch(() => undefined); // already started
  const fonts = ["Regular", "Medium", "SemiBold"].map(
    (w) =>
      new Uint8Array(readFileSync(new URL(`../src/site/og/fonts/Geist-${w}.ttf`, import.meta.url))),
  );
  return new Resvg(recordCardSvg(card.record, card.context), {
    font: { fontBuffers: fonts, loadSystemFonts: false, defaultFontFamily: "Geist" },
  })
    .render()
    .asPng();
}
await new Promise<void>((r) => server.listen(0, "127.0.0.1", () => r()));
const port = (server.address() as { port: number }).port;
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
// LOOK_DARK=1 looks at the site as a device set to dark does.
const page = await browser.newPage({
  // LOOK_HEIGHT: a taller window, for Admin pages, which scroll inside their frame.
  viewport: { width: Number(width), height: Number(process.env.LOOK_HEIGHT ?? 900) },
  ...(process.env.LOOK_DARK ? { colorScheme: "dark" as const } : {}),
});
// LOOK_AS_OPERATOR=1 signs the browser in, so /admin renders rather than its
// sign-in page.
if (process.env.LOOK_AS_OPERATOR) {
  const { signSession, buildSessionCookie } = await import("../src/auth/session.ts");
  const { SESSION_SECRET } = await import("./fixture.mts");
  const cookie = buildSessionCookie(
    await signSession({ uid: "u1", exp: Math.floor(Date.now() / 1000) + 3600 }, SESSION_SECRET),
  ).split(";")[0] as string;
  const [name, value] = cookie.split("=") as [string, string];
  await page.context().addCookies([{ name, value, domain: "127.0.0.1", path: "/" }]);
}
if (process.env.OFFLINE_HELPER) {
  const { offline } = await import(process.env.OFFLINE_HELPER);
  await offline(page);
}
page.on("pageerror", (e) => console.log("pageerror", String(e).slice(0, 200)));
for (const spec of paths) {
  const [p = "/", clip] = spec.split("@");
  await page.goto(`http://127.0.0.1:${port}${p}`);
  await page.waitForTimeout(700);
  const name = `${p.replace(/[^a-z0-9]+/gi, "_").slice(0, 60) || "root"}-${width}${clip ? `-${clip.replace(":", "_")}` : ""}.png`;
  const file = path.join(outDir, name);
  if (clip) {
    const [y = "0", h = "1400"] = clip.split(":");
    await page.screenshot({
      path: file,
      fullPage: true,
      clip: { x: 0, y: Number(y), width: Number(width), height: Number(h) },
    });
  } else await page.screenshot({ path: file, fullPage: true });
  console.log(file);
}
await browser.close();
server.close();
