// The small things a walk through every Admin page on a phone found
// (2026-12-25, docs/areas/admin.md).
import { describe, expect, it } from "vitest";
import { renderProductions } from "../src/site/pages/productions";
import { routesTable } from "../src/site/pages/settings-social";

describe("the walk through Admin", () => {
  it("does not leave an empty Videos page with nowhere to go", () => {
    expect(renderProductions([], {})).toContain('href="/admin/clips/essays" class="btn"');
  });
  it("labels each cell of the networks table, so a phone can stack it", () => {
    const t = routesTable();
    expect(t.match(/data-l="Connected here"/g)?.length).toBe(t.match(/<th scope="row">/g)?.length);
  });
});
