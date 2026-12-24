// The photographs on pieces (2026-12-24, the author: a news site or a magazine
// "wouldn't have these graphics as the thumbnail"). A news or research piece
// shows the thing it is about; a theory, method or essay may take an archive
// photograph. The drawn cover stays inside the piece, where its number is.
//
// Adding one: photo-<name>.webp (1600 wide), photo-<name>-s.webp (800) and
// photo-<name>-c.jpg (1200 by 630, for the link preview) in
// content/brand/files, and an entry here. Open the photograph's own page first
// and copy its author and licence from there. `shows` says what is pictured and
// when, so an old or stand-in picture is never passed off as the event.

import { HERO_PHOTOS } from "./heroes";
import { esc } from "./layout";

export type Photo = {
  name: string;
  alt: string;
  /** What is pictured, under the photograph on the piece's own page. */
  shows: string;
  by: string;
  licence: string;
  licenceUrl?: string;
  /** The photograph's own page. */
  href: string;
  /** Which part stays in view when it is cropped (object-position). */
  at: string;
  /** The one plain sentence on the card. */
  line: string;
};

const PHOTOS: Record<string, Photo> = {
  "/articles/canadas-climate-loans-and-the-grants-record": {
    name: "malawi-field",
    alt: "A farmer bent over a hoe in a ploughed field, the low sun behind him",
    shows:
      "A farmer prepares his field near Lilongwe, Malawi, November 2009. The largest of the four deals is with a United Nations fund for small farmers; this field is not one of its projects.",
    by: "Stephen Morrison/AusAID",
    licence: "CC BY 2.0",
    licenceUrl: "https://creativecommons.org/licenses/by/2.0",
    href: "https://commons.wikimedia.org/wiki/File:Africa_Food_Security_15_(10665294293).jpg",
    at: "60% 12%",
    line: "The public grants record does not mention repayment for any of the four.",
  },
  "/articles/canada-world-bank-climate-fund-loans": {
    name: "world-bank",
    alt: "The World Bank headquarters in Washington against a deep blue sky",
    shows: "The World Bank’s headquarters in Washington.",
    by: "Carol M. Highsmith, Library of Congress",
    licence: "no known restrictions",
    href: "https://commons.wikimedia.org/wiki/File:World_Bank_headquarters_building,_Washington,_D.C_LCCN2011633462.tif",
    at: "50% 40%",
    line: "$170 million of it is for loans, and Canada is paid back as they are repaid.",
  },
  "/proposals/your-tax-line-by-line": {
    name: "toronto-night",
    alt: "Toronto at night from an airplane, its streets lit to the horizon",
    shows: "Toronto from the air at night, November 2024.",
    by: "Joli Rumi",
    licence: "CC BY-SA 4.0",
    licenceUrl: "https://creativecommons.org/licenses/by-sa/4.0",
    href: "https://commons.wikimedia.org/wiki/File:Night_view_of_Toronto_city_from_a_flight2.jpg",
    at: "60% 50%",
    line: "One page showing every program your tax paid for, from Ottawa, Ontario and your city.",
  },
  "/articles/global-affairs-program-list": {
    name: "pearson",
    alt: "The Lester B. Pearson Building above autumn trees on the river in Ottawa",
    shows: "The Lester B. Pearson Building in Ottawa, where Global Affairs Canada works.",
    by: "Óðinn",
    licence: "CC BY-SA 2.5 CA",
    licenceUrl: "https://creativecommons.org/licenses/by-sa/2.5/ca/deed.en",
    href: "https://commons.wikimedia.org/wiki/File:Lester_B._Pearson_Building.JPG",
    at: "50% 40%",
    line: "It went from 43 programs to 8 in one year.",
  },
  "/articles/india-trade-deals-and-mobility": {
    name: "ottawa-welcome",
    alt: "Narendra Modi and Mark Carney standing before a row of Indian and Canadian flags, facing a guard in red uniform",
    shows:
      "Narendra Modi, centre, and Mark Carney, right, at a welcome ceremony in Ottawa, 12 December 2026.",
    by: "Prime Minister’s Office, India",
    licence: "GODL-India",
    licenceUrl: "https://data.gov.in/sites/default/files/Gazette_Notification_OGDL.pdf",
    href: "https://commons.wikimedia.org/wiki/File:The_Prime_Minister_of_Bharat,_Shri_Narendra_Damodardas_Modi_receives_a_ceremonial_welcome_at_Sir_John_A._Macdonald_Building,_in_Ottawa,_Canada_on_December_12,_2026.jpg",
    at: "70% 8%",
    line: "All eight trade deals India has made since 2022 have terms on it.",
  },
  "/articles/crime-in-question-period-december-2026": {
    name: "commons",
    alt: "The empty House of Commons chamber in the West Block, in Ottawa",
    shows: "The House of Commons chamber in the West Block, September 2023.",
    by: "Takipoint123",
    licence: "CC BY-SA 4.0",
    licenceUrl: "https://creativecommons.org/licenses/by-sa/4.0",
    href: "https://commons.wikimedia.org/wiki/File:House_of_Commons_at_West_Block.jpg",
    at: "50% 78%",
    line: "The opposition asked 30 questions. This checks what both sides said.",
  },
  "/articles/canadas-foreign-spy-service": {
    name: "csis",
    alt: "The CSIS headquarters in Ottawa at dusk, with a Canadian flag",
    shows:
      "The headquarters of the Canadian Security Intelligence Service in Ottawa, November 2022.",
    by: "Poopalstoopal",
    licence: "CC BY-SA 4.0",
    licenceUrl: "https://creativecommons.org/licenses/by-sa/4.0",
    href: "https://commons.wikimedia.org/wiki/File:CSIS_HQ.jpg",
    at: "50% 40%",
    line: "Carney says the officers are ready. The law that lets them work abroad comes next year.",
  },
  "/articles/bank-of-canada-mandate-and-the-december-decision": {
    name: "bank-of-canada",
    alt: "The Bank of Canada’s stone building in Ottawa between two glass towers",
    shows: "The Bank of Canada in Ottawa, May 2009.",
    by: "Taxiarchos228",
    licence: "CC BY-SA 3.0",
    licenceUrl: "https://creativecommons.org/licenses/by-sa/3.0/",
    href: "https://commons.wikimedia.org/wiki/File:Ottawa_-_ON_-_Bank_of_Canada.jpg",
    at: "50% 30%",
    line: "Whether that is high depends on the inflation figure. Pay has trailed prices since July.",
  },
  "/articles/ontarios-payments-to-car-and-battery-makers": {
    name: "windsor-1990",
    alt: "Workers in blue coats around the bare metal body of a minivan on an assembly line",
    shows: "Minivans on the line at the Windsor Assembly Plant, 1990.",
    by: "Lawrence Monkhouse",
    licence: "CC BY-SA 4.0",
    licenceUrl: "https://creativecommons.org/licenses/by-sa/4.0",
    href: "https://commons.wikimedia.org/wiki/File:Windsor_Car_Assembly_Plant_about_1990.jpg",
    at: "50% 40%",
    line: "About half of what one ministry has paid out since 2022.",
  },
  "/articles/car-deals-ottawa-and-ontario-split": {
    name: "oakville",
    alt: "Ford’s plant in Oakville under a cloudy sky, with the Ford and Lincoln names on its wall",
    shows: "Ford’s assembly plant in Oakville, September 2016.",
    by: "Ken Lund",
    licence: "CC BY-SA 2.0",
    licenceUrl: "https://creativecommons.org/licenses/by-sa/2.0",
    href: "https://commons.wikimedia.org/wiki/File:Ford_Oakville_Assembly_Plant,_Oakville,_Ontario_(29358646733).jpg",
    at: "70% 40%",
    line: "Ottawa pays its half years before Ontario does.",
  },
  "/articles/which-open-questions-get-answered": {
    name: "microscope",
    alt: "A microscope’s eyepieces, close up",
    shows: "A microscope’s eyepieces.",
    by: "Shixart1985",
    licence: "CC BY 2.0",
    licenceUrl: "https://creativecommons.org/licenses/by/2.0",
    href: "https://commons.wikimedia.org/wiki/File:Close-up_of_the_ocular_lenses_of_a_microscope_with_a_blurry_background.jpg",
    at: "50% 50%",
    line: "Half of the questions about a drug have been answered, and about one in ten of the rest.",
  },
  "/articles/roshel-and-the-brampton-plant": {
    name: "roshel",
    alt: "A grey Roshel Senator armoured vehicle on a flatbed",
    shows: "A Roshel Senator built for police in Brazil, August 2026.",
    by: "Fcinq889",
    licence: "CC BY 4.0",
    licenceUrl: "https://creativecommons.org/licenses/by/4.0",
    href: "https://commons.wikimedia.org/wiki/File:Roshel_senator_armoured_vehicule_02.jpg",
    at: "50% 35%",
    line: "Ottawa is fighting the sale of the plant to a company it buys from.",
  },
  "/methods/zoom-a-piece-out": {
    name: "telescope",
    alt: HERO_PHOTOS.telescope.alt,
    shows: "The telescope of the Dominion Astrophysical Observatory in Victoria.",
    by: "Library and Archives Canada",
    licence: "CC BY 2.0",
    licenceUrl: "https://creativecommons.org/licenses/by/2.0",
    href: HERO_PHOTOS.telescope.href,
    at: "50% 30%",
    line: "When a piece leaves you wanting the bigger picture, write the next one a level out.",
  },
};

