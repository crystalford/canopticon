import { describe, expect, it } from "vitest";
import { topOf } from "../src/clips/package";

describe("the top of a piece", () => {
  it("is read without its marks", () => {
    expect(
      topOf(
        'Ottawa paid <q doc="x">first</q> [3]. See [the file](/files/x).\n\n**Two** points.\n\n## One\nMore.',
      ),
    ).toBe("Ottawa paid first. See the file.\n\nTwo points.");
  });
});
