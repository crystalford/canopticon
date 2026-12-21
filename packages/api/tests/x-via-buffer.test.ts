import { describe, expect, it } from "vitest";
import { X_VIA_BUFFER, isXService } from "../src/clips/queue";

describe("X through Buffer (2026-12-21)", () => {
  it("knows Buffer's X channel by its service name", () => {
    expect(isXService("twitter")).toBe(true);
    expect(isXService("X")).toBe(true);
    expect(isXService("tiktok")).toBe(false);
    expect(isXService("threads")).toBe(false);
  });
  it("has a handle line that is not an @name", () => {
    expect(X_VIA_BUFFER.startsWith("@")).toBe(false);
  });
});
