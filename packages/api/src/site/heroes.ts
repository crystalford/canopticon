// The front page's hero (2026-12-24): an archive photograph with two short
// sentences over it, one pair a day in this order. The words and the pairs are
// the author's choice; the order keeps the "So do we" lines days apart, and
// no photograph is used twice. Served as HTML, so it needs no script. The pictures
// are content/brand/files/hero-<photo>.webp and hero-<photo>-phone.webp,
// copied to storage on deploy and served at /hero/<file>.

export type HeroPhoto = {
  /** What a caption says: who, where, when, which archive, which licence. */
  credit: string;
  /** The archive's own page for the photograph. */
  href: string;
  /** What is in it, for someone who cannot see it. */
  alt: string;
  /** Which part stays in view on a wide screen (CSS object-position). */
  at: string;
};

const LOC = (id: string) => `https://www.loc.gov/item/${id}/`;
const LAC = (id: string) => `https://www.flickr.com/photos/lac-bac/${id}/`;
// Library and Archives Canada publishes these eleven under CC BY 2.0, which
// asks for the name, the licence and a note that the picture was changed.
const BY = "Library and Archives Canada, CC BY 2.0, cropped";

export const HERO_PHOTOS = {
  eclipse: {
    credit: "Eugène Atget, Paris, 1911. Library of Congress",
    href: LOC("90707282"),
    alt: "A crowd on a Paris street looking up at an eclipse, hands to their eyes",
    at: "50% 78%",
  },
  gas: {
    credit: "Gas mask drill, Fort Bragg, 1942. Library of Congress",
    href: LOC("2017828768"),
    alt: "Soldiers in a field pulling on gas masks",
    at: "50% 42%",
  },
  cards: {
    credit: "Card Division, about 1900. Library of Congress",
    href: LOC("97513719"),
    alt: "Clerks among long tables covered in catalogue cards",
    at: "50% 45%",
  },
  fog: {
    credit: "Jack Delano, New Bedford, 1941. Library of Congress",
    href: LOC("2017793288"),
    alt: "An empty street at night in fog",
    at: "50% 32%",
  },
  class: {
    credit: "Police identification class, France, 1910. Library of Congress",
    href: LOC("2014689556"),
    alt: "Policemen in a classroom studying a wall of faces",
    at: "50% 40%",
  },
  switchboard: {
    credit: "Long distance switchboard, about 1900. Library of Congress",
    href: LOC("2017651466"),
    alt: "Telephone operators at a switchboard, seen from behind",
    at: "50% 26%",
  },
  ball: {
    credit: `Otto John Eaton, Toronto, 1938. ${BY}`,
    href: LAC("53773701054"),
    alt: "A photographer and his garden reflected in a mirrored ball",
    at: "50% 40%",
  },
  studio: {
    credit: `Gar Lunney, CBC studio, 1954. ${BY}`,
    href: LAC("12657101123"),
    alt: "A television studio from above, lamps over a man at a blackboard",
    at: "50% 45%",
  },
  ballots: {
    credit: `Frank Royal, election supplies, Ottawa, 1952. ${BY}`,
    href: LAC("50038088966"),
    alt: "A man at a table between shelves and stacks of election papers",
    at: "50% 45%",
  },
  telescope: {
    credit: `Dominion Astrophysical Observatory, Victoria. ${BY}`,
    href: LAC("46720460915"),
    alt: "A large telescope inside an observatory dome",
    at: "50% 30%",
  },
  camera: {
    credit: `Associated Screen News, Roy Tash and Lord Tweedsmuir. ${BY}`,
    href: LAC("48909834033"),
    alt: "Two men either side of a film camera, one looking through it",
    at: "50% 26%",
  },
  television: {
    credit: `Richard Harrington, Saskatchewan, 1956. ${BY}`,
    href: LAC("12657103813"),
    alt: "A family in a living room watching television",
    at: "50% 42%",
  },
  microscope: {
    credit: `Alberta Research Council, Edmonton, 1959. ${BY}`,
    href: LAC("46720462395"),
    alt: "A woman looking into a microscope",
    at: "50% 22%",
  },
  beacon: {
    credit: `Radio beacon station, Lethbridge, about 1932. ${BY}`,
    href: LAC("38766480921"),
    alt: "A radio station alone in a snow-covered plain, from the air",
    at: "50% 4%",
  },
  survey: {
    credit: `Topographic survey camera. ${BY}`,
    href: LAC("48910635232"),
    alt: "A surveyor's camera and its metal case, opened out",
    at: "50% 62%",
  },
  time: {
    credit: `Gar Lunney, the exact time by telephone, Ottawa, 1959. ${BY}`,
    href: LAC("51592242563"),
    alt: "A woman on a telephone beside a wall of equipment and two clocks",
    at: "50% 24%",
  },
  // Colour, from the Library of Congress's wartime transparencies
  // (2026-12-24, the author: the hero "does not only have to be black and
  // white"). They take the second showing of a photograph that was used
  // twice, and the two lines that were waiting for one.
  model: {
    credit: "Marjory Collins, New York, 1943. Library of Congress",
    href: LOC("2017878859"),
    alt: "Three people bent close over a model landscape, one painting it with a fine brush",
    at: "45% 40%",
  },
  office: {
    credit: "Jack Delano, Chicago, 1942. Library of Congress",
    href: LOC("2017878005"),
    alt: "A dim railway office, a clock on the wall above a man at a desk",
    at: "50% 40%",
  },
  dials: {
    credit: "Jack Delano, Chicago, 1942. Library of Congress",
    href: LOC("2017877996"),
    alt: "A white laboratory instrument with four dials and two glass beakers",
    at: "50% 40%",
  },
  visor: {
    credit: "Alfred T. Palmer, Fort Knox, 1942. Library of Congress",
    href: LOC("2017878422"),
    alt: "A face in goggles looking out through the hatch of a tank",
    at: "60% 35%",
  },
  sighting: {
    credit: "Alfred T. Palmer, Fort Story, 1942. Library of Congress",
    href: LOC("2017878387"),
    alt: "Three soldiers on a beach, one looking through an instrument on a tripod",
    at: "50% 40%",
  },
  teletype: {
    credit: "Jack Delano, Chicago, 1942. Library of Congress",
    href: LOC("2017878009"),
    alt: "A man in a hat holding up a printed sheet over a desk of papers",
    at: "50% 35%",
  },
  trails: {
    credit: "Jack Delano, Los Angeles, 1943. Library of Congress",
    href: LOC("2017878087"),
    alt: "Streaks of light left by moving trains in a dark rail yard",
    at: "50% 45%",
  },
  wrench: {
    credit: "Alfred T. Palmer, Watts Bar Dam, 1942. Library of Congress",
    href: LOC("2017878460"),
    alt: "A worker in a hard hat heaving on a long wrench over a steel machine",
    at: "55% 35%",
  },
} satisfies Record<string, HeroPhoto>;

