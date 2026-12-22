import { describe, expect, it } from "vitest";
import { NEWS_BAR, editorSystem } from "../src/clips/editor";
import { namesSomeone } from "../src/clips/ytsrc";

describe("the news of the day", () => {
  it("reads a video naming someone in office, never a mayor or a chief", () => {
    for (const t of [
      "‘We had tough and important conversations’: Hoekstra reflects on 2026 and Canada-U.S. relations",
      "Smith defends using real data in program that was hacked",
      "Premier's Year in Review: Urgent care centre approach working, Moe says",
      "Liberals' cyberattack messaging 'caused more panic,' Poilievre says",
    ])
      expect(namesSomeone(t), t).toBe(true);
    for (const t of [
      "Sault Area Hospital forecasts nearly $24M deficit",
      "Mayor cuts ribbon on new rink",
      "15 years as a shopping mall Santa",
      "Shooting legend Jordan Smithers retires",
    ])
      expect(namesSomeone(t), t).toBe(false);
  });
  it("tells the editor outside the House only", () => {
    expect(editorSystem("a press conference", true, true)).toContain(NEWS_BAR);
    expect(editorSystem("Question Period")).not.toContain(NEWS_BAR);
  });
});
