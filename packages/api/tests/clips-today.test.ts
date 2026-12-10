import { describe, expect, it } from "vitest";
import { ottawaMidnightSql } from "../src/clips/data";
import { todayCard } from "../src/site/pages/clips-admin";

describe("the Clips page's Today card", () => {
  it("finds Ottawa's midnight in winter and summer", () => {
    expect(ottawaMidnightSql("2026-12-10")).toBe("2026-12-10 05:00:00");
    expect(ottawaMidnightSql("2026-07-01")).toBe("2026-07-01 04:00:00");
  });

  it("counts cuts by when they were made, naming the day each was recorded", () => {
    const html = todayCard(
      {
        read: [
          { title: "BANC meeting no. 60", source: "senvu", status: "read", note: null },
          { title: "The situation in Afghanistan", source: "un", status: "read", note: null },
          {
            title: "UN / SUDAN UPDATE",
            source: "unifeed",
            status: "skipped",
            note: "Restrictions",
          },
        ],
        waiting: 4,
        cut: [
          { day: "2026-12-09", kind: "clip" },
          { day: "2026-12-09", kind: "exchange" },
          { day: "2026-12-10", kind: "clip" },
        ],
        planned: 2,
        house: false,
      },
      "2026-12-10",
    );
    expect(html).toContain("<b>3</b><span>cuts made</span>");
    expect(html).toContain("1 recorded today");
    expect(html).toContain("2 recorded on");
    expect(html).toContain("<b>2</b><span>waiting to be cut</span>");
    expect(html).toContain("Senate Banking");
    expect(html).toContain("UN Security Council");
    expect(html).toContain("<b>Set aside:</b> the United Nations");
    expect(html).toContain("<b>4</b><span>seen, not read yet</span>");
    expect(html).toContain("No Question Period today.");
  });

  it("says plainly when nothing was cut", () => {
    const html = todayCard(
      { read: [], waiting: 0, cut: [], planned: 0, house: true },
      "2026-12-10",
    );
    expect(html).toContain("<b>0</b><span>cuts made</span>");
    expect(html).not.toContain("What was read and cut");
    expect(html).not.toContain("No Question Period");
  });
});