export const photoFor = (route: string): Photo | null =>
  Object.hasOwn(PHOTOS, route) ? (PHOTOS[route] as Photo) : null;

export const photoRoutes = (): string[] => Object.keys(PHOTOS);

/** The picture itself, at the size the screen needs. */
export function photoImg(p: Photo, sizes: string, first = false): string {
  return `<img src="/photo/${p.name}.webp" srcset="/photo/${p.name}-s.webp 800w, /photo/${p.name}.webp 1600w" sizes="${sizes}" alt="${esc(p.alt)}" style="object-position:${p.at}" ${first ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async" />`;
}

/** On the piece's own page: the photograph, what it shows, who took it and
 *  the licence, each linked. */
export function photoFigure(route: string): string {
  const p = photoFor(route);
  if (!p) return "";
  const licence = p.licenceUrl
    ? `<a href="${esc(p.licenceUrl)}" rel="noopener license">${esc(p.licence)}</a>, cropped`
    : esc(p.licence);
  return `<figure class="pho-fig">${photoImg(p, "(max-width: 1200px) 100vw, 1136px", true)}<figcaption>${esc(p.shows)} Photo: <a href="${esc(p.href)}" rel="noopener">${esc(p.by)}</a>, ${licence}.</figcaption></figure>`;
}

/** The stored file for /photo/<name>, or null for a name that is not one. */
export function photoFile(file: string): string | null {
  const m = /^([a-z0-9-]+?)(-s)?\.webp$/.exec(file);
  return m && Object.values(PHOTOS).some((p) => p.name === m[1]) ? `brand/photo-${file}` : null;
}
