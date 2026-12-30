import { describe, expect, it } from "vitest";
import type { Word } from "../src/clips/align";
import { compared, feedbackOf, fillersIn, tokens } from "../src/practice/feedback";
import { firstSentenceOf, materialFor, shorten } from "../src/practice/practice";
import { ADMIN_PLACES } from "../src/site/pages/admin-frame";
import { PRACTICE_JS, renderPractice, renderPracticePiece } from "../src/site/pages/practice";

/** Words spoken one every 0.4 s, with a gap before any word starting "|". */
function spoken(text: string, gapAt: Record<number, number> = {}): Word[] {
  let t = 0;
  return text.split(" ").map((word, i) => {
    t += gapAt[i] ?? 0;
    const w = { word, start: t, end: t + 0.3 };
    t += 0.4;
    return w;
  });
}

const SLUG = "bank-of-canada-mandate-and-the-december-decision";

describe("feedback on a take", () => {
  it("measures pace and finds the long pauses", () => {
    const f = feedbackOf(spoken("one two three four five six seven eight nine ten", { 5: 2 }));
    expect(f.words).toBe(10);
    expect(f.pauses).toEqual([{ at: 1.9, s: 2.1 }]);
    expect(f.seconds).toBe(5.9);
    expect(f.wpm).toBe(102);
  });

  it("counts fillers, and not the words that only look like them", () => {
    expect(
      fillersIn(tokens("um so I mean the rate uh went up and like you know it was a kind of tax")),
    ).toEqual({
      um: 1,
      "i mean": 1,
      uh: 1,
      like: 1,
      "you know": 1,
    });
    expect(fillersIn(tokens("prices like these sort of rose"))).toEqual({ "sort of": 1 });
  });

  it("says how much of the text was read, and what was left out or added", () => {
    const text =
      "The Bank of Canada raised its rate to 2.75 per cent on Wednesday, its first rise since 2023.";
    const f = feedbackOf(
      spoken(
        "The Bank of Canada raised its rate um on Wednesday, its first rise in a very long time since 2023.",
      ),
      { text },
    );
    expect(f.coverage).toBe(0.78);
    expect(f.skipped).toEqual(["to 2.75 per cent"]);
    expect(f.added).toEqual(["in a very long time"]);
  });

  it("says which points were reached", () => {
    const f = feedbackOf(
      spoken("Inflation was three per cent on the total measure but wages fell behind"),
      {
        points: [
          "Total inflation was 3.1 per cent while core measures sat near two.",
          "Wages have run behind prices since July.",
          "The new mandate dropped the promise to seek maximum employment.",
        ],
      },
    );
    expect(f.points?.map((p) => p.said)).toEqual([true, true, false]);
  });

  it("says what changed since the take before", () => {
    const a = feedbackOf(spoken("um uh this is the first take um", { 3: 3 }));
    const b = feedbackOf(spoken("this is the second take"));
    expect(compared(b, a)).toEqual([
      `fillers down ${a.fillers.perMin} a minute`,
      "longest pause shorter by 3.1 s",
    ]);
    expect(compared(b, null)).toEqual([]);
  });
});

describe("the ladder's material", () => {
  it("reads the piece's top at step 1, its first sentences at step 2 and its skeleton at step 3", () => {
    const one = materialFor(SLUG, 1);
    const two = materialFor(SLUG, 2);
    const three = materialFor(SLUG, 3);
    expect(one?.text?.length).toBeGreaterThan(200);
    expect(two?.prompt.length).toBe(two?.points?.length);
    expect(two?.prompt[0]?.length).toBeLessThan(two?.points?.[0]?.length ?? 0);
    expect(three?.points?.length).toBeGreaterThanOrEqual(3);
    expect(materialFor(SLUG, 4)).toEqual({ prompt: [] });
    expect(materialFor("no-such-piece", 1)).toBeNull();
  });

  it("cuts a paragraph to its first sentence, and a step to a few words", () => {
    expect(firstSentenceOf("The rate rose to 2.75%. It was the first rise.")).toBe(
      "The rate rose to 2.75%.",
    );
    expect(firstSentenceOf("Prices rose 3.1 per cent. Wages did not.")).toBe(
      "Prices rose 3.1 per cent.",
    );
    expect(shorten("Wages have run behind prices every month since July of this year")).toBe(
      "Wages have run behind prices every…",
    );
    expect(shorten("The mandate changed.")).toBe("The mandate changed");
  });
});

