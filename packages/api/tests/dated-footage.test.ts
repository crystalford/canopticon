import { expect, it } from "vitest";
import { type MontagePlan, type Shot, cleanShot, requestsOf } from "../src/clips/montage-make";

// Footage older than the story says so (2026-12-30, the author: "every picture
// has to earn its place").
it("keeps what stands beside a picture, on the turn and on what covers it", () => {
  const s = cleanShot({
    src: "yt:aaaaaaaaaaa",
    from: 10,
    to: 16,
    day: "2022-05-02",
    tag: "Stellantis, 2018",
    who: [{ name: "Mark Stewart" }],
    caps: [{ t: 0, text: "For the next 100 years." }],
    over: [{ t: 1, s: 3, src: "yt:bbbbbbbbbbb", from: 70, tag: "Brampton, 2018" }],
  }) as Shot;
  expect([s.tag, s.over?.[0]?.tag]).toEqual(["Stellantis, 2018", "Brampton, 2018"]);
  const plan = { shots: [s], film: true, ask: "", line: false } as unknown as MontagePlan;
  const [r] = requestsOf(plan, "wide");
  expect(r?.tag).toBe("Stellantis, 2018");
  expect(r?.over?.[0]).toMatchObject({ tag: "Brampton, 2018" });
  const bare = cleanShot({ src: "yt:aaaaaaaaaaa", from: 1, to: 3 }) as Shot;
  expect("tag" in bare).toBe(false);
});
