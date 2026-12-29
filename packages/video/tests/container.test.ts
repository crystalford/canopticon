// The renderer is let sleep when a call was left half read (2026-12-29).

import { expect, it } from "vitest";
import { LEFT_MS, wasLeft } from "../src/render/container.ts";

it("counts a call as left only when none could still be running", () => {
  const now = 10 * LEFT_MS;
  expect(wasLeft(1, now - LEFT_MS - 1, now)).toBe(true);
  expect(wasLeft(1, now - LEFT_MS + 1, now)).toBe(false);
  expect(wasLeft(0, 0, now)).toBe(false);
});
