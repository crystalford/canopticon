// Federal money that went to organizations nobody named in Question Period
// (2026-12-25, the author, after seeing the list run: "Okay", on building the
// page from the names checked by hand, the numbered companies first).
//
// Who is on the list, what each is and every name it could be said by were
// checked by hand; docs/areas/records-desk.md says how a name is added. The
// amounts and the counts are read from the two databases each day, so a name
// the House says moves itself to the second list.

import type { Env } from "../env";
import { saidInHouse } from "../story/find";
import { kept } from "./open";
import { type Loaded, loaded } from "./store";
import { timesSaid } from "./unsaid";

export interface Checked {
  name: string;
  /** What it is, in a sentence. */
  what: string;
  /** The recipient as the government's file spells it, every spelling. */
  filed: string[];
  /** Every name it could be said by. */
  said: string[];
  /** The number the file gives in place of a name. */
  number?: string;
}

export interface Group {
  id: string;
  title: string;
  dek: string;
  /** What the House did say that comes near, and the sentence for it. */
  near?: { words: string[]; line: (times: string) => string };
  names: Checked[];
}

/** The first day of Question Period in the copy of Hansard searched here. */
export const FROM = "2015-12-03";

export const GROUPS: Group[] = [
  {
    id: "numbers",
    title: "Filed under a number",
    dek: "In the government's file, some or all of the money to these three is under a number instead of a name.",
    near: {
      words: ["numbered company"],
      line: (t) => `The words “numbered company” came up in Question Period ${t}.`,
    },
    names: [
      {
        name: "Digital Research Alliance of Canada",
        what: "Runs the computing and data services that university researchers use.",
        filed: ["Digital Research Alliance of Canada", "11593765 Canada Association"],
        said: [
          "Digital Research Alliance",
          "New Digital Research Infrastructure Organization",
          "11593765",
        ],
        number: "11593765 Canada Association",
      },
      {
        name: "Digital Supercluster",
        what: "The digital technology group among the five superclusters Ottawa picked in 2018.",
        filed: ["10793574 Canada Association"],
        said: ["Digital Supercluster", "Digital Technology Supercluster", "10793574"],
        number: "10793574 Canada Association",
      },
      {
        name: "Strix",
        what: "Runs the Initiative for Sustainable Aviation Technology, a fund that pays aerospace companies to develop cleaner aircraft. The file gives no name for it, only the number it had before it was called Strix.",
        filed: ["14751311 Canada Centre"],
        said: ["Strix", "Initiative for Sustainable Aviation Technology", "INSAT", "14751311"],
        number: "14751311 Canada Centre",
      },
    ],
  },
  {
    id: "research",
    title: "Research and industry",
    dek: "A national laboratory and two more of the superclusters.",
    near: {
      words: ["supercluster"],
      line: (t) => `Superclusters in general came up ${t}.`,
    },
    names: [
      {
        name: "TRIUMF",
        what: "Canada's particle physics laboratory, in Vancouver.",
        filed: ["TRIUMF", "TRIUMF Inc."],
        said: ["TRIUMF"],
      },
      {
        name: "Next Generation Manufacturing Canada",
        what: "The manufacturing supercluster, known as NGen.",
        filed: ["Next Generation Manufacturing Canada"],
        said: ["Next Generation Manufacturing", "NGen", "advanced manufacturing supercluster"],
      },
      {
        name: "Canada's Ocean Supercluster",
        what: "The supercluster for ocean industries.",
        filed: ["Canada's Ocean Supercluster"],
        said: ["Ocean Supercluster"],
      },
    ],
  },
  {
    id: "newcomers",
    title: "Settling newcomers",
    dek: "Agencies that house newcomers when they arrive, teach the language and help them find work.",
    near: {
      words: ["settlement agency", "settlement organization"],
      line: (t) => `Settlement agencies in general came up ${t}.`,
    },
    names: [
      {
        name: "Immigrant Services Society of B.C.",
        what: "Runs settlement services in British Columbia.",
        filed: [
          "The Immigrant Services Society of British Columbia",
          "Immigrant Services Society of BC (ISSofBC)",
          "Immigrant Services Society of BC",
        ],
        said: ["Immigrant Services Society", "ISSofBC", "ISSBC"],
      },
      {
        name: "Calgary Catholic Immigration Society",
        what: "Runs settlement services in southern Alberta.",
        filed: [
          "Calgary Catholic Immigration Society",
          "Calgary Catholic Immigration Society (CCIS)",
        ],
        said: ["Calgary Catholic Immigration", "Catholic Immigration Society"],
      },
      {
        name: "Polycultural Immigrant and Community Services",
        what: "Runs settlement services in the Toronto area, and the reception service at Pearson airport.",
        filed: [
          "Polycultural Immigrant and Community Services",
          "Polycultural Immigrant & Community Services",
        ],
        said: ["Polycultural"],
      },
      {
        name: "Immigrant Services Association of Nova Scotia",
        what: "Runs settlement services in Nova Scotia.",
        filed: [
          "Immigrant Services Association of Nova Scotia",
          "ISANS.Immigrant Services Association of Nova Scotia",
          "ISANS. Immigrant Services Association of Nova Scotia",
          "Immigrant Services Association of Nova Scotia (ISANS)",
        ],
        said: ["Immigrant Services Association", "ISANS"],
      },
      {
        name: "COSTI Immigrant Services",
        what: "Runs settlement services in the Toronto area.",
        filed: ["COSTI Immigrant Services"],
        said: ["COSTI"],
      },
    ],
  },
  {
    id: "placements",
    title: "Student placements and job training",
    dek: "Groups Ottawa funds to place students with employers or to retrain workers.",
    near: {
      words: ["work integrated learning"],
      line: (t) =>
        `Work-integrated learning, the program behind most of the placements, came up ${t}.`,
    },
    names: [
      {
        name: "Colleges and Institutes Canada",
        what: "The national association of colleges. It also runs projects abroad.",
        filed: [
          "Colleges and Institutes Canada",
          "Colleges and Institutes CanadaCollèges et instituts Canada",
          "Colleges and Institutes Canada (previously named ACCC)",
        ],
        said: ["Colleges and Institutes Canada", "CICan"],
      },
      {
        name: "ECO Canada",
        what: "Placements and training for environmental jobs.",
        filed: [
          "Environmental Careers Organization of Canada",
          "Environmental Careers Organization of Canada (ECO Canada)",
          "Environmental Careers Organization",
          "Environmental Careers Organization Canada",
          "ECO Canada (Environmental Careers Organization)",
        ],
        said: ["ECO Canada", "Environmental Careers Organization"],
      },
      {
        name: "Information and Communications Technology Council",
        what: "Placements and training for digital jobs.",
        filed: [
          "Information and Communications Technology Council (ICTC) of Canada Inc.",
          "Information and Communications Technology Council (ICTC) of Canada",
          "Information and Communications Technology Council of Canada",
          "Information and Communications Technology Council of Canada Inc.",
          "Conseil des Technologies de l'Information et des Communications (CTIC) du Canada Inc.",
        ],
        said: ["Information and Communications Technology Council", "ICTC"],
      },
      {
        name: "Technation",
        what: "The technology industry's association. Its program is called Career Ready.",
        filed: ["Technation Canada"],
        said: ["Technation", "Information Technology Association of Canada"],
      },
      {
        name: "Palette Skills",
        what: "Retrains workers for industries that are short of them.",
        filed: ["Palette Skills Inc.", "Palette Skills Incorporated", "Palette Inc."],
        said: ["Palette Skills", "Palette Inc"],
      },
      {
        name: "BioTalent Canada",
        what: "Placements and training for biotechnology jobs.",
        filed: ["BioTalent Canada", "BioTalent Canada Inc."],
        said: ["BioTalent"],
      },
    ],
  },
  {
    id: "contractors",
    title: "Running programs for Ottawa",
    dek: "Firms and foundations that deliver a federal program or pass its money on.",
    near: {
      words: ["social finance fund"],
      line: (t) => `The Social Finance Fund itself came up ${t}.`,
    },
    names: [
      {
        name: "Cowater International",
        what: "A consulting firm that runs Canadian aid projects abroad.",
        filed: [
          "Cowater International Inc.",
          "Consortium Cowater International Inc. & The Institute of Public Administration of Canada",
          "CowaterSogema International Inc.",
          "CowaterSogema International Inc-",
        ],
        said: ["Cowater", "CowaterSogema"],
      },
      {
        name: "Calgary Homeless Foundation",
        what: "Passes on federal homelessness money in Calgary.",
        filed: ["Calgary Homeless Foundation"],
        said: ["Calgary Homeless Foundation"],
      },
      {
        name: "Alinea International",
        what: "A consulting firm that runs Canadian aid projects abroad.",
        filed: ["Alinea International Ltd"],
        said: ["Alinea"],
      },
      {
        name: "Boann Social Impact",
        what: "Invests part of Ottawa's Social Finance Fund.",
        filed: ["Boann Social Impact L.P."],
        said: ["Boann"],
      },
      {
        name: "Realize Capital Partners",
        what: "Invests part of Ottawa's Social Finance Fund.",
        filed: ["Realize Capital Partners Investco Inc.", "Realize Capital Partners Inc."],
        said: ["Realize Capital"],
      },
      {
        name: "IMT",
        what: "Makes the bodies of artillery shells. Nearly all of the amount is one agreement from March 2026.",
        filed: ["IMT Partnership"],
        said: ["IMT"],
      },
    ],
  },
];

