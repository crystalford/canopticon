// What people see while he says one line (2026-12-27, clips/shows.ts): a page
// of its own, opened from the line, with the charts and people's words the
// video already has behind it, and a place to type his own or put a picture in.

import type { CommentaryRow } from "../../clips/commentary";
import type { Show } from "../../clips/shows";
import type { StackPlan, YouPart } from "../../clips/stack";
import { pictureCents } from "../../productions/productions";
import { esc, shell } from "../layout";
import { adminFrame, adminHead } from "./admin-frame";
import { rowFold } from "./rows";
import { studioFlash } from "./studio";

/** The picture a line shows, by the video's unlisted address. */
export const picSrc = (r: Pick<CommentaryRow, "token">, p: YouPart) =>
  `/clips/rec/${r.token}/pic/${p.id}?v=${p.show?.kind === "picture" ? p.show.key.slice(-8) : ""}`;

/** The same thing small: in the script beside its line, and to pick from. */
export function showCard(show: Show, src = ""): string {
  if (show.kind === "picture") return `<img src="${esc(src)}" alt="" loading="lazy">`;
  if (show.kind === "quote")
    return `<span class="sw sw-q"><b>${esc(show.quote)}</b>${show.who ? `<i>${esc(show.who)}</i>` : ""}</span>`;
  if (show.kind === "said")
    return `<span class="sw sw-q"><b>${esc(show.quote)}</b><i>${esc(show.who)}</i></span>`;
  if (show.kind === "versus")
    return `<span class="sw sw-q"><b>${esc(show.left.text)}</b><i>${esc(show.left.who)}</i><b>${esc(show.right.text)}</b><i>${esc(show.right.who)}</i></span>`;
  if (show.kind === "timeline")
    return `<span class="sw sw-q"><b>${esc(show.title)}</b>${show.items.map((i) => `<i>${esc(i.when)}: ${esc(i.text)}</i>`).join("")}</span>`;
  if (show.kind === "split" || show.kind === "cross" || show.kind === "fork") {
    const rows = [...(show.kind === "split" ? show.parts : []), ...show.items];
    return `<span class="sw sw-q"><b>${esc(show.title)}</b>${rows.map((i) => `<i>${esc(i.label)}: ${esc(i.text)}</i>`).join("")}</span>`;
  }
  const most = Math.max(...show.items.map((i) => i.value), 0) || 1;
  const bars = show.items
    .map(
      (i) =>
        `<span class="sw-b${i.hot ? " hot" : ""}"><i>${esc(i.label)}</i><em><u style="width:${Math.max(2, Math.round((i.value / most) * 100))}%"></u></em><b>${esc(i.text)}</b></span>`,
    )
    .join("");
  return `<span class="sw sw-c">${show.title ? `<b>${esc(show.title)}</b>` : ""}${bars}</span>`;
}

export const showName = (s: Show): string =>
  s.kind === "chart"
    ? "A chart"
    : s.kind === "picture"
      ? "A picture"
      : s.kind === "timeline"
        ? "Dates"
        : s.kind === "versus"
          ? "Two side by side"
          : s.kind === "split"
            ? "A thing cut in two"
            : s.kind === "cross"
              ? "Over the border"
              : s.kind === "fork"
                ? "Two sides"
                : "Words";

