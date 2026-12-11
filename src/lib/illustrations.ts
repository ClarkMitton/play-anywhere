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
