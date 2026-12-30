// Share (2026-12-27): one button on every video, in the list and on its own
// page, and one sheet behind it: the video itself by the phone's own share
// menu, then every place it can go, with how it is doing where it went. It took
// the place of a square per network on each row and a second strip of buttons
// on the video's page. It works without a script.

import { on } from "../../addons/state";
import { type Gone, PLACES, PLACE_NAMES, type Place, goneTo } from "../../clips/board";
import { type ClipRow, VERTICAL_MAX_S, clipHeadline } from "../../clips/data";
import { X_MAX_S, ottawaDay, slotWords } from "../../clips/queue";
import {
  BUFFER_MAX_S,
  SHORT_LIMIT_S,
  SHORT_ROOM_S,
  couldFit,
  fitsShort,
  verticalSeconds,
} from "../../clips/short-fit";
import { NETWORKS } from "../../clips/social";
import { esc } from "../layout";
import { networkIcon } from "../network-icons";
import {
  type Chip,
  type RowArgs,
  type Shape,
  length,
  postChips,
  shareFile,
  span,
} from "./clips-admin";

/** A place's logo; the two YouTube channels are told apart by a number. */
export function mark(p: Place, size = 30): string {
  const n = p === "youtube" ? "1" : p === "youtube2" ? "2" : "";
  return `<span class="cb-ic">${networkIcon(p, size)}${n ? `<b>${n}</b>` : ""}</span>`;
}

/** 940, 1.2k, 14k: a column of them has to be read down. */
export const short = (n: number): string =>
  n < 1000
    ? String(n)
    : n < 9950
      ? `${(n / 1000).toFixed(1).replace(/\.0$/, "")}k`
      : n < 999_500
        ? `${Math.round(n / 1000)}k`
        : `${(n / 1e6).toFixed(1).replace(/\.0$/, "")}M`;
export const brief = (day: string) =>
  new Date(`${day}T12:00:00Z`).toLocaleDateString("en-CA", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });

/** Which account a column is, for its title. */
const account = (p: Place, a: RowArgs): string =>
  (p === "youtube"
    ? a.youtube
    : p === "youtube2"
      ? a.youtube2
      : p === "youtube3"
        ? a.youtube3
        : null) ?? PLACE_NAMES[p];

/** Why a clip cannot go somewhere, in words. */
function whyNot(p: Place, r: ClipRow, a: RowArgs): string {
  const len = length(r);
  if ((p === "youtube3") !== (r.source === "kino"))
    return p === "youtube3"
      ? "Only Kino clips go here."
      : "Kino clips go to the Kino channel only.";
  if (p === "x" && a.x && len !== null && len > X_MAX_S)
    return "Longer than 2:20, the most X takes.";
  const open =
    p === "x"
      ? !!a.x
      : p === "youtube2"
        ? !!a.youtube2
        : p === "youtube3"
          ? !!a.youtube3
          : !!(a.networks as Record<string, string> | undefined)?.[p] ||
            (a.outlets ?? []).some((o) => o.id === p && o.via) ||
            (p === "youtube" && !!a.youtube);
  const sent = goneTo(r);
  if ((p === "youtube" && sent.has("youtube2")) || (p === "youtube2" && sent.has("youtube")))
    return `It is on ${PLACE_NAMES[p === "youtube" ? "youtube2" : "youtube"]}. Each video goes to one channel.`;
  if (!open) return `${PLACE_NAMES[p]} is not connected. Connect it in Settings.`;
  // What it is reached through decides how long a video it takes.
  const most = (a.networks as Record<string, string> | undefined)?.[p]
    ? (NETWORKS.find((n) => n.id === p)?.maxS ?? SHORT_LIMIT_S)
    : (BUFFER_MAX_S[p] ?? SHORT_LIMIT_S);
  if ((len ?? 0) > most) return `Takes ${most / 60} minutes at most.`;
  return `${PLACE_NAMES[p]} takes the vertical, and there is none yet.`;
}

const UP =
  '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 15V4M8 8l4-4 4 4"/><path d="M5 12v6.5A1.5 1.5 0 0 0 6.5 20h11a1.5 1.5 0 0 0 1.5-1.5V12"/></svg>';

