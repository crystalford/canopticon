import { describe, expect, it } from "vitest";
import { mimeOf, pictureCents } from "../src/productions/productions";

describe("pictures", () => {
  it("cost about two cents", () => expect(pictureCents()).toBeCloseTo(1.7, 1));
  it("are known by their bytes", () => {
    expect(mimeOf(new Uint8Array([0x89, 0x50]))).toBe("image/png");
    expect(mimeOf(new Uint8Array([0xff, 0xd8]))).toBe("image/jpeg");
  });
});
