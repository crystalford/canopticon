// Admin's tools as add-ons (2026-12-25, step 5 of docs/admin-plan.md; the
// author: "specific features, integrations you could toggle on and off").
// Each is one of three kinds: a source, a maker or an outlet. A new idea has
// to be one of the three. This is the one list of them: the menus, the pages
// and the chat all ask `on()` (state.ts) about the names here.

export type AddOnKind = "source" | "maker" | "outlet";
export type AddOnId =
  | "payments"
  | "hansard"
  | "recordings"
  | "research"
  | "files"
  | "events"
  | "pieces"
  | "clips"
  | "commentary"
  | "videos"
  | "cards"
  | "practice"
  | "site"
  | "social"
  | "email";

export interface AddOn {
  id: AddOnId;
  kind: AddOnKind;
  name: string;
  /** One line, on the list. */
  line: string;
  /** What it does, on its own page. */
  about: string;
  /** Where it is used: a page, or a few words when it is part of others. */
  where: Array<{ label: string; href?: string }>;
  /** What happens while it is off. */
  off: string;
  /** Does nothing without this one, so it is off while that is. */
  needs?: AddOnId;
  /** Cannot be switched off. */
  always?: true;
  /** Lines of a 24 by 24 drawing. */
  icon: string;
}

export const ADD_ONS: readonly AddOn[] = [
  {
    id: "payments",
    kind: "source",
    name: "Federal payments",
    line: "Every federal grant and contribution: who got it, how much, and what for.",
    about:
      "A copy of the Government of Canada's own file of grants and contributions. Each amount is what was agreed, which can be more than has been paid.",
    where: [
      { label: "Search, Money", href: "/admin/search" },
      { label: "Search, What was paid", href: "/admin/records" },
      { label: "Each story's agreements" },
      { label: "The chat, when you ask who was paid" },
    ],
    off: "Payments leave Search, your stories and the chat. Record cards go with them. The file stays loaded.",
    icon: '<rect x="3" y="6" width="18" height="12" rx="2"/><circle cx="12" cy="12" r="2.6"/><path d="M6.5 9.5v5M17.5 9.5v5"/>',
  },
  {
    id: "hansard",
    kind: "source",
    name: "Question Period",
    line: "Every question and answer in the House since 2016, from Hansard.",
    about:
      "The House of Commons' own written record of Question Period: who said it, the subject and the day, with a link to the page in Hansard.",
    where: [
      { label: "Search, In the House", href: "/admin/search" },
      { label: "Search, What was said", href: "/admin/clips/library?in=hansard" },
      { label: "Each story's answers" },
      { label: "The chat, when you ask what someone said" },
    ],
    off: "Hansard leaves Search, your stories and the chat. What has been read in is kept.",
    icon: '<path d="M4 5h16v11H9l-5 4z"/><path d="M8 9h8M8 12h5"/>',
  },
  {
    id: "recordings",
    kind: "source",
    name: "Recordings",
    line: "What was said on video: Parliament, news conferences, broadcasters and the UN.",
    about:
      "The words of every recording that has been read, from its captions, with the moment each was said. Captions can mishear names and numbers.",
    where: [
      { label: "Search, Recordings", href: "/admin/search" },
      { label: "Search, What was said", href: "/admin/clips/library" },
      { label: "Each story's moments on video" },
      { label: "The chat, when you ask what someone said" },
    ],
    off: "Recordings leave Search, your stories and the chat. Clips are cut from them, so no new recordings are read and no clips are made. Everything already read is kept.",
    icon: '<rect x="3" y="6" width="13" height="12" rx="2"/><path d="M16 10.5l5-3v9l-5-3z"/>',
  },
  {
    id: "research",
    kind: "source",
    name: "Web research",
    line: "Give it a question or a claim. It reads the web and writes a report.",
    about:
      "It searches, reads the pages in full and writes a report with its sources, in about twenty minutes. A claim gets the case for and against, and a verdict.",
    where: [
      { label: "The chat, Research a question", href: "/admin" },
      { label: "The chat, Test a claim", href: "/admin" },
      { label: "Each story's Ask box" },
    ],
    off: "The chat no longer starts research or tests claims. Reports you have stay where they are.",
    icon: '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.6 2.4 3.8 5.2 3.8 8.5s-1.2 6.1-3.8 8.5c-2.6-2.4-3.8-5.2-3.8-8.5s1.2-6.1 3.8-8.5z"/>',
  },
  {
    id: "files",
    kind: "source",
    name: "Your files",
    line: "Add a report or a document, to publish, read closely or write from.",
    about:
      "A file you add waits in Uploads until you decide what to do with it. The chat can read it closely, or write a piece from it.",
    where: [
      { label: "Uploads", href: "/admin/uploads" },
      { label: "Add a file, in the chat", href: "/admin" },
    ],
    off: "Uploads and the Add a file button go. Nothing you added is removed.",
    icon: '<path d="M6 3h8l5 5v13H6z"/><path d="M14 3v5h5M12.5 18v-6M10 14l2.5-2.5L15 14"/>',
  },
  {
    id: "events",
    kind: "source",
    name: "Coming up",
    line: "Budgets, summits, court dates and reports worth getting ready for.",
    about:
      "A calendar of what is coming, with how many recordings and clips each one brought. A piece can be prepared before the day.",
    where: [{ label: "Stories, Coming up", href: "/admin/clips/events" }],
    off: "Coming up leaves Stories. The dates are kept.",
    icon: '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M8.5 3v4M15.5 3v4"/>',
  },
  {
    id: "pieces",
    kind: "maker",
    name: "Pieces",
    line: "Articles and essays, written with you in the chat.",
    about:
      "Say what it is about. The writer shows you its points first, then the page as it is written. Nothing is live until you press Publish.",
    where: [
      { label: "The chat, Write a piece", href: "/admin" },
      { label: "Each story's Ask box" },
    ],
    off: "The chat no longer starts new pieces. Published pieces stay live, and one you have started stays in its chat.",
    icon: '<path d="M5 19l1-4L16.5 4.5l3 3L9 18z"/><path d="M14 7l3 3M12 20h8"/>',
  },
  {
    id: "clips",
    kind: "maker",
    name: "Clips",
    line: "Short videos cut from the recordings, wide and vertical, with captions.",
    about:
      "It reads new recordings through the day, picks the moments worth watching and cuts them. You can also cut any moment you find in Search.",
    where: [
      { label: "Clips", href: "/admin/clips" },
      { label: "Stories, Subjects the clipper noticed", href: "/admin/clips/stories" },
      { label: "Cut it, beside any moment in Search", href: "/admin/search" },
      { label: "Which recordings it reads", href: "/admin/clips/sources" },
    ],
    off: "It stops looking for moments and cutting them, and the Clips pages go. Clips already on the site stay there.",
    needs: "recordings",
    icon: '<circle cx="6.5" cy="7" r="2.5"/><circle cx="6.5" cy="17" r="2.5"/><path d="M8.7 8.4L20 16M8.7 15.6L20 8"/>',
  },
  {
    id: "commentary",
    kind: "maker",
    name: "Commentary",
    line: "Your voice over a clip: notes to talk from, a recorder, and the finished video.",
    about:
      "Open a clip and choose commentary. You get notes that answer what was said, you record in the browser, and it puts the two together. A news package, where you read a short script to camera, is made the same way.",
    where: [{ label: "On each clip's page", href: "/admin/clips" }],
    off: "Commentary leaves the clip pages. Videos you made are kept.",
    needs: "clips",
    icon: '<rect x="9" y="3.5" width="6" height="11" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3"/>',
  },
  {
    id: "videos",
    kind: "maker",
    name: "Your own videos",
    line: "Original videos, from the idea to still pictures, your voice and the film.",
    about:
      "Put clips in order with you between them, record everything in one go, and the video is put together. Also ideas for videos, and a page for each original one being made.",
    where: [
      { label: "Clips, Make a video", href: "/admin/videos" },
      { label: "Stories, Making, Video ideas", href: "/admin/clips/essays" },
      { label: "Stories, Making, Videos", href: "/admin/productions" },
    ],
    off: "Make a video, Video ideas and Videos are hidden. The videos and recordings are kept.",
    icon: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M10 9l5 3-5 3z"/>',
  },
  {
    id: "cards",
    kind: "maker",
    name: "Record cards",
    line: "A picture of one federal payment, ready to post.",
    about:
      "Open a payment and choose Make a card. The amount, the recipient, the department and the dates come from the record. You add one line.",
    where: [
      { label: "On each payment's page", href: "/admin/records" },
      { label: "The cards you made", href: "/admin/records/cards" },
    ],
    off: "Make a card leaves the payment pages. Cards you made are kept.",
    needs: "payments",
    icon: '<rect x="4" y="4" width="16" height="16" rx="2.5"/><path d="M4 15l4.5-4 4 3.5 2.5-2 5 4"/><circle cx="15.5" cy="8.5" r="1.4"/>',
  },
  {
    id: "practice",
    kind: "maker",
    name: "Practice",
    line: "Talk about a piece out loud and record yourself, with nothing at stake.",
    about:
      "Choose a piece, read its points and talk it through. Each take is kept so you can hear yourself get better at it.",
    where: [{ label: "Stories, Making, Practice", href: "/admin/practice" }],
    off: "Practice leaves Making. Your takes are kept.",
    icon: '<path d="M4 12h2M8 8v8M12 5v14M16 9v6M20 11v2"/>',
  },
  {
    id: "site",
    kind: "outlet",
    name: "Your site",
    line: "canopticon.com, where everything you publish is.",
    about: "Every piece, clip and report you publish has its page here.",
    where: [
      { label: "The site", href: "/" },
      { label: "Published", href: "/admin/published" },
    ],
    off: "",
    always: true,
    icon: '<rect x="3" y="4.5" width="18" height="15" rx="2"/><path d="M3 9h18M6 6.8h.01M8.5 6.8h.01"/>',
  },
  {
    id: "social",
    kind: "outlet",
    name: "Social accounts",
    line: "Send clips and posts to X, YouTube, TikTok and the others.",
    about:
      "Each clip has a button for every account you have connected, and each new piece has a post ready. Posting without you is a separate switch, on the Clip desk.",
    where: [
      { label: "Send it out, on each piece in Published", href: "/admin/published?show=pieces" },
      { label: "Clips, YouTube", href: "/admin/clips/youtube" },
      { label: "The post buttons on each clip", href: "/admin/clips" },
      { label: "Connect an account", href: "/admin/settings" },
    ],
    off: "The post buttons and the YouTube page go, and nothing is posted, waiting posts included. Your accounts stay connected.",
    icon: '<path d="M20.5 3.5L10 14M20.5 3.5L14 20.5l-4-6.5-6.5-4z"/>',
  },
  {
    id: "email",
    kind: "outlet",
    name: "Weekly email",
    line: "The week's new pieces, sent to the readers who asked for them.",
    about:
      "You see the email before it goes, and it is sent when you press the button. Each reader gets only the subjects they chose.",
    where: [{ label: "Published, Weekly email", href: "/admin/digest" }],
    off: "It leaves Published and cannot be sent. Your readers stay on the list.",
    icon: '<rect x="3" y="5.5" width="18" height="13" rx="2"/><path d="M3.5 7l8.5 6.5L20.5 7"/>',
  },
];

