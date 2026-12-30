// The projects readers can open (2026-12-30, the author, asked who can open
// them: "Anyone can open the factory reset page", "any of my projects because
// it's just research"). A project is a story started in Admin that is on the
// site and holds published research; its page is /projects/<slug>. The stories
// of content/stories.json keep /stories/<slug>.

import { type ProjectReport, type Story, projectReports, startedStories } from "./content/store";
import { type StoryView, storyView } from "./stories";

export interface ProjectView extends StoryView {
  reports: ProjectReport[];
}

const viewOf = (s: Story): ProjectView => {
  const v = storyView(s);
  const reports = projectReports(s.slug);
  return { ...v, reports, updated: [v.updated, reports[0]?.date ?? ""].sort().pop() ?? "" };
};

/** Every project on the site, the one with the newest work first. */
export const allProjects = (): ProjectView[] =>
  startedStories()
    .filter((s) => projectReports(s.slug).length)
    .map(viewOf)
    .sort((a, b) => b.updated.localeCompare(a.updated) || b.reports.length - a.reports.length);

export const projectOf = (slug: string): ProjectView | null =>
  allProjects().find((p) => p.story.slug === slug) ?? null;