export interface Counted extends Checked {
  total: number;
  n: number;
  first: string;
  last: string;
  /** How much of it is filed under the number. */
  underNumber: number;
  /** Times named in Question Period, and the newest. Null: not counted. */
  times: number | null;
  latest?: { day: string; name: string };
}

export interface NeverNamed {
  loaded: string;
  /** The last sitting searched. */
  to: string;
  groups: Array<Omit<Group, "names" | "near"> & { near: string; names: Counted[] }>;
  /** Names on the list that the House has said, however few times. */
  named: Counted[];
  total: number;
  count: number;
}

const timesWord = (n: number) => (n === 1 ? "once" : n === 2 ? "twice" : `${n} times`);
const phrase = (s: string) => (s.normalize("NFKC").match(/[\p{L}\p{N}]+/gu) ?? []).join(" ");

interface Sum {
  who: string;
  total: number;
  n: number;
  first: string;
  last: string;
}

/** What the file holds for every spelling on the list, in one read. */
async function sums(env: Env, at: Loaded): Promise<Map<string, Sum>> {
  if (!env.RECORDS) return new Map();
  const spellings = [...new Set(GROUPS.flatMap((g) => g.names.flatMap((c) => c.filed)))];
  const { results } = await env.RECORDS.prepare(
    `SELECT lower(recipient) AS who, COALESCE(SUM(value), 0) AS total, COUNT(*) AS n, MIN(start) AS first, MAX(start) AS last
       FROM gc_${at.slot}
      WHERE id IN (SELECT rowid FROM gc_fts_${at.slot} WHERE gc_fts_${at.slot} MATCH ?) AND start >= ?
      GROUP BY lower(recipient)`,
  )
    .bind(`{recipient} : (${spellings.map((s) => `"${phrase(s)}"`).join(" OR ")})`, FROM)
    .all<Sum>();
  return new Map(results.map((r) => [r.who, r]));
}

