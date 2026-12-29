import { describe, expect, it } from "vitest";
import { X_VIA_BUFFER, bufferSays, isXService, routeOfX } from "../src/clips/queue";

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

  it("never falls back to X's paid API because Buffer has not answered yet", () => {
    expect(routeOfX({ services: [], known: false }, true)).toBe("buffer");
    expect(routeOfX({ services: ["tiktok", "twitter"], known: true }, true)).toBe("buffer");
    expect(routeOfX({ services: ["tiktok"], known: true }, true)).toBe("api");
    expect(routeOfX({ services: [], known: true }, false)).toBeNull();
  });
  it("says when Buffer takes posts again", () => {
    const line = bufferSays("429", Date.parse("2027-01-08T02:20:00Z"));
    expect(line).toMatch(/January 7/);
    expect(line).toMatch(/not posted/);
    expect(bufferSays("no such post", undefined)).toBe("Buffer: no such post");
  });
});
