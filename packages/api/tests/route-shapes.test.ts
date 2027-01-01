import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { expect, it } from "vitest";

// Hono takes a pattern only when it runs to the end of its part of the address:
// "/turn/:shot{s[a-z0-9]+}.jpg" throws on every request, so the Studio's
// pictures never loaded from 28 to 31 December 2026.
const files = (d: string): string[] =>
  readdirSync(d, { withFileTypes: true }).flatMap((f) =>
    f.isDirectory() ? files(join(d, f.name)) : f.name.endsWith(".ts") ? [join(d, f.name)] : [],
  );

/** What is left of each part of an address after its pattern. */
function trailing(path: string): string[] {
  const bad: string[] = [];
  let deep = 0;
  for (let i = 0; i < path.length; i++) {
    if (path[i] === "{") deep++;
    if (
      path[i] === "}" &&
      --deep === 0 &&
      i + 1 < path.length &&
      !/^(\/|\?$)/.test(path.slice(i + 1))
    )
      bad.push(path.slice(i + 1));
  }
  return bad;
}

it("no address has anything after a pattern in the same part", () => {
  expect(trailing("/turn/:shot{s[a-z0-9]{2}}.jpg")).toEqual([".jpg"]);
  expect(trailing("/turn/:file{s[a-z0-9]+\\.jpg}")).toEqual([]);
  const wrong = files("src").flatMap((f) =>
    [...readFileSync(f, "utf8").matchAll(/\.(?:get|post|put|delete)\(\s*"(\/[^"]*\{[^"]*)"/g)]
      .filter((m) => trailing(m[1] as string).length)
      .map((m) => `${f}: ${m[1]}`),
  );
  expect(wrong).toEqual([]);
});
