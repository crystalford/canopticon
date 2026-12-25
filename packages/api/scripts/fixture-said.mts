// The seeded test copy's Hansard and recordings (2026-12-24): a few made-up
// lines by made-up people, in the real full-text tables, so a search over
// what was said can be photographed. Nobody real said any of this.

import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import type { DatabaseSync as Sqlite } from "node:sqlite";
import { fileURLToPath } from "node:url";
import type { D1Database } from "@cloudflare/workers-types";
import { sqliteD1 } from "./records/sqlite-d1.mts";

// Required, since the test runner cannot resolve node:sqlite as an import.
const { DatabaseSync } = createRequire(import.meta.url)("node:sqlite") as {
  DatabaseSync: typeof Sqlite;
};

const here = dirname(fileURLToPath(import.meta.url));
const sqlOf = (f: string) => readFileSync(join(here, "../../../supabase/migrations", f), "utf8");

const ANSWERS: Array<[string, string, string, string, string]> = [
  // text, name, party, subject, lang
  [
    "Mr. Speaker, the sample member asks how much of the climate fund has to be paid back. The answer is on the public record, and the department will table the agreements for each climate loan before the end of the month.",
    "Hon. Sample Minister",
    "Lib.",
    "International Development",
    "EN",
  ],
  [
    "Mr. Speaker, the climate fund was announced as a contribution. Will the minister say how many dollars of it are loans, and when the first repayment is due?",
    "Sample Member",
    "CPC",
    "International Development",
    "EN",
  ],
  [
    "Mr. Speaker, farmers in my riding asked for help with a drought and were told to wait. The climate fund went out in a single day.",
    "Second Sample Member",
    "NDP",
    "Agriculture",
    "FR",
  ],
  [
    "Mr. Speaker, a fund for climate adaptation belongs to the provinces.",
    "Third Sample Member",
    "BQ",
    "Provincial Jurisdiction",
    "EN",
  ],
  [
    "Mr. Speaker, the climate fund is one of eleven that the audit looked at.",
    "Fourth Sample Member",
    "GP",
    "Public Accounts",
    "EN",
  ],
];

// For the car industry's page: lines that name a company it looks for.
ANSWERS.push(
  [
    "Mr. Speaker, the sample member asks when the notice on NextStar will be made public. It will be tabled with the rest of the agreement, and every member will be able to read what was promised, by whom, and on what date the first payment is due to be returned if the plant does not reach the number of jobs written in the contract.",
    "Hon. Sample Minister",
    "Lib.",
    "Industry",
    "EN",
  ],
  [
    "Mr. Speaker, workers at the plant want to know if Stellantis will be asked for the money back.",
    "Sample Member",
    "CPC",
    "Automotive Industry",
    "EN",
  ],
);

const LINES: Array<[string, string, string, number]> = [
  // text, speaker, source, second
  [
    "The climate fund is a loan, and the terms were agreed in November.",
    "Sample Official",
    "cpac:fx0",
    640,
  ],
  [
    "We expect the climate fund to be repaid over twenty years.",
    "Sample Official",
    "cpac:fx0",
    1210,
  ],
  ["Nobody has asked us for the climate fund figures before today.", "", "boc:fx2", 1500],
  ["The climate fund does not change the outlook for prices.", "Sample Governor", "boc:fx2", 1640],
  [
    "Stellantis has told us the line starts again in the spring.",
    "Sample Official",
    "cpac:fx1",
    640,
  ],
  ["We have asked NextStar for its hiring numbers.", "", "cpac:fx0", 2400],
  ["A climate fund on this scale is new for the department.", "Sample Official", "cpac:fx1", 2100],
];

export function fixtureSaid(clips: Array<Record<string, unknown>>): D1Database {
  const db = new DatabaseSync(":memory:");
  db.exec(sqlOf("0090_footage.sql"));
  db.exec(sqlOf("0092_hansard.sql"));
  db.exec("CREATE TABLE clip_sources (id TEXT, title TEXT, day TEXT, source TEXT, page_url TEXT)");
  const src = db.prepare("INSERT INTO clip_sources VALUES (?, ?, ?, ?, ?)");
  const had = new Set<string>();
  for (const c of clips) {
    const id = String(c.source_id);
    if (had.has(id)) continue;
    had.add(id);
    src.run(
      id,
      String(c.source_title),
      String(c.day),
      String(c.source),
      "https://example.org/recording",
    );
  }
  const line = db.prepare(
    "INSERT INTO footage (text, speaker, source_id, t, t_end, turn_t0, turn_t1, party) VALUES (?, ?, ?, ?, ?, ?, ?, '')",
  );
  for (const [text, who, source, t] of LINES) line.run(text, who, source, t, t + 5, t - 12, t + 46);
  const say = db.prepare(
    "INSERT INTO hansard (text, name, subject, detail, party, sitting, day, clock, lang, kind, person_id, item_id, seq, is_role) VALUES (?, ?, ?, '', ?, '451:70', '2026-12-08', '14:35', ?, 'answer', '1', ?, 1, 0)",
  );
  ANSWERS.forEach(([text, name, party, subject, lang], i) =>
    say.run(text, name, subject, party, lang, String(9000 + i)),
  );
  db.exec(
    "INSERT INTO hansard_sittings (sitting, session, number, day, items, read_at) VALUES ('421:1', '421', 1, '2016-01-25', 40, ''), ('451:70', '451', 70, '2026-12-08', 5, '')",
  );
  return sqliteD1(db);
}
