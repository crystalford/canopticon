// /admin/published (2026-12-25, step 6 of docs/admin-plan.md): everything that
// is out in one list, with how often it was seen and where it has gone. It
// took the place of five tabs. A piece opens its own page, where its posts
// are; a clip opens the page it has always had. Nothing is posted from here.

import { on } from "../../addons/state";
import { dayWords } from "../../clips/data";
import { runTime } from "../../clips/shelf";
import { esc, shell } from "../layout";
import { networkIcon } from "../network-icons";
import { photoFor, photoImg } from "../photos";
import { type Out, type PublishedData, type publishedPiece, viewsOf } from "../published-data";
import { longDate } from "../theme";
import { change } from "../traffic";
import { adminFrame, adminHead } from "./admin-frame";
import { publishedBack } from "./clips-tabs";
import { postCard } from "./share";

/** How many are listed before "Show more". */
export const PER_PAGE = 20;
/** How long a thing stays under "Not sent yet". */
const NEW_DAYS = 14;

const n = (x: number) => Math.round(x).toLocaleString("en-CA");
const many = (x: number, a: string, b = `${a}s`) => `${n(x)} ${x === 1 ? a : b}`;
const NAMES: Record<string, string> = {
  x: "X",
  youtube: "YouTube",
  tiktok: "TikTok",
  linkedin: "LinkedIn",
};
const nameOf = (id: string) => NAMES[id] ?? `${id.charAt(0).toUpperCase()}${id.slice(1)}`;

export type Show = "" | "pieces" | "clips" | "unsent";
export type Sort = "" | "views";

const hrefOf = (show: Show, sort: Sort = "", more = 0) => {
  const q = new URLSearchParams({
    ...(show ? { show } : {}),
    ...(sort ? { sort } : {}),
    ...(more ? { n: String(more) } : {}),
  }).toString();
  return `/admin/published${q ? `?${q}` : ""}`;
};
export const pieceHref = (route: string) =>
  `/admin/published/piece?at=${encodeURIComponent(route)}`;

const page = (title: string, path: string, body: string) =>
  shell({
    title,
    description: "Admin: what is out, how it is doing and where it has gone.",
    path,
    noindex: true,
    signedIn: true,
    app: true,
    mainClass: "adm-page",
    body: adminFrame("published", body),
  });

/** How often it was seen, in words: all of it, then where. */
function seenWords(o: Out): string {
  const total = viewsOf(o);
  if (!total) return o.site === null ? "" : "Not opened yet";
  const parts = [
    ...o.seen.map((s) => `${n(s.views)} on ${s.name}`),
    ...(o.site ? [`${n(o.site)} on the site`] : []),
  ];
  return o.seen.length
    ? `<b>${many(total, "view")}</b>${parts.length > 1 ? `, ${esc(parts.join(", "))}` : ` on ${esc(o.seen[0]?.name ?? "")}`}`
    : `<b>${many(total, "view")}</b> on the site`;
}

function sentWords(o: Out): string {
  const nets = o.sent.filter((s) => s !== "done");
  if (nets.length)
    return `<span class="pbl-nets" title="Sent to ${esc(nets.map(nameOf).join(", "))}"><span class="vh">Sent to ${esc(nets.map(nameOf).join(", "))}</span>${nets.map((s) => networkIcon(s, 20)).join("")}</span>`;
  return `<span class="pbl-none">${o.sent.includes("done") ? "Marked as sent" : "Not sent anywhere"}</span>`;
}

const picture = (o: Out) => {
  if (o.kind === "clip")
    return `<img src="/clips/${esc(o.id)}.jpg" alt="" loading="lazy" width="112" height="63">`;
  const p = photoFor(o.id);
  return p ? photoImg(p, "112px") : "";
};

function row(o: Out): string {
  const href = o.kind === "clip" ? `/admin/clips/${o.id}` : pieceHref(o.id);
  const pic = picture(o);
  const when = o.kind === "clip" ? dayWords(o.date) : longDate(o.date);
  return `<li><a href="${esc(href)}" class="pbl-r"><span class="pbl-p${pic ? "" : " bare"}" aria-hidden="true">${pic}</span><span class="pbl-b"><b>${esc(o.title)}</b><span class="pbl-m">${esc(o.type)}${o.seconds ? `, ${runTime(o.seconds)}` : ""}, ${esc(when)}</span><span class="pbl-v">${seenWords(o)}</span></span>${on("social") ? sentWords(o) : ""}</a></li>`;
}

