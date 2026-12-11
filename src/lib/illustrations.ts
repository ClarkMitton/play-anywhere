// SCREEN'D's own illustrations (docs/illustrations/LIST.md, Clark 11 Dec 2026):
// navy hand-drawn line on white with selective blue and orange risograph dots,
// made with Kling from one approved reference and checked one by one. They are
// for generic slides (a pair talking, a salon, a lightbulb) where a stock photo
// adds nothing; a slide that must show the real thing keeps a photo.
//
// Each picture is stored in lesson-media at lessons/illustrations/<id>-<size>.jpg
// (scripts/illustration-compress.py), at the sizes the app's picture rules use,
// so no screen downloads more than it shows:
//   scenes (16:9): "host" 1920 px for the big screen, "learner" 1280 px for tablets and touch screens, "small" 480 px for the picker
//   spots  (1:1):  "learner" 1280 px, "small" 480 px for step cards, thumbnails and print icons

export type IllustrationKind = "scene" | "spot";
export type IllustrationSize = "host" | "learner" | "small";

export type Illustration = {
  id: string;
  kind: IllustrationKind;
  /** What it shows, for alt text and the picker. */
  alt: string;
  /** Words it matches, lower case. */
  words: string[];
};

const scene = (id: string, alt: string, words: string): Illustration => ({ id, kind: "scene", alt, words: words.split(" ") });
const spot = (id: string, alt: string, words: string): Illustration => ({ id, kind: "spot", alt, words: words.split(" ") });