/** SQLite's lower() changes A to Z only. */
const lower = (s: string) => s.replace(/[A-Z]/g, (c) => c.toLowerCase());

export async function countNames(env: Env, at: Loaded): Promise<NeverNamed> {
  const [file, span] = await Promise.all([
    sums(env, at),
    env.DB.prepare("SELECT MAX(day) AS last FROM hansard_sittings").first<{ last: string }>(),
  ]);
  const count = async (c: Checked): Promise<Counted | null> => {
    const rows = c.filed.flatMap((f) => file.get(lower(f)) ?? []);
    if (!rows.length) return null;
    const times = await timesSaid(env, c.said.map(phrase));
    const top = times
      ? (
          await saidInHouse(
            env,
            c.said.map((name) => ({ name })),
            "",
            1,
          )
        ).rows[0]
      : undefined;
    return {
      ...c,
      total: rows.reduce((t, r) => t + r.total, 0),
      n: rows.reduce((t, r) => t + r.n, 0),
      first: rows.map((r) => r.first).sort()[0] ?? "",
      last:
        rows
          .map((r) => r.last)
          .sort()
          .at(-1) ?? "",
      underNumber: c.number ? (file.get(lower(c.number))?.total ?? 0) : 0,
      times,
      ...(top ? { latest: { day: top.day, name: top.name } } : {}),
    };
  };
  const by = (a: Counted, b: Counted) => b.total - a.total;
  const groups = await Promise.all(
    GROUPS.map(async ({ near, ...g }) => {
      const [names, t] = await Promise.all([
        Promise.all(g.names.map(count)),
        near ? timesSaid(env, near.words) : 0,
      ]);
      return {
        ...g,
        near: near && t ? near.line(timesWord(t)) : "",
        names: names.filter((x): x is Counted => !!x).sort(by),
      };
    }),
  );
  const named = groups.flatMap((g) => g.names.filter((x) => x.times)).sort(by);
  const left = groups
    .map((g) => ({ ...g, names: g.names.filter((x) => !x.times) }))
    .filter((g) => g.names.length);
  const all = left.flatMap((g) => g.names);
  return {
    loaded: at.loaded,
    to: span?.last ?? "",
    groups: left,
    named,
    total: all.reduce((t, x) => t + x.total, 0),
    count: all.length,
  };
}

/** Changes when the list is edited, so an edit shows at once. */
const EDITION = [...JSON.stringify(GROUPS)]
  .reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7)
  .toString(36);

/** The list, counted once a day. Null while the file is being loaded. */
export async function neverNamed(env: Env, today: string): Promise<NeverNamed | null> {
  const at = await loaded(env);
  if (!at) return null;
  return kept(`never-named/${at.loaded}-${at.slot}-${today}-${EDITION}`, () => countNames(env, at));
}