describe("the Practice pages", () => {
  it("is one of Admin's places", async () => {
    expect(ADMIN_PLACES.map((p) => p.name)).toContain("Projects");
    const { clipsTabs } = await import("../src/site/pages/clips-tabs");
    expect(clipsTabs("practice")).toContain('href="/admin/practice" class="ctab on"');
  });

  it("lists the steps, the takes and the pieces", () => {
    const html = renderPractice({
      pieces: [{ slug: SLUG, title: "The Bank raises its rate", date: "2026-12-10", takes: 1 }],
      takes: [
        {
          id: "aaaaaaaaaaaaaaaa",
          token: "t".repeat(48),
          status: "done",
          rec_mime: "video/webm",
          error: null,
          created_at: "2026-12-10 20:00:00",
          title: "The Bank raises its rate",
          plan: {
            piece: SLUG,
            step: 1,
            feedback: feedbackOf(spoken("the bank raised its rate"), {
              text: "the bank raised its rate",
            }),
          },
        },
      ],
      flash: {},
    });
    expect(html).toContain("Read it word for word");
    expect(html).toContain("Talk about a clip");
    expect(html).toContain("<td>100%</td>");
    expect(html).toContain(`href="/admin/practice/${SLUG}?step=1"`);
  });

  it("shows one step: what to say, the recorder and its takes, the newest compared with the one before", () => {
    const takes = [
      {
        id: "bbbbbbbbbbbbbbbb",
        token: "b".repeat(48),
        status: "done",
        rec_mime: "video/mp4",
        error: null,
        created_at: "2026-12-10 21:00:00",
        plan: { piece: SLUG, step: 2, feedback: feedbackOf(spoken("this is the second take")) },
      },
      {
        id: "cccccccccccccccc",
        token: "c".repeat(48),
        status: "rendering",
        rec_mime: "video/mp4",
        error: null,
        created_at: "2026-12-10 20:30:00",
        plan: { piece: SLUG, step: 2 },
      },
      {
        id: "dddddddddddddddd",
        token: "d".repeat(48),
        status: "done",
        rec_mime: "video/mp4",
        error: null,
        created_at: "2026-12-10 20:00:00",
        plan: {
          piece: SLUG,
          step: 2,
          feedback: feedbackOf(spoken("um this is um the first take")),
        },
      },
    ];
    const html = renderPracticePiece({
      slug: SLUG,
      title: "The Bank raises its rate",
      step: 2,
      material: materialFor(SLUG, 2),
      have: new Set([1, 2, 3, 4]),
      takes,
      clips: [],
      flash: {},
    });
    expect(html).toContain('data-practice="');
    expect(html).toContain('<script defer src="/practice.js"></script>');
    expect(html).toContain("Since the last take: fillers down");
    expect(html).toContain('data-job-for="cccccccccccccccc"');
    expect(html).toContain(`src="/clips/rec/${"b".repeat(48)}.mp4"`);
    expect(html).toContain('class="pr-step on"');
    const four = renderPracticePiece({
      slug: SLUG,
      title: "x",
      step: 4,
      material: materialFor(SLUG, 4),
      have: new Set([1, 2, 3, 4]),
      takes: [],
      clips: [],
      flash: {},
    });
    expect(four).toContain("No clips are filed with this piece yet");
    expect(four).not.toContain("data-practice");
  });

  it("the recorder starts a take, uploads through the commentary's addresses and finishes it", () => {
    expect(PRACTICE_JS).toContain('post("practice/new"');
    expect(PRACTICE_JS).toContain('"/op/admin/clips/commentary/"+cid+"/part/"');
    expect(PRACTICE_JS).toContain('post("practice/"+cid+"/finish"');
  });
});