/** One place in the sheet: how it is doing there, or the way to send it. */
export function placeRow(
  p: Place,
  r: ClipRow,
  a: RowArgs,
  gone: Map<Place, Gone>,
  chips: Chip[],
  /** Of a long video, the version that goes here. */
  shape?: Shape,
): string {
  const name = PLACE_NAMES[p];
  const line = (end: string, about = "") =>
    `<li class="vsh-p">${mark(p, 28)}<span class="vsh-n"><b title="${esc(account(p, a))}">${esc(name)}</b>${about ? `<small>${about}</small>` : ""}</span>${end}</li>`;
  const g = gone.get(p);
  if (g?.due !== undefined)
    return line(
      p === "x"
        ? '<button type="submit" class="btn sm" formaction="/op/admin/clips/hold">Hold it back</button>'
        : "",
      g.due ? `Goes out ${esc(slotWords(g.due))}` : "In Buffer's schedule",
    );
  if (g) {
    const day = g.at ? brief(ottawaDay(new Date(g.at))) : "";
    const both = p === "youtube" && gone.has("youtube2") && g.views;
    const says = g.views
      ? `${g.views.toLocaleString("en-CA")} ${g.views === 1 ? "view" : "views"}`
      : g.hand
        ? "Posted by hand"
        : "Posted";
    const about = [day ? `Posted ${day}` : "", both ? "views on both channels" : ""]
      .filter(Boolean)
      .join(", ");
    return line(
      g.url
        ? `<a class="vsh-v" href="${esc(g.url)}" target="_blank" rel="noopener">${esc(says)}</a>`
        : `<span class="vsh-v">${esc(says)}</span>`,
      esc(about),
    );
  }
  const mine = chips.filter((c) => c.id === p && (c.state === "go" || c.state === "hand"));
  if (!mine.length) return line("", esc(whyNot(p, r, a)));
  const one = (c: Chip, cls: string) =>
    c.state === "hand"
      ? `<a class="btn sm${cls}" href="${esc(c.href ?? "")}" download="canopticon-clip-${r.id}-${c.shape}.mp4" data-share-video data-share-text="${esc(r.post ?? r.quote ?? "")}"><span data-share-label>By hand</span></a>`
      : `<button type="submit" class="btn sm${cls}" formaction="${esc(c.action ?? "")}"${c.name ? ` name="${c.name}" value="${esc(c.value ?? "")}"` : ""} aria-label="${esc(`Post the ${c.shape} to ${name}`)}">Post</button>`;
  // A place that takes both sends the one chosen above; one that takes a
  // single shape says which.
  const of = (s: Shape) => mine.find((c) => c.shape === s);
  const [tall, wide] = shape ? [] : [of("vertical"), of("horizontal")];
  const only = ((shape && of(shape)) ?? mine[0]) as Chip;
  const queue =
    p === "x" && only.state === "go"
      ? '<button type="submit" class="btn sm ghost" formaction="/op/admin/clips/queue">Queue it</button>'
      : "";
  return line(
    `<span class="vsh-g">${queue}${tall && wide ? `${one(tall, " if-v")}${one(wide, " if-h")}` : one(only, "")}</span>`,
    tall && wide
      ? ""
      : only.state === "hand"
        ? "Buffer takes no posts for now"
        : r.vertical_key
          ? shape
            ? `The full video, ${only.shape}`
            : `Takes the ${only.shape}`
          : "",
  );
}

/** The networks he can post to now. */
export const openPlaces = (
  a: Pick<RowArgs, "x" | "youtube" | "youtube2" | "youtube3" | "networks" | "outlets">,
): Set<string> =>
  new Set([
    ...(a.x ? ["x"] : []),
    ...(a.youtube ? ["youtube"] : []),
    ...(a.youtube2 ? ["youtube2"] : []),
    ...(a.youtube3 ? ["youtube3"] : []),
    ...Object.keys(a.networks ?? {}),
    ...(a.outlets ?? []).filter((o) => o.via && o.id !== "substack").map((o) => o.id),
  ]);
const placesOf = (a: RowArgs, gone: Map<Place, Gone>): Place[] => {
  const open = openPlaces(a);
  return PLACES.filter((p) => open.has(p) || gone.has(p));
};

/** Which version of a long video a place is for: the phone feeds take it tall. */
const longShape = (p: Place): Shape =>
  p === "tiktok" || p === "instagram" || p === "threads" ? "vertical" : "horizontal";

/** A long video is three files, each for somewhere (2026-12-30, the author: "how
 *  would the system know to share the full length vertical to tiktok, and the
 *  others to youtube"): each by the name of the place it is for. */
function versions(r: ClipRow, a: RowArgs, gone: Map<Place, Gone>): string {
  const row = (to: Place, name: string, about: string, note: string, act: string) =>
    `<li class="vsh-p">${mark(to, 28).replace(/<b>\d<\/b>/, "")}<span class="vsh-n"><b>${name}</b><small>${about}</small>${note ? `<small>${note}</small>` : ""}</span>${act}</li>`;
  const go = (x: ClipRow, s: Shape, name: string) =>
    shareFile(x, s, "btn sm", "Share").replace(
      "<a ",
      `<a aria-label="Share the video for ${name}" `,
    );
  const full = span(length(r) ?? 0);
  const up = gone.has("youtube") || gone.has("youtube2");
  const itself = up
    ? "It is on YouTube."
    : a.ytHeld
      ? `YouTube does not get this by itself: it has mostly the same footage as “${esc(a.ytHeld)}”.`
      : a.ytAuto
        ? r.public
          ? "Posts by itself."
          : "Posts by itself once this is on the site."
        : "";
  const s = a.shortFiles?.get(r.id);
  const short_ = s
    ? row(
        "youtube",
        "For YouTube Shorts",
        `The Short, vertical, ${span(s.seconds)}`,
        a.ytAuto ? "Posts by itself after the full one." : "",
        go({ ...r, id: s.id } as ClipRow, "vertical", "YouTube Shorts"),
      )
    : s === null
      ? row("youtube", "For YouTube Shorts", "The Short is being made.", "", "")
      : "";
  return `<ul class="vsh-w">${row(
    "tiktok",
    "For TikTok",
    `The full video, vertical, ${span(verticalSeconds(r))}`,
    "",
    go(r, "vertical", "TikTok"),
  )}${row(
    "youtube",
    "For YouTube",
    `The full video, horizontal, ${full}`,
    itself,
    go(r, "horizontal", "YouTube"),
  )}${short_}</ul>`;
}

