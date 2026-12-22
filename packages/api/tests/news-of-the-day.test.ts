import { describe, expect, it } from "vitest";
import { NEWS_BAR, editorSystem } from "../src/clips/editor";
import { callClaude } from "../src/clips/judge";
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

describe("an answer in words", () => {
  it("is asked once more for the tool", async () => {
    const sent: Array<{ messages: unknown[] }> = [];
    const f = (async (_u: string, init: { body: string }) => {
      sent.push(JSON.parse(init.body));
      const content =
        sent.length === 1
          ? [{ type: "text", text: "Nothing here." }]
          : [{ type: "tool_use", input: { items: [] } }];
      return new Response(JSON.stringify({ content, stop_reason: "end_turn", usage: {} }));
    }) as unknown as typeof fetch;
    const r = await callClaude(
      { ANTHROPIC_API_KEY: "k" } as never,
      { system: "s", tool: { name: "plan_cuts" }, user: "u", maxTokens: 10 },
      f,
    );
    expect(r).toMatchObject({ input: { items: [] } });
    expect(sent[1]?.messages).toHaveLength(3);
  });
});
