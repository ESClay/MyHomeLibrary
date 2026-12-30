/*
 * The walkthrough, the feature guides and the help topics, as data (see the guides rule in CLAUDE.md).
 * No imports: scripts/seed-local.mjs loads this file straight into Node.
 */

/** `target` is a data-tour value on a real control; if it is not on screen the card shows centred. */
export type Step = { path: string; target: string; title: string; body: string };
export type Guide = { id: string; title: string; steps: Step[] };

export const TOUR_STEPS: Step[] = [
  {
    path: "/library",
    target: "library-find",
    title: "Your library",
    body: "Every book in this library lives here. Once there are books, search by title, author or series, and use Filters to narrow them. Open a book to set your status and rating, check prices or lend a copy.",
  },
  {
    path: "/add",
    target: "add-scan",
    title: "Scan the barcode",
    body: "The quickest way to add a book. Point the camera at the barcode on the back, one book after another, then review the stack and save it. Viewers can browse but not add.",
  },
  {
    path: "/add",
    target: "add-photo",
    title: "Photograph covers",
    body: "Photograph a cover, a stack or a shelf of spines, then confirm the books it recognises. This needs full access, which the app admin turns on for your account.",
  },
  {
    path: "/add",
    target: "add-import",
    title: "Import from Calibre",
    body: "Keep e-books in Calibre? Export its catalog as a CSV file and upload it here. You review everything before it is imported.",
  },
  {
    path: "/add",
    target: "add-manual",
    title: "Search or type it in",
    body: "You can also search this screen by title, author or ISBN and pick the match. If no catalogue has the book, choose Enter a book by hand.",
  },
  {
    path: "/shelves",
    target: "shelves-new",
    title: "Shelves",
    body: "Group books into rows of covers. Choose New shelf, then add books from a book's page or with Select in the Library. A viewer's shelves are private to them.",
  },
  {
    path: "/discover",
    target: "discover-tabs",
    title: "Discover",
    body: "Series shows the volumes you are missing. For you and For both of you suggest what to read next. New picks and series lookups need full access.",
  },
  {
    path: "/activity",
    target: "nav-activity",
    title: "Activity",
    body: "Series lookups and photo batches run in the background. A badge here says one has finished; open it to review what changed.",
  },
  {
    path: "/stats",
    target: "stats-inventory",
    title: "Stats",
    body: "What you read, what the shelves are worth and how the library grows. Insurance inventory lists your printed books with their values. On a phone, open Stats from Profile.",
  },
  {
    path: "/settings",
    target: "profile-members",
    title: "Share with family",
    body: "Profile lists everyone in this library. If you own it, use Invite someone to make a link for an editor, who can add books, or a viewer, who can only look.",
  },
  {
    path: "/settings",
    target: "profile-help",
    title: "Help is here",
    body: "Step-by-step how-tos for everything, and a button to replay this walkthrough.",
  },
];

/** One entry per new feature, oldest first. Each plays once per person. */
export const GUIDES: Guide[] = [
  {
    id: "insurance-inventory",
    title: "Insurance inventory",
    steps: [
      {
        path: "/stats",
        target: "stats-inventory",
        title: "New: insurance inventory",
        body: "A list of the printed books you own and what each is worth today. Open it from Library value on the Stats page.",
      },
      {
        path: "/stats/inventory",
        target: "inventory-actions",
        title: "Keep a copy",
        body: "Print it, save it as a PDF or download a spreadsheet for your insurer. Values are eBay asking prices, not an appraisal.",
      },
    ],
  },
  {
    id: "report-issue",
    title: "Report an issue",
    steps: [
      {
        path: "/settings",
        target: "profile-report",
        title: "New: report an issue",
        body: "Something broken, or an idea? Send it from this card on Profile.",
      },
      {
        path: "/settings/report",
        target: "report-form",
        title: "What to send",
        body: "A report says what kind it is, where it happened, a title and the details. It is public on GitHub without your name or email, so leave out private details. You can send 5 a day.",
      },
    ],
  },
];

export const GUIDE_IDS = GUIDES.map((g) => g.id);

export type HelpTopic = { id: string; title: string; steps: string[]; guide?: string };

