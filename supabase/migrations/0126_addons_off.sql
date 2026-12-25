-- Admin's add-ons (2026-12-25, step 5 of docs/admin-plan.md): the ones
-- switched off. No row means on, so every add-on starts as it was.
CREATE TABLE IF NOT EXISTS addons_off (
  user_id TEXT NOT NULL,
  publication TEXT NOT NULL,
  addon TEXT NOT NULL,
  at TEXT NOT NULL,
  PRIMARY KEY (user_id, publication, addon)
);
