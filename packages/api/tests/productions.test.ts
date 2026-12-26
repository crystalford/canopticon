import { describe, expect, it } from "vitest";
import {
  type Shot,
  mimeOf,
  motionCents,
  pictureCents,
  promptFor,
  readyFor,
  secondsOf,
} from "../src/productions/productions";
import { PRODUCTIONS_JS, renderProduction } from "../src/site/pages/productions";

const shot = (o: Partial<Shot> = {}): Shot => ({
  id: "a".repeat(16),
  production_id: "b".repeat(16),
  n: 1,
  line: "Stir whey into a hot coffee and it turns to lumps.",
  shows: "Whey going into coffee",
  how: "generate",
  picture_prompt: "A glass mug of black coffee",
  motion: "The powder sinks. The camera pushes in slowly.",
  ends_on: "Pale lumps at the surface",
  liquid: 1,
  picture_id: "c".repeat(16),
  voice_key: "k",
  voice_mime: "audio/mp4",
  voice_s: 4.2,
  ...o,
});

describe("a shot is settled before its motion is paid for", () => {
  it("passes one that has everything", () => expect(readyFor(shot())).toEqual([]));
  it("asks for a picture, a recording and an end frame where liquid moves", () => {
    const t = readyFor(shot({ picture_id: null, voice_s: null, ends_on: "" })).join(" ");
    expect(t).toMatch(/Keep a picture/);
    expect(t).toMatch(/Record the line/);
    expect(t).toMatch(/last frame/);
  });
  it("allows one camera move, ten seconds, and no lettering", () => {
    expect(readyFor(shot({ motion: "Push in, then orbit the mug" }))[0]).toMatch(/one camera move/);
    expect(readyFor(shot({ voice_s: 12 }))[0]).toMatch(/Split it/);
    expect(readyFor(shot({ picture_prompt: "A clock face" }))[0]).toMatch(/Render this one/);
  });
  it("asks nothing about motion of a filmed or rendered shot", () =>
    expect(readyFor(shot({ how: "film", motion: "", ends_on: "" }))).toEqual([]));
});

describe("time and money", () => {
  it("uses the recording's length, else the reading pace", () => {
    expect(secondsOf(shot())).toBe(4.2);
    expect(secondsOf(shot({ voice_s: null }))).toBeCloseTo(4.7, 1);
  });
  it("counts two takes of whole seconds, and nothing for what is not generated", () => {
    expect(motionCents(shot())).toBe(5 * 23.5 * 2);
    expect(motionCents(shot({ how: "render" }))).toBe(0);
  });
  it("prices a picture at about two cents", () => expect(pictureCents()).toBeCloseTo(1.7, 1));
});

describe("pictures", () => {
  it("adds the video's look to every picture", () =>
    expect(promptFor({ look: "Dark, cool light" }, shot())).toBe(
      "A glass mug of black coffee\n\nDark, cool light",
    ));
  it("reads the kind from the bytes", () => {
    expect(mimeOf(new Uint8Array([0x89, 0x50]))).toBe("image/png");
    expect(mimeOf(new Uint8Array([0xff, 0xd8]))).toBe("image/jpeg");
  });
});

describe("the page", () => {
  const html = renderProduction({
    p: {
      id: "x",
      slug: "whey",
      title: "Whey",
      point: "Why",
      look: "",
      article: "",
      notes: "One",
      updated_at: "2026-12-25 10:00:00",
    },
    shots: [shot(), shot({ id: "d".repeat(16), n: 2, picture_id: null })],
    pictures: [],
    busy: new Set(),
    flash: {},
  });
  it("shows what is settled, what is missing and the cost of motion", () => {
    expect(html).toContain("1 of 2 shots settled");
    expect(html).toContain("Keep a picture");
    expect(html).toContain("$4.70");
  });
  it("runs a script that parses", () => expect(() => new Function(PRODUCTIONS_JS)).not.toThrow());
});