export const ILLUSTRATIONS: Illustration[] = [
  // Learning
  scene("s-teach-screen", "A tutor explaining a chart on a big screen to a class", "tutor teacher teach teaching explain screen chart class lesson board presentation"),
  scene("s-group-laptop", "Four students round a laptop, one pointing at the screen", "group students laptop computer screen teamwork together research"),
  scene("s-pair-talk", "Two students talking across a table", "pair pairs partner talk talking discuss discussion conversation explain"),
  scene("s-card-sort", "Three students sorting printed cards on a table", "cards card sort sorting group groups table paper match"),
  scene("s-rank-cards", "Two students ranking cards in a diamond on a table", "rank ranking diamond nine order cards priority decide table paper"),
  scene("s-big-paper", "A group drawing and writing on a large sheet of paper", "poster paper group mind map plan brainstorm draw write sheet"),
  scene("s-presenting", "A student presenting to the class with notes", "present presenting presentation speak speech talk class audience front"),
  scene("s-debate", "A student standing to make a point in a debate", "debate argue argument side point opinion persuade discussion"),
  scene("s-circle", "Students in a circle of chairs, one speaking", "circle discussion share feelings listen group chairs reflect wellbeing"),
  scene("s-gallery-walk", "Students walking past posters on a wall", "gallery walk posters wall display feedback look"),
  scene("s-watch-video", "A class watching a video on a big screen", "video watch watching film clip screen class"),
  scene("s-tablets-answer", "Students answering on tablets at desks", "tablets tablet answer quiz devices desks class"),
  scene("s-quiet-study", "A student reading at a desk with headphones on", "study quiet independent reading revision revise focus headphones homework"),
  scene("s-library", "Two students choosing books at library shelves", "library books shelves research read reading choose"),
  scene("s-exam", "Students writing at separate desks in an exam", "exam test assessment writing desks rows quiet"),
  scene("s-one-to-one", "A tutor giving one-to-one feedback on written work", "feedback tutor one-to-one marking support review work"),
  scene("s-peer-mark", "Two students swapping and marking each other's worksheets", "peer marking mark check swap worksheet assessment feedback"),
  scene("s-reflect", "A student thinking and writing in a notebook", "reflect reflection think thinking notebook journal diary"),
  scene("s-practical-demo", "A tutor demonstrating a practical skill to a group", "demonstrate demonstration practical skill show watch tutor"),
  scene("s-role-play", "Two students role playing a customer and staff at a counter", "role play roleplay customer service counter act scenario"),
  scene("s-interview", "A job interview across a desk", "interview job employer applicant questions work employment"),
  scene("s-online-interview", "A student on a video call at a laptop", "online video call interview remote meeting laptop teams zoom"),
  scene("s-esol", "An ESOL learner and tutor practising words with picture cards", "esol english language vocabulary words picture cards speaking"),
  scene("s-maths", "Two students working out a problem with a calculator", "maths math numbers calculate calculator problem sums"),
  scene("s-science", "Students in goggles doing an experiment", "science experiment lab laboratory goggles beaker chemistry"),
  scene("s-digital", "A student coding on a computer with two screens", "digital computing coding code computer programming it screens"),
  scene("s-mentor", "A student talking with a mentor in soft chairs", "mentor mentoring support wellbeing pastoral talk advice"),
  // College life
  scene("s-arrive", "Students arriving at college with bags", "arrive arriving college start welcome first day bags students"),
  scene("s-canteen", "Students eating and chatting at a canteen table", "canteen lunch eating food break social friends"),
  scene("s-careers", "A student talking to an employer at a careers fair", "careers fair employer job apprenticeship work future"),
  // Vocational
  scene("s-salon", "A hairdressing student blow-drying a client's hair", "hair hairdressing salon stylist blow dry client"),
  scene("s-barber", "A barbering student cutting a client's hair", "barber barbering haircut clippers hair client"),
  scene("s-beauty", "A beauty student doing a client's nails", "beauty nails manicure therapist client treatment"),
  scene("s-childcare-out", "A childcare student talking to a child by a slide", "childcare early years nursery child children play outdoor playground slide"),
  scene("s-childcare-in", "A childcare student reading to young children", "childcare early years nursery children story reading book"),
  scene("s-first-aid", "Students practising CPR on a training manikin", "first aid cpr resuscitation manikin emergency health"),
  scene("s-kitchen", "A catering student chopping vegetables", "kitchen catering chef cooking cook food chopping hospitality"),
  scene("s-handwash", "A catering student washing hands at a sink", "handwashing hand washing hygiene wash sink food safety infection"),
  scene("s-cafe", "A student serving a customer in a wheelchair at a café counter", "cafe coffee customer service serve hospitality counter"),
  scene("s-reception", "A student on a reception desk greeting a visitor", "reception receptionist front desk visitor greet business admin"),
  scene("s-retail", "Students stacking shelves and working the till in a shop", "retail shop store till shelves customer stock"),
  scene("s-office", "A person at an office desk on a phone headset", "office admin business desk phone call headset"),
  scene("s-bricks", "A construction student laying bricks", "construction bricklaying bricks build building site trowel"),
  scene("s-dental", "A dental nurse passing an instrument to a dentist", "dental dentist nurse teeth health mask gloves"),
  // Things
  spot("o-laptop", "A laptop", "laptop computer digital online"),
  spot("o-tablet", "A tablet showing a bar chart", "tablet device chart data screen"),
  spot("o-headphones", "A pair of headphones", "headphones listen listening audio sound music"),
  spot("o-notebook", "An open notebook and a pen", "notebook write writing notes pen journal"),
  spot("o-books", "A stack of books", "books reading read library research"),
  spot("o-cards", "A fan of picture cards", "cards card sort match game"),
  spot("o-worksheet", "A worksheet on a clipboard with a pencil", "worksheet clipboard paper task form pencil"),
  spot("o-calculator", "A calculator and squared paper", "calculator maths math numbers calculate"),
  spot("o-timer", "A stopwatch timer", "timer time stopwatch clock minutes countdown"),
  spot("o-lightbulb", "A lightbulb", "idea ideas lightbulb think thinking key"),
  spot("o-speech", "Two overlapping speech bubbles", "talk speech discuss discussion conversation say"),
  spot("o-checklist", "A checklist on a clipboard with ticks", "checklist check list criteria ticks success aims"),
  spot("o-certificate", "A framed certificate", "certificate award achievement qualification well done"),
  spot("o-hard-hat", "A hard hat", "hard hat safety construction site ppe"),
  spot("o-first-aid", "A first aid kit", "first aid kit health safety emergency"),
  spot("o-hairdryer", "A hairdryer and a comb", "hairdryer hair dryer comb salon hairdressing"),
  // People
  spot("p-hand-up", "A student with a hand up", "hand up answer question ask volunteer"),
  spot("p-thinking", "A student thinking", "think thinking consider wonder question"),
  spot("p-writing", "A student writing at a desk", "write writing desk task work"),
  spot("p-reading", "A student reading a book", "read reading book"),
  spot("p-listening", "A student listening with headphones", "listen listening headphones audio"),
  spot("p-laptop", "A student in a wheelchair using a laptop", "laptop computer online student work"),
  spot("p-presenting", "A student presenting with one hand out", "present presenting presentation speak explain"),
  spot("p-pair", "Two students talking", "pair pairs partner talk talking"),
  spot("p-group", "Three students talking together", "group groups team talk discuss"),
  spot("p-tutor", "A tutor with a lanyard", "tutor teacher staff lecturer"),
  spot("p-hi-vis", "A student in hi-vis and a hard hat", "hi-vis safety construction site ppe worker"),
  // Kling 3.0 pictures (Clark 11 Dec 2026): flatter riso fills than the 4.0 set, kept
  // for places, objects and a few people scenes. Their words are reused across topics.
  scene("s-bus-stop", "A bus stop with a timetable and a shelter, no people", "bus stop bus stop shelter timetable travel journey transport wait waiting public transport"),
  scene("s-corner-shop", "The front of a corner shop, no people", "corner shop shop till customer small local buy buying money"),
  scene("s-gp-waiting", "A GP surgery waiting room with chairs and a reception desk, no people", "gp surgery waiting room clinic doctor appointment health waiting chairs reception"),
  scene("s-high-street-a", "A town high street on a dry day, shop fronts, a few people far off", "high street town centre shopping shops street city bradford walk"),
  scene("s-high-street-b", "A high street of small independent shops with awnings", "high street independent shops town centre shopping street awnings"),
  scene("s-park-a", "A park with a wide path, benches and autumn trees, no people", "park trees autumn outdoor walk path bench wellbeing nature"),
  scene("s-rank-cards-3", "Two people arranging blank paper cards on a table", "cards card rank ranking sort order priority diamond nine paper group"),
  scene("s-pair-talk-3b", "Students at a table talking, one gesturing, a laptop between them", "pair pairs partner talk talking discuss discussion conversation laptop table"),
  spot("p-carer", "A student in a headscarf, portrait", "carer care student headscarf hijab uniform portrait person"),
  spot("o-bike", "A bicycle", "bike bicycle transport travel cycle"),
  spot("o-bus-ticket", "A bus ticket and a bank card", "bus ticket travel journey transport money"),
  spot("o-calendar", "A wall calendar with dates", "calendar date dates plan schedule planning"),
  spot("o-coffee-cup", "A coffee cup", "coffee cup drink break café cafe tea"),
  spot("o-hairbrush", "A hairbrush", "hairbrush comb hair salon hairdressing brush"),
  spot("o-jigsaw", "A jigsaw puzzle", "jigsaw puzzle pieces game play"),
  spot("o-kettle", "A kettle", "kettle tea hot water kitchen"),
  spot("o-keys", "A set of keys", "keys key home lock door"),
  spot("o-letter", "An envelope and a letter", "letter envelope post mail write"),
  spot("o-map", "A folded street map", "map directions route town journey plan"),
  spot("o-money", "Coins and a note", "money coins notes pound cash budget"),
  spot("o-recipe-card", "A recipe card by a mixing bowl", "recipe card cook cooking food kitchen ingredients"),
  spot("o-shopping-bag", "A shopping bag with groceries", "shopping bag groceries shop food supermarket"),
  spot("o-till", "A till drawer with coins", "till cash register shop money cafe"),
  spot("o-toaster", "A toaster", "toaster toast breakfast kitchen"),
  spot("o-tool-box", "A toolbox", "toolbox tools toolkit work bench repair"),
  spot("o-trolley", "A supermarket trolley", "trolley supermarket shopping cart"),
  spot("o-umbrella", "An umbrella", "umbrella rain weather outdoor"),
  // Kling 3.0 batch two (Clark 11 Dec 2026): empty places and objects with no people in them.
  spot("o-pen", "A ballpoint pen across a notepad", "pen pens writing write notes notebook"),
  spot("o-clipboard", "A clipboard with a blank sheet", "clipboard paper form checklist list"),
  spot("o-car-key", "A car key fob", "car key keys vehicle driving drive"),
  spot("o-spanner", "An open-ended spanner", "spanner wrench tool tools repair engineering motor"),
  spot("o-hammer", "A claw hammer", "hammer tool tools construction build repair"),
  spot("o-drill", "A cordless drill", "drill tool tools construction power tool"),
  spot("o-chopping-board", "A chopping board with a knife", "chopping board knife kitchen cooking food prep"),
  spot("o-frying-pan", "A frying pan on a hob", "frying pan pan cooking hob kitchen food"),
  spot("o-building-blocks", "A small stack of building blocks", "building blocks blocks play childcare early years toy"),
  spot("o-toy-car", "A small toy car", "toy car play childcare early years"),
  spot("o-stopwatch", "A stopwatch", "stopwatch timer time timing sport race"),
  spot("o-scissors", "A pair of scissors", "scissors cutting craft cut"),
  spot("o-mop", "A mop and bucket", "mop bucket cleaning clean cleaner hygiene"),
  spot("o-thermometer", "A thermometer", "thermometer temperature heat health"),
  spot("o-measuring-tape", "A measuring tape", "measuring tape measure measuring tool construction"),
  spot("o-sticky-notes", "A pad of yellow sticky notes", "sticky notes note post-it reminder plan"),
  spot("o-paint-roller", "A paint roller in a tray", "paint roller paint decorating painting tray"),
  scene("s-salon-chair-empty", "An empty styling chair in a hair salon in front of a mirror", "salon hair hairdressing chair mirror barber styling"),
  scene("s-garage-bay", "A garage bay with a car on a lift and tools on the wall", "garage bay car vehicle motor mechanic workshop"),
  scene("s-cafe-counter", "A café counter with cups, a coffee machine and a till, empty", "cafe café counter coffee till hospitality serve service"),
  scene("s-changing-room", "A sports changing room with benches and lockers", "changing room lockers sport gym locker team"),
  scene("s-classroom", "An empty classroom with rows of desks and a whiteboard", "classroom class desks whiteboard lesson teaching school"),
  scene("s-care-lounge-empty", "A care home lounge with armchairs by a window, empty", "care home lounge armchairs care residential chairs room"),
  spot("o-ruler", "A plain wooden ruler with centimetre markings", "ruler rulers measure measuring length centimetres maths"),
];

