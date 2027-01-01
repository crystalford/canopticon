// The Studio (2026-12-27, the author: "everything creative, like creation,
// being a creator, making video essays and all that stuff, React, commentary,
// all the stuff, all can be done from the same place"). One page: the ways to
// begin something, then everything begun, with where each stands. It took in
// Making (2026-12-25) and the front page of Make a video (2026-12-26), which
// had been two lists of the same work in two places. A video of any kind with
// him in it opens in the one editor (video-make.ts).

import { on } from "../../addons/state";
import { LENGTHS, TONES, type Tone, WRITE_CENTS } from "../../clips/writer";
import { type Making, type MakingKind, isResting } from "../../story/making";
import { esc, shell } from "../layout";
import { adminFrame, adminHead } from "./admin-frame";
import { clipsTabs } from "./clips-tabs";
import { OPEN_AT_HASH, rowFold, rowGroup, rowOf } from "./rows";
import { todayCard } from "./say";
import { studioFlash } from "./studio";

const icon = (d: string) =>
  `<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const PEN = icon('<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13 7l4 4"/>');
const FILM = icon(
  '<rect x="3.5" y="5.5" width="17" height="13" rx="2.5"/><path d="M10 9.5v5l4.5-2.5z"/>',
);
const MIC = icon(
  '<rect x="9" y="3.5" width="6" height="11" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v2.5"/>',
);
const REPLY = icon(
  '<path d="M4 5.5h16v9.500H11l-4.500 4v-4H4z"/><path d="M8.500 9.500h7M8.500 12h4"/>',
);
const MANY = icon(
  '<circle cx="8" cy="9" r="3"/><circle cx="16.5" cy="10" r="2.4"/><path d="M2.8 19c.5-3 2.6-4.5 5.2-4.5s4.700 1.500 5.200 4.500M15.500 15c2.600-.3 4.900.9 5.600 3.600"/>',
);
const CUT = icon(
  '<circle cx="6.5" cy="7" r="2.7"/><circle cx="6.5" cy="17" r="2.7"/><path d="M8.8 8.6L20 17M8.8 15.4L20 7"/>',
);
const LENS = icon('<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>');
const MARK: Record<MakingKind, string> = {
  Piece: PEN,
  Research: LENS,
  Video: FILM,
  Essay: FILM,
  Commentary: MIC,
  "News package": MIC,
};
const WORD: Record<MakingKind, string> = {
  Piece: "Piece",
  Research: "Research",
  Video: "Video",
  Essay: "Video essay",
  Commentary: "Commentary",
  "News package": "News package",
};

const day = (at: string) => {
  const d = new Date(/T/.test(at) ? at : `${at.replace(" ", "T")}Z`);
  return Number.isNaN(d.getTime())
    ? ""
    : d.toLocaleDateString("en-GB", {
        day: "numeric",
        month: "long",
        timeZone: "America/Toronto",
      });
};

const LENGTH_NAMES: Record<number, string> = {
  0: "Claude decides",
  2: "2 minutes",
  5: "5 minutes",
  10: "10 minutes",
};
const TONE_NAMES: Record<Tone, string> = {
  straight: "Straight",
  explain: "Explain it",
  edge: "Sharp",
  roast: "Funny",
};
const some = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;
const choice = (name: string, value: string, label: string, picked: boolean) =>
  `<label class="vn-o"><input type="radio" name="${name}" value="${value}"${picked ? " checked" : ""}><span>${label}</span></label>`;

/** From his own clips: a story, or words to look for, written by Claude or
 *  begun empty. */
function fromClips(
  stories: Array<{ story: string; n: number; clip?: string | null }>,
  open: boolean,
): string {
  const list = stories
    .map(
      (s) =>
        `<label class="vn-s"><input type="radio" name="story" value="${esc(s.story)}">${s.clip ? `<img src="/clips/${s.clip}.jpg" alt="" loading="lazy">` : '<span class="vm-you"></span>'}<span><b>${esc(s.story)}</b><span>${some(s.n, "clip")}</span></span></label>`,
    )
    .join("");
  return rowFold(
    {
      id: "clips",
      title: "Make a video from your clips",
      about: "Clips of a story, with you between them",
      mark: FILM,
    },
    `<form method="post" action="/op/admin/videos/write" class="vn">
