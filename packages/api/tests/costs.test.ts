// What the renderer costs while it waits (2026-12-29).

import { expect, it } from "vitest";
import { idleSeconds } from "../src/clips/costs";

it("counts the wait after each call, once, up to when it sleeps", () => {
  // Two calls a minute apart, and one an hour later.
  const calls = [
    { end: 100, s: 40 },
    { end: 200, s: 40 },
    { end: 4000, s: 100 },
  ];
  expect(idleSeconds(calls, 300)).toBe(60 + 300 + 300);
  expect(idleSeconds(calls, 60)).toBe(60 + 60 + 60);
  // Overlapping calls leave no wait between them.
  expect(
    idleSeconds(
      [
        { end: 100, s: 50 },
        { end: 120, s: 60 },
      ],
      60,
    ),
  ).toBe(60);
  expect(idleSeconds([], 60)).toBe(0);
});
