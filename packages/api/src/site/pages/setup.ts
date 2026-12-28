// /admin/setup (2026-12-27): Settings, one list of everything that is set up
// once and then left alone. It had been a row of tabs on three pages, with
// Posting and Clip sources under Clips and What ran behind a link on Home.

import { on } from "../../addons/state";
import { shell } from "../layout";
import { adminFrame, adminHead } from "./admin-frame";
import { rowGroup, rowOf } from "./rows";

const draw = (d: string) =>
  `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;

export function renderSetup(a: { autopilot: boolean }): string {
  const clips = on("clips");
  const using = [
    rowOf({
      href: "/admin/settings",
      title: "Accounts",
      about: "The networks you post to, your computer, Claude and Google",
      mark: draw(
        '<circle cx="9" cy="8.5" r="3.5"/><path d="M3 19.5c.6-3.4 3-5 6-5s5.4 1.6 6 5M16 5.5a3.5 3.5 0 0 1 0 6M18 14.8c1.7.8 2.7 2.4 3 4.7"/>',
      ),
    }),
    clips
      ? rowOf({
          href: "/admin/clips/sources",
          title: "Clip sources",
          about: "What is watched for new clips, each with a switch",
          mark: draw(
            '<path d="M4.5 11a7.5 7.5 0 0 1 8.5 8.5M4.5 5A13.5 13.5 0 0 1 19 19.5"/><circle cx="5.8" cy="18.2" r="1.3"/>',
          ),
        })
      : "",
    clips
      ? rowOf({
          href: "/admin/clips/posting",
          title: "Posting",
          about: on("social")
            ? a.autopilot
              ? "Autopilot is on"
              : "You post by hand. Autopilot is off"
            : "What the clipper is doing",
          mark: draw('<path d="M21 3.5L10.5 14M21 3.5l-6.5 17-4-6.5-6.5-4z"/>'),
        })
      : "",
  ].filter(Boolean);
  const site = [
    rowOf({
      href: "/admin/add-ons",
      title: "Add-ons",
      about: "Every tool in here, on or off",
      mark: draw(
        '<rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><path d="M16.5 4v7M13 7.5h7"/>',
      ),
    }),
    rowOf({
      href: "/admin/brand",
      title: "Brand",
      about: "Logos, colours, type and pictures to download",
      mark: draw(
        '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="3.5"/><path d="M12 3.5v5M20.5 12h-5"/>',
      ),
    }),
    rowOf({
      href: "/admin/today",
      title: "What ran",
      about: "What the site did by itself, day by day, and what it spent",
      mark: draw('<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>'),
    }),
    rowOf({
      href: "/",
      title: "View the site",
      about: "canopticon.com, as readers see it",
      mark: draw(
        '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c5 5 5 12 0 17M12 3.5c-5 5-5 12 0 17"/>',
      ),
    }),
  ];
  return shell({
    title: "Settings",
    description: "Everything that is set up once.",
    path: "/admin/setup",
    noindex: true,
    signedIn: true,
    app: true,
    mainClass: "adm-page",
    body: adminFrame(
      "settings",
      `${adminHead("Settings")}${rowGroup("Getting videos in and out", using)}${rowGroup("Canopticon", site)}`,
    ),
  });
}