<fieldset><legend>The story</legend>${list ? `<div class="vn-ss">${list}</div>` : '<p class="adm-k">No story has two clips from the last month. Say what it is about below.</p>'}</fieldset>
<div class="vn-f"><label for="vn-take">What do you want to say about it?</label><textarea id="vn-take" name="take" class="st-text" rows="3" maxlength="1200" placeholder="Leave it empty and Claude finds the point in the clips."></textarea><p class="adm-k">With no story picked, it looks for clips that say these words.</p></div>
<div class="vn-two"><fieldset><legend>How long</legend><div class="vn-os">${LENGTHS.map((m) => choice("minutes", String(m), LENGTH_NAMES[m] ?? "", m === 0)).join("")}</div></fieldset>
<fieldset><legend>How it sounds</legend><div class="vn-os">${TONES.map((t) => choice("tone", t, TONE_NAMES[t], t === "edge")).join("")}</div></fieldset></div>
<div class="vn-go"><button type="submit" class="btn primary big">Write the video</button><span class="adm-k">About two minutes and ${WRITE_CENTS} cents of your Claude credit.</span></div></form>
<form method="post" action="/op/admin/videos/new" class="sth-or"><button type="submit" class="btn">Start an empty one</button></form>`,
    open,
  );
}

/** The private address Claude edits through (clips/stack-mcp.ts). */
function withClaude(desk: string | null | undefined): string {
  return rowFold(
    {
      id: "claude",
      title: "Work on videos in a chat with Claude",
      about: desk
        ? "Connected by a private address"
        : "On your own Claude plan, with no credit used",
      ...(desk ? { tone: "ok" as const } : {}),
    },
    desk
      ? `<p class="cl-p">Claude is able to find clips, take a video apart line by line, put one in order and write your lines. It can't post or publish anything. Anyone with this address can do the same, so keep it to yourself.</p><label class="vh" for="vm-desk">Private address</label><input id="vm-desk" class="st-input" readonly value="${esc(desk)}" onfocus="this.select()"><ol class="vm-steps"><li>Copy the address above.</li><li>In Claude, open Settings, then Connectors, and choose to add a custom connector.</li><li>Name it Canopticon Studio, paste the address, and add it.</li><li>In a chat, switch the connector on and ask, for example, “Start a video from the cyberattack story.”</li></ol><form method="post" action="/op/admin/videos/desk/off"><button type="submit" class="btn">Turn it off</button></form>`
      : `<p class="cl-p">Connect Claude and ask for a video in a chat. It works in the same editor, and it can't post or publish anything.</p><form method="post" action="/op/admin/videos/desk/on"><button type="submit" class="btn">Make a private address</button></form>`,
  );
}