export const addOn = (id: string): AddOn | undefined => ADD_ONS.find((a) => a.id === id);

/** Whether one works, given the ones switched off: it is on, and so is what
 *  it needs. */
export function works(id: AddOnId, off: ReadonlySet<string>): boolean {
  const a = addOn(id);
  if (!a || a.always) return true;
  return !off.has(id) && (!a.needs || works(a.needs, off));
}

/** The add-on a page in Admin belongs to, by its address. Pages that hold
 *  more than one, and a single clip's page, belong to none. */
export function addOnOfPage(path: string, query: (k: string) => string | undefined): AddOnId[] {
  const at = (p: string) => path === p || path.startsWith(`${p}/`);
  if (at("/admin/records/cards")) return ["cards"];
  if (path === "/admin/records" || path === "/admin/records/record") return ["payments"];
  if (path === "/admin/clips/library")
    return [query("in") === "hansard" ? "hansard" : "recordings"];
  if (path === "/admin/clips/events") return ["events"];
  if (at("/admin/videos") || at("/admin/clips/essays") || at("/admin/productions"))
    return ["videos"];
  if (at("/admin/practice")) return ["practice"];
  if (path === "/admin/uploads") return ["files"];
  if (path === "/admin/clips/youtube") return ["social"];
  if (path === "/admin/digest") return ["email"];
  if (
    [
      "/admin/clips",
      "/admin/clips/posting",
      "/admin/clips/sources",
      "/admin/clips/closeups",
      "/admin/clips/week",
      "/admin/clips/stories/brief",
    ].includes(path)
  )
    return ["clips"];
  const part = /^\/admin\/stories\/[a-z0-9-]+\/(money|house|video)$/.exec(path)?.[1];
  if (part) return [part === "money" ? "payments" : part === "house" ? "hansard" : "recordings"];
  return [];
}

/** The add-on a button uses, by where it posts to under /op. */
const BUTTONS: Array<[RegExp, AddOnId]> = [
  [/^\/op\/admin\/digest\/send$/, "email"],
  [/^\/op\/admin\/share\/post$/, "social"],
  [/^\/op\/admin\/clips\/(shorts|shorts-now|post|queue|substack|autopilot)$/, "social"],
  [/^\/op\/admin\/clips\/(youtube|social)\/send$/, "social"],
  [/^\/op\/admin\/clips\/library\/(cut|hansard)$/, "clips"],
  [/^\/op\/admin\/clips\/(find|check|plan|pick|cut-planned)$/, "clips"],
  [/^\/op\/admin\/clips\/(commentary|package)\/new$/, "commentary"],
  [/^\/op\/admin\/clips\/essay\/(new|ideas|from-idea)$/, "videos"],
  [/^\/op\/admin\/practice\/new$/, "practice"],
  [/^\/op\/admin\/clips\/events\/prep$/, "events"],
  [/^\/op\/records\/card$/, "cards"],
];
export const addOnOfButton = (path: string): AddOnId | null =>
  BUTTONS.find(([re]) => re.test(path))?.[1] ?? null;