export const HELP: { group: string; topics: HelpTopic[] }[] = [
  {
    group: "Adding books",
    topics: [
      {
        id: "scan",
        title: "Scan barcodes",
        steps: [
          "Open Add and choose Scan barcodes.",
          "Allow the camera, then hold each barcode up to it. You can type an ISBN instead.",
          "Books collect in the tray. Open the review, fix anything that is off and save.",
        ],
      },
      {
        id: "photo",
        title: "Photograph covers (full access)",
        steps: [
          "Open Add and choose Photograph covers. If it is locked, ask the app admin for full access.",
          "Take or pick photos of covers, stacks or shelves of spines and send them.",
          "The photos are read in the background. Open the batch from Activity and confirm each book.",
        ],
      },
      {
        id: "search",
        title: "Search or add by hand",
        steps: [
          "Open Add and type a title, author or ISBN.",
          "Pick a match, choose whether it is on your shelf, your wishlist or borrowed, and add it.",
          "Nothing found? Choose Enter a book by hand and fill in the details.",
        ],
      },
      {
        id: "import",
        title: "Import from Calibre",
        steps: [
          "In Calibre, create a catalog of your books in CSV format.",
          "Open Add, choose Import from Calibre and upload the file.",
          "Check the read status and the review list, then import.",
        ],
      },
    ],
  },
  {
    group: "Keeping track",
    topics: [
      {
        id: "shelves",
        title: "Shelves",
        steps: [
          "Open Shelves and choose New shelf.",
          "Add books from a book's page, or choose Select in the Library and then Add to shelf.",
          "For a shelf that fills itself, set filters in the Library and choose Save as smart shelf.",
          "Viewers can make private shelves only.",
        ],
      },
      {
        id: "lending",
        title: "Lending and borrowers",
        steps: [
          "Open a book you own in hardcover or paperback and choose Lend this copy. Editors and owners can lend.",
          "Pick who has it and, if you like, the date it is due back.",
          "When it comes home, choose Mark returned on the same copy.",
          "Borrowers, under Profile, shows who has what.",
          "Borrowed a book yourself? Add it and choose I borrowed this.",
        ],
      },
      {
        id: "ratings",
        title: "Ratings and reading status",
        steps: [
          "Open a book and find Your shelf.",
          "Set Want to read, Reading, Read or Did not finish, and tap the stars. Half stars work.",
          "Add notes or the dates you read it. Others in the library can see these but cannot change yours.",
        ],
      },
    ],
  },
  {
    group: "Prices and value",
    topics: [
      {
        id: "prices",
        title: "Prices (full access)",
        steps: [
          "The owner chooses a price region under Profile. Without one, prices are off.",
          "Open a book and choose Check price on a copy.",
          "Stats adds them up. Prices are eBay asking prices.",
        ],
      },
      {
        id: "inventory",
        title: "Insurance inventory",
        guide: "insurance-inventory",
        steps: [
          "Open Stats. On a phone it is under Profile.",
          "Choose Insurance inventory in Library value.",
          "Print it, save it as a PDF or download the spreadsheet.",
        ],
      },
    ],
  },
  {
    group: "Finding books",
    topics: [
      {
        id: "discover",
        title: "Discover",
        steps: [
          "Open Discover. Series lists the volumes you are missing and can add them to your wishlist.",
          "For you suggests books from your library and ratings. For both of you needs a second member.",
          "New picks and series lookups need full access.",
        ],
      },
    ],
  },
  {
    group: "Your library and account",
    topics: [
      {
        id: "sharing",
        title: "Share a library",
        steps: [
          "The owner opens Profile and finds Invite someone.",
          "Enter their email, choose editor or viewer, and create the link.",
          "Copy the link and send it. They sign in and choose Join library.",
          "Editors can add and edit books. Viewers can look, rate and keep private shelves.",
        ],
      },
      {
        id: "region",
        title: "Region and language",
        steps: [
          "Open Profile. Region and language sets how your dates, numbers and prices read.",
          "The library's price region, under Prices, sets its currency. Only the owner can change it.",
        ],
      },
      {
        id: "report",
        title: "Report an issue",
        guide: "report-issue",
        steps: [
          "Open Profile and choose Report an issue.",
          "Choose the type and the part of the app, then write a title and the details.",
          "Reports are public on GitHub. Your name and email are not included, but your browser and device type are. Leave out private details.",
          "Choose Send report. You can send 5 a day. If reporting is not set up yet, the page says so.",
        ],
      },
    ],
  },
];

export type TourState = "pending" | "offered" | "done";
export type Start = { kind: "tour" } | { kind: "guides"; guides: Guide[] } | { kind: "offer" } | null;

/** What begins by itself on this page. Only /library, so nobody is interrupted while adding or scanning. */
export function whatStarts(state: TourState, seen: string[], pathname: string): Start {
  if (pathname !== "/library") return null;
  if (state === "pending") return { kind: "tour" };
  const unseen = GUIDES.filter((g) => !seen.includes(g.id));
  if (unseen.length) return { kind: "guides", guides: unseen };
  return state === "offered" ? { kind: "offer" } : null;
}
