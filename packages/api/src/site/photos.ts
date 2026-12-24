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
  "/articles/ottawas-battery-bet": {
    name: "windsor-plant",
    alt: "A long factory building with a blue band and a row of stacks under a grey sky",
    shows:
      "Stellantis’s car plant in Windsor, Ontario, October 2006. The battery plant is a separate building in the same city.",
    by: "Decimal10",
    licence: "CC BY-SA 3.0",
    licenceUrl: "https://creativecommons.org/licenses/by-sa/3.0/",
    href: "https://commons.wikimedia.org/wiki/File:Windsor_Assembly_Plant_1.jpg",
    at: "50% 40%",
    line: "About $520 million paid up front is lost.",
  },
  "/articles/ending-homelessness-against-the-last-target": {
    name: "bellevue-tents",
    alt: "Tents around the sign of Bellevue Square Park, under autumn trees",
    shows: "Tents in Bellevue Square Park, Toronto, November 2023.",
    by: "Joe Mabel",
    licence: "CC BY-SA 4.0",
    licenceUrl: "https://creativecommons.org/licenses/by-sa/4.0",
    href: "https://commons.wikimedia.org/wiki/File:Kensington_Market_ramble_2023-11-09_-_15.jpg",
    at: "50% 72%",
    line: "It pays to build 25,000 supportive homes that the provinces are to run.",
  },
  "/articles/canadas-car-industry-1965-to-2026": {
    name: "windsor-1988",
    alt: "Three workers around a car body in a tangle of cables and welding machines",
    shows: "A minivan body on the line at the Windsor plant, 1988.",
    by: "Lawrence Monkhouse",
    licence: "CC BY-SA 4.0",
    licenceUrl: "https://creativecommons.org/licenses/by-sa/4.0",
    href: "https://commons.wikimedia.org/wiki/File:%22body_in_white%22_area_of_the_Windsor_Car_Assembly_Plant.tif",
    at: "50% 40%",
    line: "Canada built 3.1 million vehicles in 1999 and 1.2 million in 2025.",
  },
  "/articles/slopaganda-and-reach": {
    name: "television",
    alt: "A family in a living room watching television",
    shows: "A family watching television in Saskatchewan, 1956.",
    by: "Richard Harrington, Library and Archives Canada",
    licence: "CC BY 2.0",
    licenceUrl: "https://creativecommons.org/licenses/by/2.0",
    href: HERO_PHOTOS.television.href,
    at: "50% 42%",
    line: "Where such material has spread, a large account or an ad budget carried it.",
  },
  "/articles/ottawa-targets-follow-results": {
    name: "parliament-river",
    alt: "Parliament Hill across the Ottawa River, framed by a branch, in black and white",
    shows: "Parliament Hill from across the Ottawa River, June 2011.",
    by: "Benson Kua",
    licence: "CC BY-SA 2.0",
    licenceUrl: "https://creativecommons.org/licenses/by-sa/2.0",
    href: "https://commons.wikimedia.org/wiki/File:BIrd_(6814680139).jpg",
    at: "50% 45%",
    line: "A missed target was eased more than twice as often as it was raised.",
  },
  "/articles/defence-money-up-reserves-cut": {
    name: "army-latvia",
    alt: "Three Canadian soldiers in camouflage and helmets in falling snow",
    shows: "Canadian soldiers before a training exercise in Latvia, March 2022.",
    by: "Staff Sgt. Matthew Brown, U.S. Army",
    licence: "public domain",
    href: "https://commons.wikimedia.org/wiki/File:Canadian_Army_Trains_in_Latvia_(7090348).jpg",
    at: "50% 10%",
    line: "The plan is to grow the reserve from 30,000 to 100,000.",
  },
  "/articles/coal-export-ban-and-the-vista-mine": {
    name: "roberts-bank",
    alt: "A cargo ship under a yellow loading crane at a terminal on calm water",
    shows: "A bulk carrier loading at Roberts Bank in Delta, British Columbia, June 2017.",
    by: "Darren Kirby",
    licence: "CC BY-SA 2.0",
    licenceUrl: "https://creativecommons.org/licenses/by-sa/2.0",
    href: "https://commons.wikimedia.org/wiki/File:2017-06-20_Tsawassen_(36473354142).jpg",
    at: "50% 55%",
    line: "Ottawa promised in 2021 to ban thermal coal exports by 2030.",
  },
  "/articles/ai-finds-flaws-in-hours": {
    name: "server-room",
    alt: "Shelves of servers lit blue in a dark room",
    shows: "A server room in Lithuania, March 2013.",
    by: "BalticServers.com",
    licence: "CC BY-SA 3.0",
    licenceUrl: "https://creativecommons.org/licenses/by-sa/3.0",
    href: "https://commons.wikimedia.org/wiki/File:BalticServers_data_center.jpg",
    at: "50% 45%",
    line: "38% of the federal government’s applications are rated healthy.",
  },
  "/articles/a-third-of-the-places": {
    name: "pearson-terminal",
    alt: "The curved wooden ceiling and departure signs of an airport terminal",
    shows: "Terminal 1 at Toronto Pearson airport, November 2025.",
    by: "Dillan Payne",
    licence: "CC BY-SA 4.0",
    licenceUrl: "https://creativecommons.org/licenses/by-sa/4.0",
    href: "https://commons.wikimedia.org/wiki/File:Terminal_1_at_Pearson_Airport,_November_16_2025.jpg",
    at: "50% 40%",
    line: "One country supplies almost a third of Canada’s economic immigrants.",
  },
  "/theories/one-sided-scrutiny": {
    name: "empty-table",
    alt: "A curved committee table with a row of microphones and empty green chairs",
    shows: "A committee room in Parliament’s Centre Block, July 2014.",
    by: "Tony Webster",
    licence: "CC BY 2.0",
    licenceUrl: "https://creativecommons.org/licenses/by/2.0",
    href: "https://commons.wikimedia.org/wiki/File:Centre_Block_Conference_Room_(14766313392).jpg",
    at: "50% 40%",
    line: "When a party changes its mind, mostly the other side complains.",
  },
  "/articles/seaway-clauses-in-bill-c-39": {
    name: "welland-lock",
    alt: "A lock on the Welland Canal at dusk, its bridge raised and its lamps lit",
    shows: "A lock on the Welland Canal, part of the Seaway, August 2018.",
    by: "Wolfgang Fricke",
    licence: "CC BY 3.0",
    licenceUrl: "https://creativecommons.org/licenses/by/3.0",
    href: "https://commons.wikimedia.org/wiki/File:132_JUNO_in_den_Welland-Kanalschleusen.jpg",
    at: "50% 40%",
    line: "It can do that two years in, with no reason given.",
  },
  "/articles/same-ship-different-hands": {
    name: "laker",
    alt: "A long cargo ship with a white wheelhouse on a narrow waterway",
    shows: "The Canadian Transfer on the St. Lawrence Seaway, May 2005.",
    by: "Niels Johannes",
    licence: "CC BY-SA 4.0",
    licenceUrl: "https://creativecommons.org/licenses/by-sa/4.0",
    href: "https://commons.wikimedia.org/wiki/File:Canadian_Transfer.jpg",
    at: "50% 50%",
    line: "A voter who wants a different course has to demand it of the party they support.",
  },
  "/theories/the-retired-measure": {
    name: "card-room",
    alt: "Clerks among long tables covered in catalogue cards",
    shows: "Clerks sorting catalogue cards at the Library of Congress, about 1900.",
    by: "Library of Congress",
    licence: "no known restrictions",
    href: HERO_PHOTOS.cards.href,
    at: "50% 40%",
    line: "When a number turns bad, it often stops being published.",
  },
  "/theories/trim-and-fold": {
    name: "pruning",
    alt: "Women in hats pruning a bare fruit tree, one of them up a ladder",
    shows: "Members of the Women’s Land Army pruning apple trees in Britain, First World War.",
    by: "Imperial War Museums",
    licence: "public domain",
    href: "https://commons.wikimedia.org/wiki/File:Agriculture_in_Britain_during_the_First_World_War_Q54599.jpg",
    at: "50% 22%",
    line: "People fix things by adding. Try taking something out first.",
  },
  "/theories/the-verification-floor": {
    name: "sextant",
    alt: "A young man looking through a sextant against a deep blue sky",
    shows:
      "A high school student learning to find his position with a sextant, Los Angeles, September 1942.",
    by: "Alfred T. Palmer, Library of Congress",
    licence: "no known restrictions",
    href: "https://www.loc.gov/item/2017878534/",
    at: "50% 28%",
    line: "Asking an AI only teaches you if you can check what it says.",
  },
  "/theories/the-buried-bottleneck": {
    name: "rail-yard",
    alt: "Many railway tracks running together in a snowy yard full of steam",
    shows: "A rail yard in Chicago, December 1942.",
    by: "Jack Delano, Library of Congress",
    licence: "no known restrictions",
    href: "https://www.loc.gov/item/2017878065/",
    at: "50% 60%",
    line: "A shortage usually starts several steps back, at one supplier nobody was watching.",
  },
  "/theories/horizon-collapse": {
    name: "yard-at-night",
    alt: "Dark railway tracks leading to one bright light on the horizon",
    shows: "A rail yard at night in Kansas City, Kansas, March 1943.",
    by: "Jack Delano, Library of Congress",
    licence: "no known restrictions",
    href: "https://www.loc.gov/item/2017878097/",
    at: "50% 40%",
    line: "The more problems you carry, the less future you can see.",
  },
  "/theories/the-wrong-clock": {
    name: "glider-pilot",
    alt: "A pilot in goggles in the open cockpit of a yellow glider",
    shows:
      "A Marine lieutenant training as a glider pilot, Parris Island, South Carolina, May 1942.",
    by: "Alfred T. Palmer, Library of Congress",
    licence: "no known restrictions",
    href: "https://www.loc.gov/item/2017878662/",
    at: "50% 30%",
    line: "A licence stays valid while the skill behind it fades.",
  },
  "/theories/the-open-seam": {
    name: "quebec-bridge",
    alt: "Two halves of a steel bridge reaching over a wide river, the middle missing",
    shows:
      "The Quebec Bridge on 11 September 1916, as its middle section fell into the St. Lawrence. Thirteen workers died.",
    by: "Chesterfield & McLaren, Library and Archives Canada",
    licence: "public domain",
    href: "https://commons.wikimedia.org/wiki/File:Quebec_Bridge_Collapse_of_the_Suspended_Span.tif",
    at: "50% 25%",
    line: "Good questions sit where two fields each hold half the answer.",
  },
  "/theories/the-missing-baseline": {
    name: "drought-corn",
    alt: "A thin row of dry corn under a wide pale sky",
    shows: "Corn in a drought, Georgia, July 1936.",
    by: "Dorothea Lange, Library of Congress",
    licence: "no known restrictions",
    href: "https://www.loc.gov/item/2017762972/",
    at: "50% 45%",
    line: "A supplement only helps if you were short of it.",
  },
  "/theories/the-cleared-target": {
    name: "targets",
    alt: "Two paper targets with their centres shot to pieces",
    shows: "Targets at an archery range in Montana, September 2019.",
    by: "Preston Keres, U.S. Department of Agriculture",
    licence: "public domain",
    href: "https://commons.wikimedia.org/wiki/File:Dartboards_at_the_Thompson_Park_archery_range.jpg",
    at: "50% 50%",
    line: "A treatment can hit its target and leave you about as sick.",
  },
  "/theories/headcount-growth": {
    name: "court-day",
    alt: "A crowd in a small town street beside a brick building",
    shows: "Farmers and townspeople in the centre of Campton, Kentucky, September 1940.",
    by: "Marion Post Wolcott, Library of Congress",
    licence: "no known restrictions",
    href: "https://www.loc.gov/item/2017877554/",
    at: "50% 50%",
    line: "An economy can grow by adding people while each person stands still.",
  },
  "/theories/borrowed-evidence": {
    name: "pharmacist",
    alt: "A pharmacist holding a bottle up beside shelves of jars",
    shows: "A pharmacist filling a prescription, Graceville, Minnesota, September 1939.",
    by: "John Vachon, Library of Congress",
    licence: "no known restrictions",
    href: "https://www.loc.gov/item/2017809839/",
    at: "50% 28%",
    line: "The study behind a supplement was often on a different dose, product or animal.",
  },
  "/theories/absorbed-support": {
    name: "dam-works",
    alt: "A crane on a rust-red beam, propped up by timber, against a blue sky",
    shows: "Building the Douglas Dam in Tennessee, June 1942.",
    by: "Alfred T. Palmer, Library of Congress",
    licence: "no known restrictions",
    href: "https://www.loc.gov/item/2017878464/",
    at: "50% 40%",
    line: "Temporary money that pays a permanent bill rarely ends on time.",
  },
  "/theories/the-second-reading": {
    name: "microscope-1959",
    alt: "A woman looking into a microscope",
    shows: "A researcher at the Alberta Research Council, Edmonton, 1959.",
    by: "Library and Archives Canada",
    licence: "CC BY 2.0",
    licenceUrl: "https://creativecommons.org/licenses/by/2.0",
    href: HERO_PHOTOS.microscope.href,
    at: "50% 16%",
    line: "If something seems to work, check it again in a way that can’t fool you.",
  },
  "/theories/the-mechanism-chain": {
    name: "engine-ring",
    alt: "A woman working inside the round metal casing of an aircraft engine",
    shows: "Assembling an engine casing for a B-25 bomber, Inglewood, California, October 1942.",
    by: "Alfred T. Palmer, Library of Congress",
    licence: "no known restrictions",
    href: "https://www.loc.gov/item/2017878516/",
    at: "50% 38%",
    line: "You know how a thing works when you can name each part in order.",
  },
  "/theories/the-load-bearing-core": {
    name: "column",
    alt: "One stone column spreading into the vaulted ceiling of a round hall",
    shows: "The central column in Parliament’s Centre Block, Ottawa, February 2013.",
    by: "KristaKals",
    licence: "CC BY-SA 3.0",
    licenceUrl: "https://creativecommons.org/licenses/by-sa/3.0",
    href: "https://commons.wikimedia.org/wiki/File:Architecture_of_Canadian_Parliament.jpg",
    at: "50% 35%",
    line: "Every piece has one part its argument can’t lose.",
  },
  "/theories/the-restock-gap": {
    name: "empty-shop",
    alt: "A cash register on a counter in front of empty shelves",
    shows: "A closed shop in Babbitt, Minnesota, an iron mining town, August 1937.",
    by: "Russell Lee, Library of Congress",
    licence: "no known restrictions",
    href: "https://www.loc.gov/item/2017780390/",
    at: "50% 38%",
    line: "A habit stops when the supplies it depends on run out.",
  },
  "/theories/the-certainty-handoff": {
    name: "cadet",
    alt: "A pilot leaning over a cockpit to talk to a cadet",
    shows: "An ensign and a cadet at the naval air base in Corpus Christi, Texas, August 1942.",
    by: "Howard R. Hollem, Library of Congress",
    licence: "no known restrictions",
    href: "https://www.loc.gov/item/2017878272/",
    at: "50% 30%",
    line: "You pass on how sure you are, and leave out why.",
  },
  "/theories/ground-blindness": {
    name: "power-lines",
    alt: "Tall steel power line towers against a cloudy sky",
    shows: "Power lines near Sheffield, Alabama, June 1942.",
    by: "Alfred T. Palmer, Library of Congress",
    licence: "no known restrictions",
    href: "https://www.loc.gov/item/2017878447/",
    at: "50% 35%",
    line: "You stop seeing what you use every day, until it’s gone.",
  },
  "/theories/cognitive-ectothermy": {
    name: "blackboard",
    alt: "Three students in dark uniforms working at a long blackboard",
    shows: "Students working at a blackboard, U.S. Naval Academy, Annapolis, July 1942.",
    by: "Lieutenant Whitman, Library of Congress",
    licence: "no known restrictions",
    href: "https://www.loc.gov/item/2017833553/",
    at: "50% 40%",
    line: "You learn more from an answer if you guess first.",
  },
  "/theories/self-extinguishing-maintenance": {
    name: "boiler",
    alt: "A man in overalls working on the round front of a locomotive boiler in the dark",
    shows: "Working on a locomotive boiler, Chicago, December 1942.",
    by: "Jack Delano, Library of Congress",
    licence: "no known restrictions",
    href: "https://www.loc.gov/item/2017877994/",
    at: "50% 28%",
    line: "The routine works, so you stop doing it, and the problem comes back.",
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