const tile = (href: string, k: string, v: string, sub: string) =>
  `<a href="${href}" class="hm-t"><span class="hm-tk">${esc(k)}</span><span class="hm-tv">${esc(v)}</span><span class="hm-ts">${esc(sub)}</span></a>`;

function numbers(d: PublishedData, today: string): string {
  const t = d.traffic;
  const moved = (now: number, before: number) => {
    const c = change(now, before);
    return c === null
      ? "in the last 28 days"
      : c === 0
        ? "same as the 28 days before"
        : `${c > 0 ? "up" : "down"} ${Math.abs(c)}% on the 28 days before`;
  };
  const from = new Date(Date.parse(`${today}T12:00:00Z`) - 27 * 86400_000)
    .toISOString()
    .slice(0, 10);
  const clips = d.items.filter((o) => o.kind === "clip" && o.date >= from);
  const seen = clips.reduce((s, o) => s + o.seen.reduce((x, y) => x + y.views, 0), 0);
  const e = d.email;
  return `<div class="hm-strip">${[
    t
      ? tile(
          "/admin/traffic",
          "Visitors",
          n(t.totals.users),
          moved(t.totals.users, t.before.users),
        ) +
        tile(
          "/admin/traffic",
          "Pages opened",
          n(t.totals.views),
          moved(t.totals.views, t.before.views),
        )
      : tile("/admin/traffic", "Visitors", "–", "Google Analytics did not answer"),
    d.clips && on("social")
      ? tile(
          "/admin/clips/youtube",
          "Clip views off the site",
          n(seen),
          `${many(clips.length, "clip")} from the last 28 days`,
        )
      : "",
    e
      ? tile(
          "/admin/digest",
          "Weekly email",
          many(e.readers, "reader"),
          e.blocked
            ? "not ready to send"
            : e.ready
              ? `${many(e.ready, "piece")} ready to look at`
              : "nothing new to send",
        )
      : "",
  ].join("")}</div>`;
}

/** The pages behind this one, each with what it is for. */
function rest(): string {
  const link = (href: string, name: string, about: string) =>
    `<li><a href="${href}" class="pbl-l"><b>${name}</b><span>${about}</span></a></li>`;
  return `<section class="pbl-more" aria-labelledby="pbl-more"><h2 id="pbl-more">More</h2><ul>${[
    on("clips")
      ? link("/admin/clips", "Clips", "What is being cut, what waits, and what ran today")
      : "",
    on("clips") && on("social")
      ? link(
          "/admin/clips?sort=best&amp;off=youtube,youtube2",
          "Clips to upload",
          "Good clips not on YouTube yet, to send by hand",
        )
      : "",
    link(
      "/admin/traffic",
      "Visitors",
      "Who reads the site, from where, and what they searched for",
    ),
    on("social")
      ? link("/admin/clips/youtube", "YouTube", "How long people watch, and what they ask")
      : "",
    on("email") ? link("/admin/digest", "Weekly email", "Look at this week's, then send it") : "",
  ].join("")}</ul></section>`;
}

const flashOf = (f: { error?: string | undefined; done?: string | undefined }) =>
  f.error
    ? `<div class="adm-flash bad" role="alert">${esc(f.error)}</div>`
    : f.done
      ? `<div class="adm-flash" role="status">${esc(f.done)}</div>`
      : "";

