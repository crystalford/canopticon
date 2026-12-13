import { describe, expect, it } from "vitest";
import { renderServerError } from "../src/site/pages/notice";

describe("the error page (2026-12-12)", () => {
  it("is the current site's page, with a reload, the reference, and Admin for Admin's pages", () => {
    const html = renderServerError("/admin/clips", "e016c165-b42c-4958-afce-2bd5734b62f8");
    expect(html).toContain("Something went wrong");
    expect(html).toContain('href="/admin/clips" class="btn primary">Reload the page');
    expect(html).toContain("Back to Admin");
    expect(html).toContain("e016c165-b42c-4958-afce-2bd5734b62f8");
    expect(html).toContain("/site.css");
    expect(html).not.toContain("That didn't load");
    expect(renderServerError("/essays", "x")).not.toContain("Back to Admin");
  });
});
