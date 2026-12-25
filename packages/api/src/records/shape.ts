// Federal grants and contributions, in Canopticon's own database
// (2026-12-22, the author: "if he's having success with it, what can we learn
// and implement into Canopticon?", after seeing another researcher's cards of
// single government records; he chose "Records desk + cards").
//
// The source is the Government of Canada's proactive disclosure file of
// grants and contributions (open.canada.ca, Open Government Licence - Canada):
// one CSV of about 2.5 GB and 1.38 million rows, a row for every agreement
// and every amendment to one. The government's own data service cannot sort
// by amount, filter by a range of dates or search the text of a file this
// size, so the file is loaded into a database of Canopticon's own (the
// RECORDS binding, apart from the site's database because an import blocks a
// database while it runs).
//
// This file is the pure part: reading the CSV, turning a row into the fields
// the desk keeps, folding an agreement's amendments into one record, and
// writing the SQL the loader imports. scripts/records/build.mts runs it over
// the real file; tests run it over scripts/records/sample-grants.csv, which
// is 233 real rows.

/** One record on the desk: an agreement as its latest amendment states it. */
export interface GrantRecord {
  org: string;
  orgTitle: string;
  ref: string;
  /** G grant, C contribution, O other. */
  kind: string;
  recipient: string;
  recipientOp: string;
  recipientType: string;
  country: string;
  province: string;
  city: string;
  program: string;
  title: string;
  agreementNumber: string;
  /** Dollars, as the latest amendment gives them. Null where the file has none. */
  value: number | null;
  start: string;
  end: string;
  description: string;
  results: string;
  more: string;
  /** How many times the agreement was filed again after the first (0: never). */
  amendments: number;
  /** The value before any amendment, where it was amended. */
  firstValue: number | null;
  /** The latest amendment's date. */
  amended: string;
  /** Every version, oldest first: [amendment number, its date, its value], and
   *  the reference it was filed under where that is not this record's own. */
  history: Array<[number, string, number | null, string?]>;
}

/** One row of the file, by the government's own column names. */
export type RawRow = Record<string, string>;

/** A streaming CSV reader (RFC 4180: quoted fields, doubled quotes, line
 *  breaks inside quotes). Feed it text in pieces; it calls `onRow` with each
 *  finished row. The first row is the header and is not passed on. */
export function csvReader(onRow: (row: RawRow) => void): {
  push: (chunk: string) => void;
  end: () => void;
} {
  let header: string[] | null = null;
  let field = "";
  let row: string[] = [];
  let quoted = false;
  let quoteSeen = false; // a quote inside a quoted field, waiting to see if it is doubled
  let any = false;

  const endField = () => {
    row.push(field);
    field = "";
  };
  const endRow = () => {
    endField();
    if (!header) {
      header = row.map((h) => h.replace(/^\uFEFF/, "").trim());
    } else if (row.length > 1 || row[0] !== "") {
      const out: RawRow = {};
      for (let i = 0; i < header.length; i++) out[header[i] as string] = row[i] ?? "";
      onRow(out);
    }
    row = [];
    any = false;
  };

  return {
    push(chunk: string) {
      for (let i = 0; i < chunk.length; i++) {
        const ch = chunk[i] as string;
        if (quoted) {
          if (quoteSeen) {
            quoteSeen = false;
            if (ch === '"') {
              field += '"';
              continue;
            }
            quoted = false;
            // fall through: this character is outside the quotes
          } else if (ch === '"') {
            quoteSeen = true;
            continue;
          } else {
            field += ch;
            continue;
          }
        }
        if (ch === '"' && field === "") {
          quoted = true;
          any = true;
        } else if (ch === ",") {
          endField();
          any = true;
        } else if (ch === "\n") {
          endRow();
        } else if (ch !== "\r") {
          field += ch;
          any = true;
        }
      }
    },
    end() {
      if (quoteSeen) {
        quoted = false;
        quoteSeen = false;
      }
      if (any || field !== "" || row.length) endRow();
    },
  };
}

/** The longest a piece of text is kept. A statement D1 imports may be 100 KB
 *  at most, and a few rows carry essays. */
export const TEXT_MAX = 6000;