export function renderPublished(
  d: PublishedData,
  a: {
    show: Show;
    sort: Sort;
    count: number;
    today: string;
    flash: { error?: string | undefined; done?: string | undefined };
  },
): string {
  const since = new Date(Date.parse(`${a.today}T12:00:00Z`) - NEW_DAYS * 86400_000)
    .toISOString()
    .slice(0, 10);
  const unsent = (o: Out) => !o.sent.length && o.date >= since;
  const social = on("social");
  const show = a.show === "unsent" && !social ? "" : a.show;
  const of: Record<Show, Out[]> = {
    "": d.items,
    pieces: d.items.filter((o) => o.kind === "piece"),
    clips: d.items.filter((o) => o.kind === "clip"),
    unsent: d.items.filter(unsent),
  };
  const list =
    a.sort === "views" ? [...of[show]].sort((x, y) => viewsOf(y) - viewsOf(x)) : of[show];
  const chips = (
    [
      ["", "Everything"],
      ["pieces", "Pieces"],
      ["clips", "Clips"],
      ...(social ? [["unsent", "Not sent yet"]] : []),
    ] as Array<[Show, string]>
  )
    .map(
      ([id, label]) =>
        `<a href="${esc(hrefOf(id, a.sort))}"${id === show ? ' aria-current="page"' : ""}>${label} <span>${n(of[id].length)}</span></a>`,
    )
    .join("");
  const sorts = (
    [
      ["", "Newest"],
      ["views", "Most viewed"],
    ] as Array<[Sort, string]>
  )
    .map(([id, label]) =>
      id === a.sort
        ? `<b aria-current="true">${label}</b>`
        : `<a href="${esc(hrefOf(show, id))}">${label}</a>`,
    )
    .join("");
  const pieces = of.unsent.filter((o) => o.kind === "piece").length;
  const clear =
    show === "unsent" && pieces > 1
      ? `<form method="post" action="/op/admin/share/done-all" class="pbl-clear"><span>From the last two weeks.</span><button type="submit" class="btn sm">Mark the ${pieces} pieces as sent</button></form>`
      : show === "unsent"
        ? '<p class="pbl-clear"><span>From the last two weeks.</span></p>'
        : "";
  const shown = list.slice(0, a.count);
  const more =
    list.length > shown.length
      ? `<p class="pbl-next"><a href="${esc(hrefOf(show, a.sort, a.count + PER_PAGE * 2))}#i${shown.length}" class="btn">Show more</a><span>${n(shown.length)} of ${n(list.length)}</span></p>`
      : "";
  const rows = shown
    .map((o, i) => (i ? row(o).replace("<li>", `<li id="i${i}">`) : row(o)))
    .join("");
  const missing = [
    d.clips ? "" : "Your clips could not be read just now.",
    d.counted ? "" : "Views on the site could not be read just now.",
  ].filter(Boolean);
  return page(
    "Published",
    "/admin/published",
    `${adminHead(
      "Published",
      "Everything that is out, how often it has been seen, and where you have sent it.",
      on("clips") ? '<a href="/admin/clips" class="btn">Clips</a>' : "",
    )}${flashOf(a.flash)}${numbers(d, a.today)}${missing.length ? `<div class="adm-flash bad">${missing.join(" ")}</div>` : ""}<nav class="fd-c" aria-label="Show">${chips}</nav><div class="pbl-s"><span class="vh">Order</span>${sorts}</div>${clear}<section class="adm-card pbl" aria-label="What is out">${rows ? `<ul>${rows}</ul>` : `<p class="adm-q">${show === "unsent" ? "Everything from the last two weeks has been sent somewhere." : "Nothing yet."}</p>`}</section>${more}${rest()}`,
  );
}

type Piece = NonNullable<Awaited<ReturnType<typeof publishedPiece>>>;

export function renderPublishedPiece(
  x: Piece,
  a: {
    clips: Array<{ id: string; title: string; day: string; seconds?: number | null }>;
    picture: string;
    flash: { error?: string | undefined; done?: string | undefined };
  },
): string {
  const { piece: p, out: o } = x;
  const social = on("social");
  const clips =
    a.clips.length && on("clips")
      ? `<section class="adm-card"><h2>Clips that go with it</h2><ul class="pbl-c">${a.clips
          .slice(0, 6)
          .map(
            (c) =>
              `<li><a href="/admin/clips/${esc(c.id)}"><img src="/clips/${esc(c.id)}.jpg" alt="" loading="lazy" width="112" height="63"><span><b>${esc(c.title)}</b><span>${c.seconds ? `${runTime(c.seconds)}, ` : ""}${esc(dayWords(c.day))}</span></span></a></li>`,
          )
          .join("")}</ul></section>`
      : "";
  const pic = `<section class="adm-card"><h2>Picture for the post</h2><p class="adm-q">Sites that show a picture with the link show this one.</p><img src="${esc(a.picture)}" alt="The picture that goes with a shared link" class="pbl-card" loading="lazy" width="1200" height="630"><p><a href="${esc(a.picture)}" download="canopticon-${esc(p.route.split("/").pop() ?? "piece")}.png" class="btn sm">Download it</a></p></section>`;
  return page(
    p.title,
    "/admin/published/piece",
    `${publishedBack()}${adminHead(
      p.title,
      `${esc(p.label)}, ${esc(longDate(p.date))}. ${seenWords(o) || "Views could not be read just now"}.${x.inEmail ? ' It is in <a href="/admin/digest" class="ulink">this week\'s email</a>.' : ""}`,
      `<a href="${esc(p.route)}" class="btn">See it on the site</a>`,
    )}${flashOf(a.flash)}<div class="pbl-2${social ? "" : " one"}">${social ? postCard(p, x.share) : ""}<div>${pic}${clips}</div></div>`,
  );
}