/** Share: the video itself, by the phone's own menu, then every place. */
export function shareSheet(
  r: ClipRow,
  a: RowArgs,
  o: {
    /** The places there are, or every one he can post to. */
    places?: Place[];
    /** Where a post comes back to, as hidden fields. */
    back: string;
    /** On the video's own page it is the main button. */
    main?: boolean;
  },
): string {
  if (!r.clip_key) return "";
  const gone = goneTo(r);
  const { chips } = postChips(r, a, true);
  const len = length(r);
  const id = `sh-${r.id}`;
  const both = !!r.vertical_key;
  const file = (s: Shape, cls: string) =>
    shareFile(r, s, `btn primary vsh-go${cls}`, "Share or save the video").replace(
      "<span",
      `${UP}<span`,
    );
  const radio = (s: Shape, at: boolean) =>
    `<input type="radio" name="${id}" id="${id}-${s[0]}" class="vh vsh-${s[0]}"${at ? " checked" : ""}>`;
  // A long video is a wide one first; a short one is tall.
  const tall = both && fitsShort(r);
  const over = both && !tall ? verticalSeconds(r) - SHORT_LIMIT_S : 0;
  // One that nearly fits may still be made to, so its vertical can be sent as it
  // is; a film was never meant to, and its versions are named instead.
  const long = over > SHORT_ROOM_S || (over > 0 && !!a.shortFiles?.has(r.id));
  const shapes = long
    ? versions(r, a, gone)
    : both
      ? `${radio("vertical", tall)}${radio("horizontal", !tall)}<div class="vsh-s"><label for="${id}-v">Vertical</label><label for="${id}-h">Horizontal</label></div>${file("vertical", " if-v")}${file("horizontal", " if-h")}`
      : file("horizontal", "");
  const make =
    !both && r.status === "cut" && (len === null || len <= VERTICAL_MAX_S)
      ? '<button type="submit" class="btn vsh-mk" formaction="/op/admin/clips/vertical">Make the vertical</button>'
      : "";
  // Said only of one that nearly fits. A film of four minutes was never meant
  // to be a Short, and each place below says what it takes (2026-12-29).
  const fit =
    over > 0 && over <= SHORT_ROOM_S
      ? `<p class="vsh-off">The vertical runs ${over < 60 ? `${over.toFixed(over < 10 ? 1 : 0)} seconds` : span(over)} past three minutes, so YouTube takes it as an ordinary video and not a Short.</p>${couldFit(r) ? '<button type="submit" class="btn vsh-mk" formaction="/op/admin/clips/vertical">Make it fit a Short</button>' : ""}`
      : "";
  const off =
    !r.public && on("social")
      ? `<p class="vsh-off">${a.shorts?.has(r.id) ? "The Short version of a longer video. It needs no page of its own for YouTube; posting it anywhere else puts it on the site too." : "Only you can see it now. Posting it anywhere puts it on the site too."}</p>`
      : "";
  const put =
    !r.public && on("social")
      ? '<button type="submit" class="btn vsh-mk" formaction="/op/admin/clips/show">Put it on the site</button>'
      : "";
  const places = on("social")
    ? `${long ? '<p class="vsh-l">Post from here</p>' : ""}<ul>${(o.places ?? placesOf(a, gone))
        .filter((p) => gone.has(p) || (p === "youtube3") === (r.source === "kino"))
        .map((p) => placeRow(p, r, a, gone, chips, long ? longShape(p) : undefined))
        .join("")}</ul>`
    : "";
  return `<details class="cb-m vsh" data-cb-m><summary class="btn ${o.main ? "vsh-m" : "sm"}" aria-label="${esc(`Share ${clipHeadline(r)}`)}">${UP}Share</summary><div class="cb-pop"><strong>Share</strong><p class="vsh-t">${esc(clipHeadline(r))}</p><form method="post"><input type="hidden" name="id" value="${r.id}">${o.back}${shapes}<p class="vsh-u">Copies the caption too.</p>${make}${fit}${off}${places}${put}</form></div></details>`;
}