export function renderShow(a: {
  r: CommentaryRow;
  plan: StackPlan;
  part: YouPart;
  pick: Array<{ id: string; show: Show }>;
  /** A picture is being drawn for this line. */
  drawing: boolean;
  flash: { error?: string | undefined; done?: string | undefined };
}): string {
  const { r, plan, part: p } = a;
  const here = `/admin/videos/${r.id}`;
  const to = `/op${here}/show`;
  const hid = `<input type="hidden" name="part" value="${p.id}">`;
  const offer = (kind: Show["kind"]) =>
    a.pick
      .filter((x) => x.show.kind === kind)
      .map(
        (x) =>
          `<li><form method="post" action="${to}">${hid}<button type="submit" name="pick" value="${x.id}" class="sw-pick">${showCard(x.show)}</button></form></li>`,
      )
      .join("");
  const charts = offer("chart");
  const said = offer("quote");
  const at = p.show;
  const typed = at?.kind === "chart" ? at : null;
  const quote = at?.kind === "quote" ? at : null;
  const group = (title: string, inside: string) =>
    `<section class="rw"><h2>${title}</h2><div class="rw-c">${inside}</div></section>`;
  const now = at
    ? `<section class="sw-now"><h2>${p.look === "show" ? "Showing now" : "Last chosen"}</h2><div class="sw-fr">${showCard(at, picSrc(r, p))}</div><form method="post" action="${to}">${hid}<button type="submit" name="none" value="1" class="btn">Take it off</button></form></section>`
    : "";
  const picture = rowFold(
    {
      id: "picture",
      title: "A picture",
      about: a.drawing ? "Being drawn now" : "One of yours, or one drawn for you",
    },
    `<form method="post" action="${to}" enctype="multipart/form-data">${hid}<label class="st-field"><span>One of yours</span><input type="file" name="file" accept="image/jpeg,image/png,image/webp" required></label><button type="submit" class="btn primary">Use it</button></form>
<form method="post" action="${to}" class="sw-draw">${hid}<label class="st-field"><span>Or say what it shows, and have it drawn</span><textarea class="st-text" name="draw" rows="3" maxlength="600" required placeholder="A mug of black coffee from above, on a dark table">${esc(at?.kind === "picture" ? (at.about ?? "") : "")}</textarea></label><button type="submit" class="btn"${a.drawing ? " disabled" : ""}>${a.drawing ? "Being drawn" : "Draw it"}</button> <span class="adm-k">About ${pictureCents().toFixed(1)} cents. A drawn picture is an illustration, never evidence.</span></form>`,
    a.drawing,
  );
  const chart = rowFold(
    { id: "chart", title: "Type a chart", about: "Up to six bars, or one big number" },
    `<form method="post" action="${to}">${hid}<label class="st-field"><span>Title</span><input class="st-input" name="title" maxlength="90" value="${esc(typed?.title ?? "")}"></label><label class="st-field"><span>One line for each bar</span><textarea class="st-text" name="chart" rows="5" required placeholder="Alberta: $4.1 billion&#10;Ontario: $2.7 billion">${esc(typed ? typed.items.map((i) => `${i.label}: ${i.text}`).join("\n") : "")}</textarea></label><label class="st-field"><span>Source, in small under it</span><input class="st-input" name="source" maxlength="80" value="${esc(typed?.source ?? "")}"></label><button type="submit" class="btn primary">Show this chart</button></form>`,
  );
  const words = rowFold(
    { id: "words", title: "Type words", about: "On a card, with who said them" },
    `<form method="post" action="${to}">${hid}<label class="st-field"><span>The words</span><textarea class="st-text" name="quote" rows="3" maxlength="300" required>${esc(quote?.quote ?? "")}</textarea></label><label class="st-field"><span>Who said it, and when</span><input class="st-input" name="who" maxlength="140" value="${esc(quote?.who ?? "")}"></label><button type="submit" class="btn primary">Show these words</button></form>`,
  );
  const body = `<p class="up-back"><a href="${here}#p-${p.id}">${esc(plan.title)}</a></p>${adminHead("What people see")}${studioFlash(a.flash)}<blockquote class="sw-say">${p.say ? esc(p.say) : "You just talk here."}</blockquote>${now}${a.drawing ? "<span data-wait></span>" : ""}${group("Your own", `${picture}${chart}${words}`)}${charts ? `<section class="rw"><h2>Charts from your pieces</h2><ul class="sw-l">${charts}</ul></section>` : ""}${said ? `<section class="rw"><h2>What people said, from your sources</h2><ul class="sw-l">${said}</ul></section>` : ""}<script defer src="/video-make.js"></script>`;
  return shell({
    title: "What people see",
    description: "What is on the screen while you talk.",
    path: `${here}/show`,
    signedIn: true,
    noindex: true,
    app: true,
    mainClass: "adm-page",
    body: adminFrame("studio", body),
  });
}
