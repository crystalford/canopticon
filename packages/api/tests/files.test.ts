// Story files (2026-12-09): one record per running story. Statements are
// quoted from the site's own pieces (checked at build) or from clips;
// contradictions stay private until the author marks them shown.

import { describe, expect, it } from "vitest";
import { setClipCards } from "../src/clips/shelf";
import app from "../src/index";
import {
  type StoryFile,
  allFiles,
  fileOfStory,
  filesOfPiece,
  storyFile,
} from "../src/site/content/store";
import { fileMarkdown, renderFile, visibleContradictions } from "../src/site/pages/files";

const env = { LOG_LEVEL: "error" } as never;
const get = (path: string) => app.fetch(new Request(`https://canopticon.com${path}`), env);

const file = storyFile("stellantis") as StoryFile;

describe("the Stellantis file", () => {
  it("is in the store, with statements, figures, dates and contradictions", () => {
    expect(file).toBeTruthy();
    expect(file.statements.length).toBeGreaterThanOrEqual(10);
    expect(file.figures.length).toBeGreaterThan(5);
    expect(file.timeline.length).toBeGreaterThan(5);
    expect(file.contradictions.length).toBeGreaterThan(0);
    expect(allFiles().map((f) => f.slug)).toContain("stellantis");
  });

  it("gives every quoted statement the full source line from its piece, or a clip", () => {
    for (const s of file.statements) {
      if (s.clip) expect(s.clip).toMatch(/^[0-9a-f]{16}$/);
      else {
        expect(s.sources.length).toBeGreaterThan(0);
        expect(s.sources.join(" ")).toMatch(/https:\/\//);
      }
    }
  });

  it("is found from its pieces and its clips' story", () => {
    expect(filesOfPiece("what-stellantis-owes-for-brampton").map((f) => f.slug)).toContain(
      "stellantis",
    );
    expect(fileOfStory(" stellantis ")?.slug).toBe("stellantis");
    expect(fileOfStory("Something else")).toBeNull();
  });
});

describe("contradictions", () => {
  const f: StoryFile = {
    ...file,
    contradictions: [
      {
        id: "x",
        title: "Shown one",
        a: file.statements[0]?.id ?? "",
        b: file.statements[1]?.id ?? "",
        status: "shown",
        note: "Public.",
      },
      {
        id: "y",
        title: "Private one",
        a: file.statements[0]?.id ?? "",
        b: file.statements[2]?.id ?? "",
        status: "check",
        note: "Not yet.",
      },
      {
        id: "z",
        title: "Dropped one",
        a: file.statements[1]?.id ?? "",
        b: file.statements[2]?.id ?? "",
        status: "dropped",
        note: "No.",
      },
    ],
  };

  it("shows a reader only the ones marked shown", () => {
    expect(visibleContradictions(f, false).map((c) => c.id)).toEqual(["x"]);
    const html = renderFile(f, { clips: [] });
    expect(html).toContain("Shown one");
    expect(html).not.toContain("Private one");
    expect(html).not.toContain("Dropped one");
    expect(fileMarkdown(f, [])).not.toContain("Private one");
  });

  it("shows the author the ones to check, marked so", () => {
    const html = renderFile(f, { clips: [], signedIn: true });
    expect(html).toContain("Private one");
    expect(html).toContain("To check");
    expect(html).not.toContain("Dropped one");
  });

  it("leaves the section out when nothing is shown", () => {
    const html = renderFile({ ...f, contradictions: [] }, { clips: [] });
    expect(html).not.toContain("Where the statements don");
  });
});

describe("the file page", () => {
  it("lists the clips filed under its story, with where each was said", () => {
    const clip = {
      id: "a1dc64e112d04d48",
      title: "Seeback presses Joly",
      dek: null,
      where: "Question Period",
      day: "2026-12-08",
      seconds: 60,
      related: [],
      story: "Stellantis",
    };
    setClipCards([clip, { ...clip, id: "0000000000000001", title: "Other story", story: "Bail" }]);
    const html = renderFile(file, {});
    expect(html).toContain("Seeback presses Joly");
    expect(html).not.toContain("Other story");
    expect(html).toContain('href="/clips/a1dc64e112d04d48"');
    expect(html).toContain("Question Period, 8 December 2026");
    setClipCards([]);
  });

  it("is served, with its Markdown twin, the list and a line on its pieces", async () => {
    const page = await get("/files/stellantis");
    expect(page.status).toBe(200);
    const html = await page.text();
    expect(html).toContain("Who said what");
    expect(html).toContain("The figures");
    expect((await get("/files/stellantis.md")).status).toBe(200);
    const list = await (await get("/files")).text();
    expect(list).toContain('href="/files/stellantis"');
    const piece = await (await get("/articles/what-stellantis-owes-for-brampton")).text();
    expect(piece).toContain('href="/files/stellantis"');
    const map = await (await get("/sitemap.xml")).text();
    expect(map).toContain("https://canopticon.com/files/stellantis");
  });
});
