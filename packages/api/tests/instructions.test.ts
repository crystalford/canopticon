// The instruction file stays short. Until 2026-12-22 CLAUDE.md held the whole
// project, about 80,000 words, and every session read all of it. It is now the
// rules and a map; the detail is in docs/areas, one file per area.

import { existsSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const root = path.resolve(__dirname, "../../..");
const claude = readFileSync(path.join(root, "CLAUDE.md"), "utf8");

describe("the instruction file", () => {
  it("is short enough to read whole", () => {
    expect(Buffer.byteLength(claude)).toBeLessThan(40 * 1024);
  });

  it("names only files that exist", () => {
    const named = [...claude.matchAll(/`(docs\/[a-z0-9/_.-]+)`/gi)].map((m) => m[1] as string);
    expect(named.length).toBeGreaterThan(10);
    for (const file of named) expect(existsSync(path.join(root, file)), file).toBe(true);
  });

  it("names every area file", () => {
    for (const file of readdirSync(path.join(root, "docs/areas"))) {
      expect(claude, file).toContain(`docs/areas/${file}`);
    }
  });

  it("gives every area file a log for new entries", () => {
    for (const file of readdirSync(path.join(root, "docs/areas"))) {
      if (file === "record.md") continue;
      expect(readFileSync(path.join(root, "docs/areas", file), "utf8"), file).toContain(
        "\n## Log\n",
      );
    }
  });
});
