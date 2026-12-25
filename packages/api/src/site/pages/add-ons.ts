// /admin/add-ons (2026-12-25, step 5 of docs/admin-plan.md): every tool in
// Admin as a source, a maker or an outlet, each with its switch, what it has
// right now, and a page of its own. Switching one off takes it out of the
// menus, the pages and the chat; it deletes nothing.

import { ADD_ONS, type AddOn, type AddOnId, type AddOnKind, addOn, works } from "../../addons/list";
import type { Now } from "../../addons/now";
import { esc, shell } from "../layout";
import { type AdminPlace, adminFrame, adminHead } from "./admin-frame";
import { clipsTabs } from "./clips-tabs";

const KINDS: Array<[AddOnKind, string, string]> = [
  ["source", "Where material comes from", "What Search, your stories and the chat look through."],
  ["maker", "What you can make", "What you can turn it into."],
  ["outlet", "Where it goes", "How it reaches people."],
];

const icon = (a: AddOn) =>
  `<span class="ao-i" aria-hidden="true"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${a.icon}</svg></span>`;

/** The switch: a form of its own, so it works without a script. */
function toggle(a: AddOn, off: ReadonlySet<string>, back: "list" | "page"): string {
  if (a.always) return '<span class="ao-always">Always on</span>';
  const set = !off.has(a.id);
  return `<form method="post" action="/op/add-ons/${a.id}" class="ao-f"><input type="hidden" name="on" value="${set ? "0" : "1"}"><input type="hidden" name="back" value="${back}"><button type="submit" role="switch" aria-checked="${set}" aria-label="${esc(a.name)}" class="ao-sw${set ? " on" : ""}"><span></span></button></form>`;
}

/** What it says under its name: what it waits for, or what it has. */
function state(a: AddOn, off: ReadonlySet<string>, now: Now | undefined): string {
  if (off.has(a.id)) return '<span class="ao-n">Off</span>';
  const need = a.needs && !works(a.needs, off) ? addOn(a.needs) : undefined;
  if (need)
    return `<span class="ao-n">Needs <a href="/admin/add-ons/${need.id}" class="ulink">${esc(need.name)}</a>, which is off</span>`;
  if (now?.setup)
    return `<span class="ao-n">${esc(now.setup.why)} <a href="${esc(now.setup.href)}" class="ulink">${esc(now.setup.label)}</a></span>`;
  return now?.line ? `<span class="ao-n">${esc(now.line)}</span>` : "";
}

const flash = (f: { error?: string | undefined; done?: string | undefined }) =>
  f.error
    ? `<div class="adm-flash bad" role="alert">${esc(f.error)}</div>`
    : f.done
      ? `<div class="adm-flash" role="status">${esc(f.done)}</div>`
      : "";

const page = (title: string, path: string, body: string, place: AdminPlace = "settings") =>
  shell({
    title,
    description: "Admin: the tools in here, each with its switch.",
    path,
    noindex: true,
    signedIn: true,
    app: true,
    mainClass: "adm-page",
    body: adminFrame(place, body),
  });

type Flash = { error?: string | undefined; done?: string | undefined };

export function renderAddOns(a: {
  off: ReadonlySet<string>;
  now: Partial<Record<AddOnId, Now>>;
  flash: Flash;
}): string {
  const one = (x: AddOn) =>
    `<li id="${x.id}" class="ao${works(x.id, a.off) ? "" : " off"}">${icon(x)}<div class="ao-b"><h3><a href="/admin/add-ons/${x.id}">${esc(x.name)}</a></h3><p>${esc(x.line)}</p>${state(x, a.off, a.now[x.id])}</div>${toggle(x, a.off, "list")}</li>`;
  const sections = KINDS.map(
    ([kind, name, about]) =>
      `<section class="ao-s" aria-labelledby="ao-${kind}"><h2 id="ao-${kind}">${name}</h2><p>${about}</p><ul class="ao-l">${ADD_ONS.filter(
        (x) => x.kind === kind,
      )
        .map(one)
        .join("")}</ul></section>`,
  ).join("");
  return page(
    "Add-ons",
    "/admin/add-ons",
    `${adminHead("Add-ons", "Every tool in here. Switch off the ones you don't use and they leave Admin. Nothing is deleted, and you can switch them back on.")}${clipsTabs("addons")}${flash(a.flash)}${sections}`,
  );
}

export function renderAddOn(
  a: AddOn,
  p: { off: ReadonlySet<string>; now?: Now | undefined; flash: Flash },
): string {
  const uses = ADD_ONS.filter((x) => x.needs === a.id);
  const need = a.needs ? addOn(a.needs) : undefined;
  const live = works(a.id, p.off);
  const link = (x: AddOn) => `<a href="/admin/add-ons/${x.id}" class="ulink">${esc(x.name)}</a>`;
  // Its pages are gone while it is off, so they are named and not linked.
  const where = a.where
    .map(
      (w) =>
        `<li>${w.href && live ? `<a href="${esc(w.href)}" class="ulink">${esc(w.label)}</a>` : esc(w.label)}</li>`,
    )
    .join("");
  return page(
    a.name,
    `/admin/add-ons/${a.id}`,
    `<p class="up-back"><a href="/admin/add-ons#${a.id}">Add-ons</a></p>${flash(p.flash)}<section class="adm-card ao-top${live ? "" : " off"}">${icon(a)}<div class="ao-b"><h1>${esc(a.name)}</h1><p>${esc(a.line)}</p>${state(a, p.off, p.now)}</div>${toggle(a, p.off, "page")}</section><div class="ao-2"><section class="adm-card"><h2>What it does</h2><p>${esc(a.about)}</p>${need ? `<p>It works from ${link(need)}, so it needs that switched on.</p>` : ""}${uses.length ? `<p>${uses.map(link).join(" and ")} ${uses.length > 1 ? "work" : "works"} from it.</p>` : ""}${a.off ? `<h2>When it is off</h2><p>${esc(a.off)}</p>` : ""}</section><section class="adm-card"><h2>Where you use it</h2><ul class="ao-w">${where}</ul></section></div>`,
  );
}

/** In place of a page whose add-on is off. */
export function renderAddOnOff(a: AddOn, off: ReadonlySet<string>, path: string): string {
  // What it needs may be the one that is off.
  const it = off.has(a.id) || !a.needs ? a : (addOn(a.needs) ?? a);
  return page(
    `${it.name}, switched off`,
    path,
    `<section class="adm-card ao-gone">${icon(it)}<h1>You switched off ${esc(it.name)}</h1><p>${it === a ? "This page belongs to it." : `This page belongs to ${esc(a.name)}, which needs it.`} Nothing was deleted.</p><form method="post" action="/op/add-ons/${it.id}"><input type="hidden" name="on" value="1"><input type="hidden" name="to" value="${esc(path)}"><button type="submit" class="btn primary">Switch it on</button> <a href="/admin/add-ons" class="btn">All add-ons</a></form></section>`,
  );
}