export type Hero = { photo: keyof typeof HERO_PHOTOS; line: string; then: string };

const h = (photo: Hero["photo"], line: string, then: string): Hero => ({ photo, line, then });

export const HEROES: Hero[] = [
  h("eclipse", "What surrounds you is the hardest thing to see.", "Look anyway."),
  h("camera", "They have cameras everywhere.", "So do we."),
  h("ball", "You were born in the middle of it.", "Stay until your eyes adjust."),
  h("fog", "The oldest walls look like weather.", "Someone built the room you think in."),
  h("cards", "They have a database.", "So do we."),
  h("studio", "Whoever holds the lamp stands in the dark.", "Walk toward it."),
  h("class", "They learned your face.", "Learn theirs."),
  h("time", "They have artificial intelligence.", "So do we."),
  h("gas", "No one questions the air.", "Check it."),
  h("television", "The feed is reading you.", "Read it back."),
  h("telescope", "An instrument for seeing what you live inside.", "Point it at anything."),
  h("visor", "They have facial recognition.", "So do we."),
  h("microscope", "Small print is still print.", "Get closer."),
  h("switchboard", "Someone was always listening.", "Listen back."),
  h("office", "Someone is telling you what time it is.", "Check the clock."),
  h("teletype", "They kept a file on you.", "Keep one on them."),
  h("survey", "Every map leaves something out.", "Go there."),
  h("model", "You trained the model.", "Ask what it learned."),
  h("beacon", "The signal comes from somewhere.", "Trace it."),
  h("sighting", "The camera was always pointed at you.", "Pick it up."),
  h("dials", "Your television may be listening.", "Read the manual."),
  h("trails", "Everything leaves a mark.", "Dust for it."),
  h("ballots", "It was written down.", "It was waiting."),
  h("wrench", "The machine was built to test you.", "Test it."),
];

/** The first pair shows on this day, Ottawa time; one a day after it. */
const FIRST_DAY = "2026-12-24";

/** Today's pair. It changes at midnight in Ottawa. */
export function heroFor(now = new Date()): Hero {
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Toronto" }).format(now);
  const n = Math.round((Date.parse(day) - Date.parse(FIRST_DAY)) / 86_400_000);
  return HEROES[((n % HEROES.length) + HEROES.length) % HEROES.length] as Hero;
}

/** ?hero=1 to the end shows one pair, to look at; anything else is today's. */
export function heroAsked(q: string | undefined): Hero {
  return HEROES[Number(q) - 1] ?? heroFor();
}

/** The numbers of the pairs either side of this one, for the arrows. It goes
 *  round: before the first is the last. */
export function heroNear(hero: Hero): { before: number; after: number } {
  const i = HEROES.indexOf(hero);
  const n = HEROES.length;
  return { before: ((i - 1 + n) % n) + 1, after: ((i + 1) % n) + 1 };
}

/** The stored file for /hero/<name>, or null for a name that is not one. */
export function heroFile(name: string): string | null {
  const m = /^([a-z]+)(-phone)?\.webp$/.exec(name);
  return m && Object.hasOwn(HERO_PHOTOS, m[1] as string) ? `brand/hero-${name}` : null;
}