export function renderStudio(a: {
  /** Read it out: what waits to be read, and what is in the news. */
  today?: Parameters<typeof todayCard>[0];
  list: Making[];
  /** Videos made and on the site lately, newest first. */
  finished?: Array<{ href: string; title: string; at: string }>;
  stories?: Array<{ story: string; n: number; clip?: string | null }>;
  desk?: string | null;
  ideas: number;
  /** The way of beginning to open. */
  begin?: string | undefined;
  flash: { error?: string | undefined; done?: string | undefined };
  now?: Date;
}): string {
  const now = a.now ?? new Date();
  const line = (m: Making) =>
    rowOf({
      href: m.href,
      title: m.title,
      mark: MARK[m.kind],
      about: esc([`${WORD[m.kind]}, ${m.state}`, day(m.at)].filter(Boolean).join(". ")),
    });
  const resting = (m: Making) => isResting(m, now);
  const fresh = a.list.filter((m) => !resting(m) && !m.untouched);
  const old = a.list.filter((m) => resting(m) && !m.untouched);
  const never = a.list.filter((m) => m.untouched);
  const waits = fresh.filter((m) => m.yours);
  const begun = fresh.filter((m) => !m.yours);
  const videos = on("videos");
  const start = [
    videos
      ? rowFold(
          {
            id: "answer",
            title: "Answer someone's video",
            about: "Their words line by line, with you after each one you pick",
            mark: REPLY,
          },
          `<form method="post" action="/op/admin/videos/answer" class="vm-find"><label class="vh" for="an-link">Link to the video</label><input id="an-link" name="link" type="url" class="st-input" required placeholder="A TikTok or YouTube link"><button type="submit" class="btn primary">Start</button></form><p class="adm-k">Your computer fetches it. Then you read all of it here, and pick what to answer or have it checked for claims that don't hold, leaps in logic and loaded language.</p>`,
          a.today ? a.begin === "answer" : !a.begin || a.begin === "answer",
        )
      : "",
    videos ? fromClips(a.stories ?? [], a.begin === "clips") : "",
    videos
      ? rowFold(
          {
            id: "montage",
            title: "Many voices on one question",
            about: "Short turns from many people, back to back, with music",
            mark: MANY,
          },
          `<form method="post" action="/op/admin/videos/voices" class="vm-find"><label class="vh" for="mt-ask">The question it follows</label><input id="mt-ask" name="ask" class="st-input" maxlength="60" placeholder="How many jobs?"><button type="submit" class="btn primary">Start</button></form>`,
          a.begin === "montage",
        )
      : "",
    videos
      ? rowOf({
          href: "/admin/clips/essays",
          title: "A video essay from a piece",
          about: a.ideas
            ? `Its top is your lines. ${some(a.ideas, "idea")} waiting`
            : "Its top is your lines, with its chart and clips",
          mark: MIC,
        })
      : "",
    on("clips") && on("recordings")
      ? rowOf({
          href: "/admin/clips/library#find",
          title: "Cut a clip",
          about: "From a link, or a moment you remember",
          mark: CUT,
        })
      : "",
    on("pieces")
      ? rowOf({
          href: "/admin?begin=piece",
          title: "Write a piece",
          about: "In the chat on Home",
          mark: PEN,
        })
      : "",
  ].filter(Boolean);
  // Finished ones are in Videos with everything else, so here it is one way there.
  const made = a.finished?.length ?? 0;
  const done = made
    ? [
        rowOf({
          href: "/admin/clips?kind=made",
          title: "Your finished videos",
          mark: FILM,
          about: `${some(made, "video")} on the site, with the clips in Videos`,
        }),
      ]
    : [];
  const body = `${adminHead("Studio", "Everything you make starts here and is kept here.")}${clipsTabs("studio")}${studioFlash(a.flash)}${videos && a.today ? todayCard(a.today) : ""}${rowGroup(a.today ? "Other ways to start" : "Start something", start)}${rowGroup("Ready for you", waits.map(line))}${rowGroup("Under way", begun.map(line))}${rowGroup("Finished", done)}${old.length ? `<details class="rw-old"><summary>Not touched in three weeks (${old.length})</summary>${rowGroup("Begun earlier", old.map(line))}</details>` : ""}${never.length ? `<details class="rw-old"><summary>Set up and not started (${never.length})</summary>${rowGroup("Nothing in them yet", never.map(line))}</details>` : ""}${videos ? rowGroup("Another way to work", [withClaude(a.desk)]) : ""}<script>${OPEN_AT_HASH}</script>`;
  return shell({
    title: "Studio",
    description: "What is being made.",
    path: "/admin/studio",
    signedIn: true,
    noindex: true,
    app: true,
    mainClass: "adm-page",
    body: adminFrame("studio", body),
  });
}