const STORE = "/storage/v1/object/public/lesson-media/lessons/illustrations";

/** The stored address of one size of an illustration. Spots have no "host" size: they get "learner". */
export function illustrationUrl(id: string, size: IllustrationSize, base = supabaseUrl()): string {
  const kind = ILLUSTRATIONS.find((i) => i.id === id)?.kind ?? (id.startsWith("s-") ? "scene" : "spot");
  const s: IllustrationSize = kind === "spot" && size === "host" ? "learner" : size;
  return `${base}${STORE}/${id}-${s}.jpg`;
}

function supabaseUrl(): string {
  return (import.meta as { env?: Record<string, string> }).env?.VITE_SUPABASE_URL ?? "";
}

const STOP = new Set(["a", "an", "the", "and", "or", "of", "to", "in", "on", "at", "for", "with", "your", "you", "our", "we", "is", "are", "be", "it", "this", "that", "what", "how", "why", "who", "do", "does"]);

/**
 * One word's stem: plurals and "-ing" trimmed, so "playing" finds "play" and
 * "shopping" finds "shop" (a near miss in the first live test, 11 Dec 2026).
 */
const norm = (w: string) => {
  if (w.length > 5 && w.endsWith("ing")) {
    w = w.slice(0, -3);
    if (/([^aeiouslfz])\1$/.test(w)) w = w.slice(0, -1);
  }
  return w.length > 3 && w.endsWith("s") && !w.endsWith("ss") ? w.slice(0, -1) : w;
};

/** Lower-case words of some text, stemmed, small words dropped. */
export function wordsOf(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, " ")
    .split(/\s+/)
    .filter((w) => w && !STOP.has(w))
    .map(norm);
}

/**
 * The illustrations that fit some words, best first. A picture fits when at
 * least `min` of its words appear (default 2, or 1 for a one- or two-word
 * search), so a near miss is never offered as a match.
 */
export function matchIllustrations(text: string, opts: { kind?: IllustrationKind; min?: number } = {}): Illustration[] {
  const want = new Set(wordsOf(text));
  const min = opts.min ?? (want.size <= 2 ? 1 : 2);
  return ILLUSTRATIONS.filter((i) => !opts.kind || i.kind === opts.kind)
    .map((i) => ({ i, score: new Set(i.words.map(norm).filter((w) => want.has(w))).size }))
    .filter((x) => x.score >= min)
    .sort((a, b) => b.score - a.score)
    .map((x) => x.i);
}