/** Text as the desk keeps it: one line, no control characters, capped. */
export function tidy(s: string | undefined, max = TEXT_MAX): string {
  const t = (s ?? "")
    // biome-ignore lint/suspicious/noControlCharactersInRegex: control characters are what is removed
    .replace(/[\u0000-\u001f\u007f\u2028\u2029]+/g, " ")
    .replace(/ {2,}/g, " ")
    .trim();
  return t.length > max ? `${t.slice(0, max - 1).trimEnd()}…` : t;
}

/** A dollar amount from the file's text ("100000000.0"), or null. */
export function amount(s: string | undefined): number | null {
  const t = (s ?? "").replace(/[$,\s]/g, "");
  if (!t) return null;
  const v = Number(t);
  return Number.isFinite(v) ? Math.round(v * 100) / 100 : null;
}

/** A date as YYYY-MM-DD, or "" where the file's text is not one. */
export function isoDate(s: string | undefined): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec((s ?? "").trim());
  return m ? `${m[1]}-${m[2]}-${m[3]}` : "";
}

/** The English half of a name the file gives in both languages
 *  ("Global Affairs Canada | Affaires mondiales Canada"). */
export function english(s: string | undefined): string {
  return tidy((s ?? "").split("|")[0], 300);
}

/** A place name as it is written, where the file shouts it ("TORONTO"). */
export function properCase(s: string): string {
  if (!s || s !== s.toUpperCase() || !/\p{L}{3}/u.test(s)) return s;
  return s
    .toLowerCase()
    .replace(/(^|[\s\-'’.(])(\p{L})/gu, (_m, lead: string, ch: string) => lead + ch.toUpperCase());
}

/** Where a recipient is: the city, then the province, or the country's code
 *  where it is not Canada. */
export function placeOf(r: { city: string; province: string; country: string }): string {
  return [properCase(r.city), r.province || (r.country && r.country !== "CA" ? r.country : "")]
    .filter(Boolean)
    .join(", ");
}

/** One version of an agreement, as read from one row. */
export interface Version
  extends Omit<GrantRecord, "amendments" | "firstValue" | "amended" | "history"> {
  amendment: number;
  amendmentDate: string;
}

export function versionOf(r: RawRow): Version {
  return {
    org: tidy(r.owner_org, 40),
    orgTitle: english(r.owner_org_title),
    ref: tidy(r.ref_number, 120),
    kind: tidy(r.agreement_type, 4).toUpperCase(),
    recipient: english(r.recipient_legal_name) || english(r.recipient_operating_name),
    recipientOp: english(r.recipient_operating_name),
    recipientType: tidy(r.recipient_type, 4).toUpperCase(),
    country: tidy(r.recipient_country, 4).toUpperCase(),
    province: tidy(r.recipient_province, 4).toUpperCase(),
    city: tidy(r.recipient_city, 80),
    program: tidy(r.prog_name_en, 300),
    title: tidy(r.agreement_title_en, 400),
    agreementNumber: tidy(r.agreement_number, 80),
    value: amount(r.agreement_value),
    start: isoDate(r.agreement_start_date),
    end: isoDate(r.agreement_end_date),
    description: tidy(r.description_en),
    results: tidy(r.expected_results_en),
    more: tidy(r.additional_information_en, 2000),
    amendment: Number.parseInt(r.amendment_number ?? "0", 10) || 0,
    amendmentDate: isoDate(r.amendment_date),
  };
}

/** An agreement's versions folded into one record: the latest amendment's
 *  fields, with the earlier values kept as its history. Departments differ in
 *  what an amendment's value means (most give the new total, a few the
 *  change), so the desk shows the latest value as filed and the history
 *  beside it. */
export function fold(versions: Version[]): GrantRecord {
  const v = [...versions].sort((a, b) => a.amendment - b.amendment);
  const last = v[v.length - 1] as Version;
  const first = v[0] as Version;
  const { amendment: _a, amendmentDate: _d, ...fields } = last;
  // A field an amendment left blank keeps what an earlier version said.
  const kept = { ...fields } as Record<string, unknown>;
  for (const key of Object.keys(kept)) {
    if (kept[key] === "" || kept[key] === null) {
      for (let i = v.length - 2; i >= 0; i--) {
        const earlier = (v[i] as unknown as Record<string, unknown>)[key];
        if (earlier !== "" && earlier !== null && earlier !== undefined) {
          kept[key] = earlier;
          break;
        }
      }
    }
  }
  return {
    ...(kept as unknown as typeof fields),
    amendments: v.length - 1,
    firstValue: v.length > 1 ? first.value : null,
    amended: last.amendmentDate,
    history: v.length > 1 ? v.map((x) => [x.amendment, x.amendmentDate, x.value]) : [],
  };
}

// ---- one agreement, counted once ------------------------------------------
//
// Most departments file an amendment as a NEW record, with a new reference
// number and the agreement's whole new amount. Left as they are, one $83.8
// million agreement that was updated ten times adds up to half a billion
// (found 2026-12-25: a settlement agency's $1.43 billion was 19 agreements).
// So records of one agreement are joined here, and the latest amount stands.

/** The departments that file only the change (an amendment of $500,000 is
 *  $500,000 more, and some are negative): their records add up as filed.
 *  Read off the whole file of 25 December 2026, department by department. */
export const FILES_THE_CHANGE = new Set(["isc-sac", "aandc-aadnc", "phac-aspc", "cannor", "wage"]);

/** Departments whose further records under one agreement are top-ups unless
 *  they carry an amendment number. */
const TOPS_UP = new Set(["pch"]);

/** Departments whose agreement numbers are never used twice, so a record with
 *  the same number is the same agreement whatever start date it was filed
 *  with (Immigration filed each update's own date until 2017). */
const ONE_NUMBER = new Set(["cic"]);
const neverReused = (r: GrantRecord): boolean =>
  ONE_NUMBER.has(r.org) && flat(r.agreementNumber).length >= 8;

/** Text departments write where an agreement has no number. */
const NO_NUMBER = /^(none( aucun)?|n a|na|nil|s o|batch report.*|0+)$/;

/** Under more names than this a number is not one agreement's. */
const NAMES_MAX = 4;

/** A record, and the amendment number it was last filed with. */
export interface Filed {
  record: GrantRecord;
  amendment: number;
}

const flat = (s: string): string =>
  s
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();

/** The year and quarter a record was filed for, from its reference number
 *  ("094-2024-2025-Q4-R213295001" is 20244), or 0. */
export function filedIn(ref: string): number {
  const m = /(20\d\d)(?:-(?:20)?\d\d)?-?\s*Q(?:rt)?\s*(\d)/i.exec(ref);
  return m ? Number(m[1]) * 10 + Number(m[2]) : 0;
}

/** What records of one agreement have in common, or "" for a record that
 *  stands by itself. By the agreement's number where there is one, otherwise
 *  by its programme, title and start. */
export function agreementKey(r: GrantRecord): string {
  const who = flat(r.recipient);
  if (!who || r.value === null || FILES_THE_CHANGE.has(r.org)) return "";
  const number = flat(r.agreementNumber);
  if (number && !NO_NUMBER.test(number)) return `n|${number}`;
  const title = flat(r.title);
  return title && r.start ? ["t", flat(r.program), title, who, r.start].join("|") : "";
}

/** Records that share a key, joined where they are versions of one agreement.
 *  Records that could be separate agreements stay apart: a different start, a
 *  recipient that is neither the same nor on an amendment, or two different
 *  amounts filed as the same version. */
export function joinVersions(group: Filed[]): GrantRecord[] {
  if (new Set(group.map((f) => flat(f.record.recipient))).size > NAMES_MAX) {
    const by = new Map<string, Filed[]>();
    for (const f of group) {
      const who = flat(f.record.recipient);
      by.set(who, [...(by.get(who) ?? []), f]);
    }
    return [...by.values()].flatMap(joinVersions);
  }
  const later = (f: Filed) => f.amendment > 0;
  const same = (x: GrantRecord, f: Filed): boolean => {
    const r = f.record;
    if (neverReused(r)) return true;
    const title = flat(x.title) === flat(r.title);
    if (x.start === r.start)
      return later(f) || x.value === r.value || (title && flat(x.recipient) === flat(r.recipient));
    return later(f) && !!r.end && x.end === r.end && title;
  };
  const runs: Filed[][] = [];
  for (const f of [...group].sort((a, b) => a.amendment - b.amendment)) {
    const run = runs.find((v) => v.some((x) => same(x.record, f)));
    if (run) run.push(f);
    else runs.push([f]);
  }
  return runs.flatMap(joinRun);
}

function joinRun(run: Filed[]): GrantRecord[] {
  const apart = run.map((f) => f.record);
  const first = apart[0];
  if (!first || run.length < 2) return apart;
  const sure = neverReused(first);
  const byNumber = new Set(run.map((f) => f.amendment)).size === run.length;
  if (!byNumber && TOPS_UP.has(first.org)) return apart;
  if (!first.agreementNumber && !run.some((f) => f.amendment > 0)) return apart;
  const v = [...run].sort(
    (a, b) =>
      (byNumber ? 0 : filedIn(a.record.ref) - filedIn(b.record.ref)) ||
      a.amendment - b.amendment ||
      a.record.start.localeCompare(b.record.start) ||
      a.record.ref.localeCompare(b.record.ref),
  );
  if (!sure) {
    const amounts = new Map<string, number | null>();
    for (const f of v) {
      const at = `${filedIn(f.record.ref)}/${f.amendment}`;
      if (amounts.has(at) && amounts.get(at) !== f.record.value) return apart;
      amounts.set(at, f.record.value);
    }
  }
  const last = (v[v.length - 1] as Filed).record;
  const history = v.flatMap(({ record: x, amendment }): GrantRecord["history"] =>
    x.history.length
      ? x.history.map(([n, d, a]) => [n, d, a, x.ref])
      : [[amendment, x.amended, x.value, x.ref]],
  );
  return [
    { ...last, amendments: history.length - 1, firstValue: history[0]?.[2] ?? null, history },
  ];
}

/** The other references a joined record was filed under. */
export const earlierRefs = (r: GrantRecord): string[] => [
  ...new Set(r.history.map((h) => h[3] ?? "").filter((x) => x && x !== r.ref)),
];

// ---- the database ----------------------------------------------------------

/** The two places a load can go. The desk reads the one `meta.slot` names;
 *  a refresh fills the other and then switches, so the desk never reads a
 *  half-loaded table. */
export type Slot = "a" | "b";
export const otherSlot = (s: Slot | null): Slot => (s === "a" ? "b" : "a");

export const COLUMNS = [
  "id",
  "org",
  "org_title",
  "ref",
  "kind",
  "recipient",
  "recipient_op",
  "recipient_type",
  "country",
  "province",
  "city",
  "program",
  "title",
  "agreement_number",
  "value",
  "start",
  "end",
  "description",
  "results",
  "more",
  "amendments",
  "first_value",
  "amended",
  "history",
] as const;

/** The statements that empty a slot and make its tables. */
export function schemaSql(slot: Slot): string[] {
  return [
    "CREATE TABLE IF NOT EXISTS meta (k TEXT PRIMARY KEY, v TEXT NOT NULL)",
    `DROP TABLE IF EXISTS gc_fts_${slot}`,
    `DROP TABLE IF EXISTS gc_orgs_${slot}`,
    `DROP TABLE IF EXISTS gc_${slot}`,
    `CREATE TABLE gc_${slot} (
  id INTEGER PRIMARY KEY,
  org TEXT NOT NULL,
  org_title TEXT NOT NULL,
  ref TEXT NOT NULL,
  kind TEXT NOT NULL,
  recipient TEXT NOT NULL,
  recipient_op TEXT NOT NULL,
  recipient_type TEXT NOT NULL,
  country TEXT NOT NULL,
  province TEXT NOT NULL,
  city TEXT NOT NULL,
  program TEXT NOT NULL,
  title TEXT NOT NULL,
  agreement_number TEXT NOT NULL,
  value REAL,
  start TEXT NOT NULL,
  "end" TEXT NOT NULL,
  description TEXT NOT NULL,
  results TEXT NOT NULL,
  more TEXT NOT NULL,
  amendments INTEGER NOT NULL,
  first_value REAL,
  amended TEXT NOT NULL,
  history TEXT NOT NULL
)`,
    `CREATE INDEX gc_${slot}_value ON gc_${slot} (value)`,
    `CREATE INDEX gc_${slot}_org_value ON gc_${slot} (org, value)`,
    `CREATE INDEX gc_${slot}_start ON gc_${slot} (start)`,
    `CREATE INDEX gc_${slot}_org_start ON gc_${slot} (org, start)`,
    `CREATE INDEX gc_${slot}_org_ref ON gc_${slot} (org, ref)`,
    `CREATE VIRTUAL TABLE gc_fts_${slot} USING fts5(recipient, title, program, description, content='', tokenize='unicode61 remove_diacritics 2')`,
    // The references an agreement was filed under before its latest one.
    `DROP TABLE IF EXISTS gc_refs_${slot}`,
    `CREATE TABLE gc_refs_${slot} (org TEXT NOT NULL, ref TEXT NOT NULL, now TEXT NOT NULL, PRIMARY KEY (org, ref)) WITHOUT ROWID`,
    `CREATE TABLE gc_orgs_${slot} (org TEXT PRIMARY KEY, title TEXT NOT NULL, n INTEGER NOT NULL, total REAL NOT NULL)`,
  ];
}

const q = (s: string) => `'${s.replace(/'/g, "''")}'`;
const num = (v: number | null) => (v === null ? "NULL" : String(v));

/** One record as a row of values for an INSERT. */
export function valuesSql(id: number, r: GrantRecord): string {
  return `(${[
    id,
    q(r.org),
    q(r.orgTitle),
    q(r.ref),
    q(r.kind),
    q(r.recipient),
    q(r.recipientOp),
    q(r.recipientType),
    q(r.country),
    q(r.province),
    q(r.city),
    q(r.program),
    q(r.title),
    q(r.agreementNumber),
    num(r.value),
    q(r.start),
    q(r.end),
    q(r.description),
    q(r.results),
    q(r.more),
    r.amendments,
    num(r.firstValue),
    q(r.amended),
    q(r.history.length ? JSON.stringify(r.history) : ""),
  ].join(",")})`;
}

/** The most one INSERT statement may weigh. D1 refuses a statement over
 *  100,000 bytes; this leaves room for multi-byte characters. */
export const STATEMENT_MAX = 60_000;

/** Collects rows into INSERT statements no longer than STATEMENT_MAX
 *  characters, and after each `ftsEvery` rows the statement that indexes
 *  them for search. `write` receives each finished statement. */
export function inserter(slot: Slot, write: (statement: string) => void, ftsEvery = 5000) {
  const head = `INSERT INTO gc_${slot} VALUES`;
  let rows: string[] = [];
  let refs: string[] = [];
  let size = head.length;
  let firstUnindexed = 1;
  let lastId = 0;
  const flushRefs = () => {
    if (refs.length) write(`INSERT OR IGNORE INTO gc_refs_${slot} VALUES${refs.join(",")}`);
    refs = [];
  };
  const flush = () => {
    if (!rows.length) return;
    write(`${head}${rows.join(",")}`);
    rows = [];
    size = head.length;
  };
  const index = () => {
    if (lastId < firstUnindexed) return;
    flush();
    write(
      `INSERT INTO gc_fts_${slot} (rowid, recipient, title, program, description) SELECT id, recipient || ' ' || recipient_op, title, program, description FROM gc_${slot} WHERE id BETWEEN ${firstUnindexed} AND ${lastId}`,
    );
    firstUnindexed = lastId + 1;
  };
  return {
    add(id: number, r: GrantRecord) {
      const v = valuesSql(id, r);
      if (rows.length && size + v.length + 1 > STATEMENT_MAX) flush();
      rows.push(v);
      size += v.length + 1;
      lastId = id;
      for (const ref of earlierRefs(r)) refs.push(`(${q(r.org)},${q(ref)},${q(r.ref)})`);
      if (refs.length >= 200) flushRefs();
      if (lastId - firstUnindexed + 1 >= ftsEvery) index();
    },
    /** Flush what is held and index it: call at the end of a file. */
    end() {
      index();
      flushRefs();
    },
  };
}

/** The statements that finish a load: the departments' counts, then the
 *  switch to this slot, then the other slot's tables dropped. */
export function finishSql(
  slot: Slot,
  info: { rows: number; loaded: string; sourceRows: number },
): string[] {
  const other = otherSlot(slot);
  const meta = (k: string, v: string) =>
    `INSERT INTO meta (k, v) VALUES (${q(k)}, ${q(v)}) ON CONFLICT (k) DO UPDATE SET v = excluded.v`;
  return [
    `INSERT INTO gc_orgs_${slot} (org, title, n, total) SELECT org, MAX(org_title), COUNT(*), COALESCE(SUM(value), 0) FROM gc_${slot} GROUP BY org`,
    meta("rows", String(info.rows)),
    meta("source_rows", String(info.sourceRows)),
    meta("loaded", info.loaded),
    meta("slot", slot),
    `DROP TABLE IF EXISTS gc_fts_${other}`,
    `DROP TABLE IF EXISTS gc_orgs_${other}`,
    `DROP TABLE IF EXISTS gc_refs_${other}`,
    `DROP TABLE IF EXISTS gc_${other}`,
  ];
}
