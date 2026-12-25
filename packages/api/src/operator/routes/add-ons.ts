// Switch one of Admin's add-ons on or off (2026-12-25, src/addons/).

import { addOn, works } from "../../addons/list";
import { addOnsOff, setAddOn } from "../../addons/state";
import { resolveOperatorId } from "../../public/data";
import { operatorApp } from "./app";

const app = operatorApp();

app.post("/add-ons/:id{[a-z]+}", async (c) => {
  const a = addOn(c.req.param("id"));
  const userId = await resolveOperatorId(c.env.DB).catch(() => null);
  if (!a || a.always || !userId) return c.redirect("/admin/add-ons", 303);
  const b = await c.req.parseBody();
  const to = b.on === "1";
  await setAddOn(c.env, userId, a.id, to);
  // Back to the page he was sent away from, when it is one of Admin's.
  const back = String(b.to ?? "");
  if (to && /^\/admin\/[a-z0-9/-]+$/.test(back)) return c.redirect(back, 303);
  const off = await addOnsOff(c.env, userId);
  const waits = a.needs && !works(a.needs, off) ? addOn(a.needs) : undefined;
  const said = to
    ? waits
      ? `Switched on: ${a.name}. It also needs ${waits.name}, which is switched off.`
      : `Switched on: ${a.name}.`
    : `Switched off: ${a.name}. Nothing was deleted.`;
  const page = b.back === "page" ? `/admin/add-ons/${a.id}` : "/admin/add-ons";
  return c.redirect(
    `${page}?done=${encodeURIComponent(said)}${b.back === "page" ? "" : `#${a.id}`}`,
    303,
  );
});

export default app;
