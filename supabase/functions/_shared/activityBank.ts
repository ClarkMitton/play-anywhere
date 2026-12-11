// The activity bank for Create (docs/lessons/SHAPES.md).
//
// Each step in a session shape is a JOB (a starter, the main task, the hard
// case...). For each job the bank offers a menu; the topic type narrows it and
// the shape orders it by what it favours. The AI picks one activity, and for a
// swap step two more from the same menu, so a tutor has three to choose from.
//
// Printed pieces follow docs/lessons/PRINT-STYLE.md (public/print-kit). Paper is
// for learners to handle: cut, sort, rank, order, examine, act, make. An
// activity that needs printing says how to run it without ("paperless"); one
// with no paperless version is left out when nothing is printed.
//
// Plain TypeScript with no imports beyond the shapes' types, so the lesson-agent
// function, the Create page and the shapes test all load the same bank.

import type { ShapeId, StepKind } from "./sessionShapes.ts";

/** What kind of topic: it decides which activities make sense. */
export type TopicType = "method" | "language" | "judgement" | "knowledge";
export const TOPIC_TYPES: TopicType[] = ["method", "language", "judgement", "knowledge"];

export type Job = "starter" | "input" | "main" | "second" | "hard" | "make" | "check";

/**
 * How much reading and writing the learners can carry (docs/lessons/ACTIVITY-MAP.md).
 * The same activity can be the main task for one band and a two-minute starter
 * for another, or be done a simpler way, so the bank says so per band.
 */
export type Band = "pre" | "e1" | "e23" | "l1" | "l23";
export const BANDS: Band[] = ["pre", "e1", "e23", "l1", "l23"];
export const BAND_NAMES: Record<Band, string> = {
  pre: "Pre-Entry",
  e1: "Entry 1",
  e23: "Entry 2 and 3",
  l1: "Level 1",
  l23: "Level 2 and 3",
};

const LOW_BANDS: Band[] = ["pre", "e1", "e23"];
/** Written exam practice: only for courses assessed by written exams. */
const EXAM_WORK = ["exam_question", "exam_questions"];
/** Doing the conversation itself, first choice for a conversation skill. */
const CONVERSATION_WORK = ["role_play", "observed_practice", "ask_three", "dialogue_make"];

/** The band for a level as the Create page sends it ("ESOL Entry 2", "Level 1", "Pre-Entry"). */
export function bandOf(level?: string): Band {
  const l = String(level ?? "").toLowerCase();
  if (/pre-?\s?entry/.test(l)) return "pre";
  if (/entry\s*1/.test(l)) return "e1";
  if (/entry/.test(l)) return "e23";
  if (/level\s*1/.test(l) || !l.trim()) return "l1";
  return "l23";
}

/** The printed pieces in public/print-kit/print-kit.css. */
export type PrintPiece =
  | "big cards (9)"
  | "cards (12)"
  | "small cards with headings (18)"
  | "challenge ladder"
  | "strips with a trap"
  | "case file"
  | "role cards"
  | "mat"
  | "take-away card"
  | "worksheet";

export type Activity = {
  id: string;
  name: string;
  kind: StepKind;
  jobs: Job[];
  /** The content type on the learner screens (screen1). */
  type: string;
  /** The big screen's type when it differs (a clip plays there). */
  hostType?: string;
  topics: TopicType[];
  /** How much each shape favours it: 0 rarely, 1 happily, 2 first choice. */
  lean: Record<ShapeId, 0 | 1 | 2>;
  /** What is printed for it, when printing is on. */
  print?: PrintPiece;
  /** How it runs with nothing printed. Absent on a printed activity: left out with no printing. */
  paperless?: string;
  /** Only when a clip with a transcript was found. */
  needsVideo?: boolean;
  /** What to put on the screens and what learners do, for the model. */
  what: string;
  /**
   * Per band: false = not offered to these learners; words = how it is done
   * with them (added to "what"). A band not named gets the activity as written.
   */
  at?: Partial<Record<Band, false | string>>;
  /** Per band: the moments it is used at, when they differ from "jobs". */
  jobsAt?: Partial<Record<Band, Job[]>>;
  /** Bands it is a first choice for (how the course is assessed, say). */
  best?: Band[];
  /**
   * Where it has been used in a lesson built for a real class
   * (docs/lessons/WWW.md). Absent: not yet used in one. For the activity map
   * only; the model never sees it.
   */
  seen?: string;
};

const ALL: TopicType[] = ["method", "language", "judgement", "knowledge"];
const L = (race: 0 | 1 | 2, talk: 0 | 1 | 2, make: 0 | 1 | 2) => ({ race, talk, make });

export const BANK: Activity[] = [
  // ── Starters: need no explaining; on the screens as learners arrive ──
  {
    id: "closest_guess", name: "Closest guess wins", kind: "activity", jobs: ["starter"], type: "closest_number",
    topics: ["method", "knowledge", "judgement"], lean: L(2, 0, 1),
    at: {"pre": false, "e1": false, "e23": "the tutor reads the question aloud; the answer is a number learners can count or picture (coins, minutes, people)"},
    what: `closest_number on all three screens, identical: {"type":"closest_number","title":"...","question":"How many ...?","answer":42,"unit":"minutes","points":true}. A number question about the topic with a surprising answer; "answer" is the real figure as a plain number (no words, no commas), "unit" is its unit ("minutes", "people", "%"). Each learner types one guess on their own screen; the big screen shows the guesses and the tutor reveals the real figure and the closest three score 3, 2 and 1. Never a legal, safety or medical figure stated as fact.`,
  },
  {
    id: "picture_puzzle", name: "What's going on here?", kind: "talk", jobs: ["starter"], type: "designed_slide",
    topics: ALL, lean: L(1, 2, 1),
    at: {"pre": "the tutor asks it aloud; learners answer in single words or by pointing; nothing to read", "e1": "the tutor asks it aloud; answers are single words or a short phrase"},
    seen: "Picture-led openers in both Entry 1 lessons (Our Flat, Our First Flat)",
    what: `designed_slide layout "question" with image_search on all three screens: a picture that raises the session's question, "What's going on here?". Pairs guess for a minute.`,
  },
  {
    id: "odd_one_out", name: "Odd one out", kind: "talk", jobs: ["starter"], type: "designed_slide",
    topics: ALL, lean: L(1, 2, 1),
    at: {"pre": false, "e1": "four single words already known, each read aloud; learners say which one and point", "e23": "four words or short phrases; the reason uses a frame on screen ('... is different because ...')"},
    seen: "A quiz question at ESOL Pre-Entry (Daily Routines); 'odd one out with a reason' was the harder task at ESOL Level 1",
    what: `designed_slide layout "steps" on all three screens: four items (points), "Which is the odd one out, and why?" Any answer can be right with a good reason.`,
  },
  {
    id: "one_word", name: "Name one", kind: "activity", jobs: ["starter"], type: "word_cloud",
    topics: ["knowledge", "judgement", "language"], lean: L(1, 1, 1),
    at: {"pre": false, "e1": "one runner per table types one word; the tutor reads the question aloud", "e23": "one word each; spelling does not matter"},
    seen: "Word clouds from Entry 2 up (Adjectives, Us vs AI); runners typing for a table at Pre-Entry and Entry 2",
    what: `word_cloud on all three screens: "Name one ..." from the topic itself, in the setting (one thing in a kitchen that can spread germs; one thing a receptionist says to a caller), one or two words each; the words gather hidden (a count only) until the tutor reveals the cloud, which then shows what the room already knows. teacher_says gives the question to ask when it appears ("Why is that the biggest word?"). Never a mood or feelings word unless feelings are the topic.`,
  },
  {
    id: "real_case", name: "A real case", kind: "talk", jobs: ["starter"], type: "designed_slide",
    topics: ["judgement", "knowledge"], lean: L(0, 1, 2),
    at: {"pre": false, "e1": "two lines of six words at most, read aloud; the photo carries the story", "e23": "two short lines, read aloud once"},
    what: `designed_slide layout "split" with image_search on all three screens: a realistic case in two short lines (made-up people), "What went wrong?"`,
  },
  {
    id: "mystery_object", name: "Mystery object", kind: "talk", jobs: ["starter"], type: "designed_slide",
    topics: ["knowledge", "language", "method"], lean: L(1, 1, 1),
    at: {"pre": "the tutor gives spoken clues one at a time; learners guess aloud", "e1": "spoken clues; learners guess aloud"},
    seen: "Clue guessing at ESOL Pre-Entry (Jobs, Places and Skills)",
    what: `designed_slide layout "question" with image_search of a close-up on all three screens: "What is it? What is it for?" Pairs guess; the tutor reveals.`,
  },
  {
    id: "true_or_myth", name: "True or myth?", kind: "talk", jobs: ["starter"], type: "designed_slide",
    topics: ["knowledge", "judgement"], lean: L(2, 1, 0),
    at: {"pre": "four words at most, read aloud twice; thumbs up or down", "e1": "six words at most, read aloud; thumbs up or down"},
    seen: "True or false read aloud at ESOL Pre-Entry and Entry 1 (Daily Routines, Our Flat)",
    what: `designed_slide layout "statement" on all three screens: one surprising claim about the topic, "True or myth? Thumbs up or down." The tutor reveals after E3, not now.`,
  },

  // ── Input (E1): one way in to the new learning ──
  {
    id: "watch_with_task", name: "Watch with a task", kind: "video", jobs: ["input"], type: "designed_slide", hostType: "youtube",
    topics: ALL, lean: L(2, 2, 2), needsVideo: true,
    at: {"pre": "at most one minute of the clip, with actions to copy; one thing to watch for, said aloud", "e1": "at most two minutes; one or two things to watch for, six words each", "e23": "at most three minutes; two watching questions"},
    seen: "Clips cut to 30 seconds at ESOL Pre-Entry ('the rest is too fast'); 8 minutes was too long at Entry; act-along clips at Pre-Entry",
    what: `youtube on the host: one clip from VIDEOS, trimmed with &start= and &end= to at most 4 minutes, chosen from its transcript. screen1 and screen2: designed_slide layout "question", kicker "Watch for", two or three watching questions as points.`,
  },
  {
    id: "read_aloud_case", name: "A case read aloud", kind: "slide", jobs: ["input"], type: "designed_slide",
    topics: ["judgement", "knowledge", "language"], lean: L(1, 1, 2),
    at: {"pre": false, "e1": false, "e23": "four short sentences, read twice; one thing to listen for each time"},
    what: `designed_slide layout "split" with image_search on the host: a realistic case in two lines; the tutor reads the rest from teacher_says. screen1 and screen2: designed_slide layout "question", kicker "Listen for", two or three questions.`,
  },
  {
    id: "worked_example", name: "Worked example", kind: "slide", jobs: ["input"], type: "designed_slide",
    topics: ["method"], lean: L(1, 1, 2),
    at: {"pre": false, "e1": "three steps, each a number or three words, said aloud as it is shown", "e23": "four steps of six words at most"},
    seen: "Worked sums at Level 1 (Ohm's Law)",
    what: `designed_slide layout "steps" on all three screens: one worked example, step by step (points). The tutor stops before the last step: "What comes next?" Learner screens add "Predict the next step" in "text".`,
  },
  {
    id: "model_dialogue", name: "Model dialogue", kind: "slide", jobs: ["input"], type: "designed_slide",
    topics: ["language"], lean: L(1, 2, 1),
    at: {"pre": "two lines only (a question and its answer), said by the tutor, then everyone, then pairs", "e1": "four lines of six words at most; the tutor models it twice before pairs read"},
    seen: "Models and act-along at ESOL Pre-Entry and Entry 1 (This Is Me, My Dream Home)",
    what: `designed_slide layout "steps" on all three screens: a short model dialogue (four lines as points, each starting with who speaks). The tutor reads it with a learner; then pairs read it.`,
  },
  {
    id: "demo_hook", name: "What am I doing?", kind: "talk", jobs: ["starter"], type: "designed_slide",
    topics: ["method", "knowledge", "judgement"], lean: L(1, 1, 2),
    seen: "Mime and guess before the words at Entry 1 (Our First Flat)",
    what: `Practical demonstration (LEAD Launch): the tutor does something real without explaining it (a technique, a check, a mistake on purpose); learners watch, then guess with their partner what was done and why. designed_slide layout "question" on all three screens: "What am I doing, and why?" The tutor note says exactly what to show.`,
  },
  {
    id: "have_a_go", name: "Have a go first", kind: "paper", jobs: ["input"], type: "designed_slide",
    topics: ["method", "language", "knowledge"], lean: L(1, 1, 2),
    at: {"pre": "a practical try with real objects, no paper; the tutor watches and names what went well", "e1": "a practical try, or one line on the table"},
    what: `Practical activity (LEAD Establish; "do it before being told"): learners try the task before anyone shows them how, in pairs on paper, a mini whiteboard or with the real things on the table, then compare attempts; the teaching at E3 follows from what they tried. designed_slide layout "question" on all three screens with the task in one line and "No help yet: what would you try?", timer_secs on the host.`,
  },
  {
    id: "guided_research", name: "Guided research", kind: "activity", jobs: ["input"], type: "padlet",
    topics: ["knowledge", "judgement"], lean: L(1, 1, 2),
    at: {"pre": false, "e1": false, "e23": false},
    what: `Guided research (LEAD Establish): pairs look up three set questions on their phones or tablets (name one or two trusted sources by name, such as NHS, GOV.UK or BBC Bitesize, never a link), then post one finding each on the message wall. padlet on all three screens with the three questions in the question.`,
  },
  {
    id: "structured_reading", name: "Read and find", kind: "paper", jobs: ["input"], type: "designed_slide",
    topics: ["knowledge", "judgement", "language"], lean: L(1, 1, 2), print: "worksheet",
    paperless: `The short text on the big screen in two parts; pairs answer the questions in their books.`,
    at: {"pre": false, "e1": false, "e23": "a text of 60 to 90 words in short sentences with a picture; five find-it questions"},
    seen: "Reading for instructions at ESOL Entry 2 (Phantom: Escape the Theatre)",
    what: `Structured reading (LEAD Establish): a short text (150 to 250 words, at the level) with questions that send learners back into it to find, then explain. designed_slide layout "steps" on all three screens with the questions, timer_secs on the host. The worksheet's first item is "Text: ..." (the whole text), then the questions.`,
  },
  {
    id: "tutor_demo", name: "Watch me do it", kind: "slide", jobs: ["input"], type: "designed_slide",
    topics: ["method", "judgement", "knowledge"], lean: L(1, 1, 2),
    at: {"pre": "three steps, each with a gesture; learners copy each step as it is shown", "e1": "three or four steps of three words; learners copy or tick"},
    seen: "Act-along at ESOL Pre-Entry (Daily Routines, This Is Me)",
    what: `designed_slide layout "steps" on all three screens: the tutor shows it live (a technique, a check, a conversation) while learners tick off each step as they see it (points). Learner screens add "Spot each step" in "text"; the tutor note says exactly what to show.`,
  },
  {
    id: "picture_story", name: "Picture story", kind: "slide", jobs: ["input"], type: "designed_slide",
    topics: ["judgement", "language", "knowledge"], lean: L(1, 2, 1),
    at: {"pre": "three beats of three words; the tutor tells it with actions", "e1": "three beats of six words at most"},
    what: `host: designed_slide layout "split" with image_search: one picture and three short beats of a story (points); the tutor tells it, stopping before the last beat. screen1 and screen2: designed_slide layout "question", no photo: "What happens next? Tell your partner."`,
  },
  {
    id: "marketplace", name: "Marketplace", kind: "paper", jobs: ["input"], type: "designed_slide",
    topics: ["knowledge", "judgement"], lean: L(1, 1, 2), print: "cards (12)",
    at: {"pre": false, "e1": false, "e23": "each card is one short sentence with its emoji; the three questions are read aloud first"},
    what: `Marketplace: fact cards are spread round the tables; pairs walk, read and collect the answer to three questions. designed_slide layout "steps" on all three screens with the three questions, timer_secs on the host. List the cards in printables.`,
  },

  // ── Seen in the lessons built for Pre-Entry, Entry and ESOL classes, and missing
  //    from the bank until the activity map (docs/lessons/ACTIVITY-MAP.md) ──
  {
    id: "spin_and_say", name: "Spin and say", kind: "activity", jobs: ["main", "second"], type: "wheel_spinner",
    topics: ["language", "knowledge"], lean: L(1, 2, 1),
    at: { pre: "the items are single words already taught; the frame is three words; the tutor says it first", e1: "the items are words or two-word phrases already taught", l23: false },
    seen: "The wheel as a speaking prompt at ESOL Pre-Entry, Entry 1 and Entry 2 and 3 (Daily Routines, My Dream Home, Adjectives)",
    what: `wheel_spinner on all three screens with 6 to 8 words or short phrases already taught as the items: the wheel picks one and the pair says a sentence with it (or says what it is for), using the frame in the prompt ("Say: I have a ..."). Each pair has three turns.`,
  },
  {
    id: "act_it_out", name: "Act it, guess it", kind: "talk", jobs: ["starter", "second"], type: "designed_slide",
    topics: ["language", "method", "knowledge"], lean: L(2, 1, 1),
    at: { pre: "the table says the one word; no sentence needed", l1: false, l23: false },
    seen: "Acting and guessing at ESOL Pre-Entry (Jobs) and Entry 1 (Our First Flat)",
    what: `designed_slide layout "question" on all three screens: "Act it. Your table guesses." One learner per table acts a word, a job or a step that has been taught, without speaking; the table guesses it and says it in a sentence. Three or four turns; the tutor shows each actor what to act (listed in the tutor note, never on screen).`,
  },
  {
    id: "draw_what_you_hear", name: "Draw what you hear", kind: "activity", jobs: ["main", "second"], type: "whiteboard",
    topics: ["language", "knowledge", "method"], lean: L(1, 1, 2),
    at: {
      pre: "three things to draw, said one at a time, each already taught",
      e1: "four or five things, said one at a time",
      l1: "the harder way round: pairs write words-only instructions for it, another pair draws from them, then they compare with the real thing",
      l23: "the harder way round: pairs write words-only instructions for it, another pair draws from them, then they compare with the real thing",
    },
    seen: "Picture dictation at ESOL Pre-Entry (Daily Routines, This Is Me); writing instructions for another team to draw at Level 2 (Cut It in Half)",
    what: `whiteboard on all three screens, title = what to draw: the tutor says or reads a description that uses what was taught (a room, a route, a set-up, an order); each pair draws it and sends it; then everyone compares with the real thing.`,
  },
  {
    id: "ask_three", name: "Ask three people", kind: "talk", jobs: ["main", "second"], type: "designed_slide",
    topics: ["language"], lean: L(0, 2, 1),
    at: { pre: "one question only; the answers are one word", e1: "two questions; answers with the frame on screen" },
    seen: "Partner interviews at ESOL Entry 1 (My Dream Home); an information gap at ESOL Entry 2 (Adjectives 2)",
    what: `designed_slide layout "question" on all three screens with one or two questions and the answer frame: each learner asks three different people and remembers (or notes) the answers, then tells their partner what one person said. Never questions about a classmate's body, family or past. timer_secs on the host.`,
  },
  {
    id: "stop_me", name: "Stop me when it goes wrong", kind: "talk", jobs: ["hard"], type: "designed_slide",
    topics: ALL, lean: L(1, 1, 1),
    at: { pre: "one mistake at a time, big and visible; learners call Stop and show the right way with their hands", e1: "one mistake at a time; learners call Stop and say the right way in a few words" },
    seen: "Planted mistakes to find at Entry 1 (Our Flat) and Level 2 (Patient Zero); learners acting out their own card to test it at Entry 1",
    what: `designed_slide layout "question" on all three screens: "Stop me when it goes wrong." The tutor does it (or says it) with ONE mistake from the MISTAKES; learners call "Stop!" when they see it, then one shows or says the right way. Two or three rounds. The tutor note says exactly what to do wrong each time.`,
  },

  // ── Main and second tasks (A1, A2, A4) ──
  {
    id: "diamond_nine", name: "Diamond nine", kind: "paper", jobs: ["main", "second"], type: "designed_slide",
    topics: ["judgement", "knowledge"], lean: L(0, 2, 1), print: "big cards (9)",
    paperless: `The tutor writes the nine items on the board (or reads them out twice); the slide shows the task; pairs write their top three in order in their books.`,
    at: {"pre": false, "e1": false, "e23": "each card is three words and its emoji; read all nine aloud first; pairs say why with 'because'"},
    seen: "Level 1 adults (The Jigsaw) and Level 2 (Camera On)",
    what: `Diamond nine: pairs rank nine cards in a diamond (1 most important, then 2, 3, 2, 1). No single right answer, so they must argue. designed_slide layout "steps" on all three screens: the task and "Be ready to defend your top card", timer_secs on the host. List the nine cards in printables.`,
  },
  {
    id: "sort_piles", name: "Sort into piles", kind: "paper", jobs: ["main", "second"], type: "designed_slide",
    topics: ALL, lean: L(1, 1, 2), print: "small cards with headings (18)",
    paperless: `The headings on the big screen; pairs draw the columns in their books and write each item in the right one.`,
    at: {"pre": "two piles only; each card is an emoji and one word; the tutor names each card aloud", "e1": "two or three piles; cards of one to three words with an emoji", "e23": "three piles; cards of six words at most"},
    seen: "Tick or cross sorting at Entry 1 (Our Flat); table sorts at ESOL Entry 2 (Comparatives); group sorts at Level 1 (Ohm's Law)",
    what: `Sort into piles: pairs sort 12 to 15 cards under 3 or 4 headings, one or two cards deliberately tricky. designed_slide layout "compare" (or "steps") on all three screens with the headings and the task, timer_secs on the host. List the headings and cards in printables.`,
  },
  {
    id: "card_match_race", name: "Card match race", kind: "paper", jobs: ["main", "second"], type: "designed_slide",
    topics: ["knowledge", "language", "method", "judgement"], lean: L(2, 0, 1), print: "cards (12)",
    at: {"pre": "picture (emoji) to word, six pairs, words already taught and said aloud", "e1": "picture to word, or word to a three-word meaning", "e23": "word to meaning, or question to answer, six words at most"},
    seen: "Matching at every level from ESOL Pre-Entry to Level 1; at Level 1 hairdressing 'the competition worked best' (the one lesson with feedback from the room)",
    what: `Card match race: six pairs of cards (a word and its meaning, a problem and its answer, a situation and the right action); first pair or team to match all six correctly wins. designed_slide layout "statement" on all three screens with the rules, timer_secs on the host. List the pairs in printables.`,
  },
  {
    id: "sequence_strips", name: "Put it in order", kind: "paper", jobs: ["main", "second"], type: "designed_slide",
    topics: ["method", "language", "judgement"], lean: L(1, 1, 1), print: "strips with a trap",
    paperless: `The strips on the big screen labelled A to F, jumbled; pairs write the order and which to bin.`,
    at: {"pre": "five strips, each an emoji and one or two words; no decoys", "e1": "five strips of three words; no decoys", "e23": "five strips of six words at most, one decoy"},
    seen: "Jumbled strips at Level 2 (Camera On); unjumbling sentences at ESOL Entry 2, dropped at Entry 1 as too hard",
    what: `Put it in order: jumbled strips (a method, a dialogue, a procedure) with one or two decoys to bin ("bin 2"). designed_slide layout "steps" on all three screens: the task and how many to bin, timer_secs on the host. List the strips and the decoys in printables.`,
  },
  {
    id: "case_file", name: "Case file", kind: "paper", jobs: ["main", "second"], type: "designed_slide",
    topics: ["judgement", "knowledge"], lean: L(1, 1, 2), print: "case file",
    paperless: `The four exhibits on the big screen one after another; pairs note what each tells them.`,
    at: {"pre": false, "e1": false, "e23": "four exhibits, each one short sentence with its emoji; the fourth is the red herring"},
    seen: "Level 2 and 3 (Us vs AI); envelope puzzles at ESOL Entry 2 (Phantom)",
    what: `Case file: an envelope per table with four exhibits (a log, a message, a record, a note), one a red herring; pairs work out what happened and what should have happened. designed_slide layout "steps" on all three screens with what to find, timer_secs on the host. List the exhibits in printables.`,
  },
  {
    id: "challenge_ladder", name: "Challenge ladder", kind: "paper", jobs: ["main", "second"], type: "designed_slide",
    topics: ["method", "knowledge", "language"], lean: L(1, 0, 2), print: "challenge ladder",
    paperless: `Bronze, silver and gold questions on the big screen; pairs climb as far as they can in their books.`,
    at: {"pre": false, "e1": "each question is one sum or a one-word gap; the tutor reads Bronze aloud", "e23": "questions of one line each"},
    seen: "One task at two levels: ESOL Entry 2 and Level 1 (Phantom Language Escape Room)",
    what: `Challenge ladder: questions that get harder, bronze, silver, gold, then boss cards for pairs who finish (the stretch). designed_slide layout "steps" on all three screens with the rules, timer_secs on the host. List the questions by level in printables.`,
  },
  {
    id: "practice_sheet", name: "Practice that climbs", kind: "paper", jobs: ["main", "second"], type: "designed_slide",
    topics: ["method", "language", "knowledge", "judgement"], lean: L(1, 1, 2), print: "worksheet",
    paperless: `The questions on the big screen by level; learners answer in their books and climb as far as they can.`,
    at: {"pre": false, "e1": "gap fills with a word bank and pictures; lines of six words at most", "e23": "gap fills, then build a sentence; lines of six words at most"},
    seen: "Gap fills in ESOL Pre-Entry quizzes; a gap-fill race at Level 1 hairdressing (Salon)",
    what: `Practice that climbs (LEAD Apply: questions of increasing challenge): a worksheet that starts with one worked example ("Example: ..."), then 8 to 10 questions in three levels (Bronze, Silver, Gold) and one or two Boss questions for fast finishers. Method: calculations or procedures. Language: gap fills, then build a sentence, then write your own. Judgement or knowledge: short scenarios ("What should Dev do first?") that get harder. designed_slide layout "steps" on all three screens: start at bronze, check with your partner, climb. timer_secs on the host.`,
  },
  {
    id: "case_study_sheet", name: "Case study", kind: "paper", jobs: ["main", "second", "make"], type: "designed_slide",
    topics: ["judgement", "knowledge", "language"], lean: L(0, 2, 2), print: "worksheet",
    paperless: `The case on the big screen; pairs answer the questions in their books.`,
    at: {"pre": false, "e1": false, "e23": "a case of 50 to 70 words in short sentences; four questions"},
    what: `Case study (LEAD Apply: scenario-based; Demonstrate when it is the final product): a worksheet whose first item is "Case: ..." (a realistic case, 100 to 180 words, made-up people), then 6 to 8 questions that climb from what happened, to why, to what should be done and how you would justify it. designed_slide layout "question" on all three screens with the case's headline and "Read it, then answer", timer_secs on the host.`,
  },
  {
    id: "role_play", name: "Role play", kind: "talk", jobs: ["main", "second", "hard"], type: "designed_slide",
    topics: ["language", "judgement"], lean: L(0, 2, 1), print: "role cards",
    paperless: `The scene and both roles' goals on the big screen; pairs choose who is who. A secret is never on a screen: the tutor whispers it to that role (or hands it over on a slip).`,
    at: {"pre": false, "e1": "no secret: each card is who you are and the two lines to say; the tutor models it first", "e23": "each card is who you are and what you want; the phrases to use stay on the big screen"},
    seen: "Level 1 (The Jigsaw; Customer Service, acted at reception); partner interviews at ESOL Entry 1; at Entry 2 it 'needs two confident' speakers per table",
    what: `Role play: two (or four) role cards, each with a goal and a secret the other does not know; pairs act it, then swap. designed_slide layout "question" on all three screens with the scene, timer_secs on the host. List the roles in printables.`,
  },
  {
    id: "buzzer_round", name: "Buzzer round", kind: "activity", jobs: ["main", "second"], type: "quiz_buzzer",
    topics: ["knowledge", "method", "language", "judgement"], lean: L(2, 0, 0),
    at: {"pre": false, "e1": false, "e23": "the tutor reads each question aloud twice; answers are one word or a number"},
    seen: "Level 1, Level 2 and staff only (Salon, Patient Zero, SEND 3)",
    what: `quiz_buzzer on all three screens, 5 or 6 questions that APPLY the ideas to cases (not recall; for a judgement topic, "What do you do first when ...?"), short answers. Leave team1_name and team2_name empty.`,
  },
  {
    id: "team_whiteboard", name: "Team whiteboard", kind: "activity", jobs: ["main", "second", "make"], type: "whiteboard",
    topics: ALL, lean: L(2, 0, 1),
    at: {"pre": "draw it, tick it or join it with a line; no writing needed", "e1": "draw it or label it with single words"},
    seen: "Drawing on a board or a picture from ESOL Pre-Entry to GCSE; 'drawing counts as writing'",
    what: `whiteboard on all three screens, title = a challenge to draw or label (image_search if it needs a picture to draw on). Each team or pair sends one drawing; the tutor compares them.`,
  },
  {
    id: "photo_markup", name: "Circle it on the photo", kind: "activity", jobs: ["main", "second"], type: "whiteboard",
    topics: ["judgement", "knowledge"], lean: L(1, 0, 2),
    at: {"pre": "tick what is right and cross what is wrong on the photo", "e1": "tick what is right, cross what is wrong, and say why"},
    jobsAt: {"pre": ["main", "second", "hard"], "e1": ["main", "second", "hard"]},
    seen: "Entry 1 (Our Flat: planted mistakes) to Level 2 (Patient Zero: six mistakes); at Level 1 free circling 'told them nothing', so say exactly what to mark",
    what: `whiteboard on all three screens with image_search of the scene: "Circle what is wrong, and label why" (learners draw on the photo and send it).`,
  },
  {
    id: "wheel_defend", name: "The wheel picks your case", kind: "activity", jobs: ["second"], type: "wheel_spinner",
    topics: ALL, lean: L(1, 2, 0),
    at: {"pre": false, "e1": false, "e23": "the wheel holds six short situations of four words; the table says what to do, using a frame"},
    seen: "A wheel picking the case or client a table must deal with, at Level 1 and Level 2 (Customer Service, Patient Zero, The Five Parties)",
    what: `wheel_spinner on all three screens with 6 to 8 short cases as the items, two to four words each (a client, a situation, a fault): the wheel picks the case each table must deal with; they agree what to do and defend it to the room ("We would ... because ...").`,
  },
  {
    id: "message_wall", name: "Message wall", kind: "activity", jobs: ["second", "make"], type: "padlet",
    topics: ALL, lean: L(1, 1, 1),
    at: {"pre": "one runner per table types one or two words, copying a model on the big screen", "e1": "one sentence per pair, with the frame and an example in the question", "e23": "two or three sentences, with an example in the question"},
    seen: "Every level: a runner types a name and country at Pre-Entry (This Is Me); one sentence at Entry; a customer explanation at Level 1 (Engines)",
    what: `padlet on all three screens: each pair posts its answer to a new case or question, in a sentence or two; the tutor reads out the best.`,
  },
  {
    id: "spot_the_fakes", name: "Spot the fakes", kind: "paper", jobs: ["main", "second"], type: "designed_slide",
    topics: ["knowledge", "judgement"], lean: L(2, 1, 1), print: "cards (12)",
    paperless: `Six statements on the big screen as points, two of them false; pairs write the two fakes and why.`,
    at: {"pre": false, "e1": false, "e23": "statements of five words at most; pairs read them aloud to each other"},
    what: `Spot the fakes: twelve statement cards (facts, or pieces of advice for a judgement topic), three are false or bad advice; pairs find them and correct them. designed_slide layout "statement" on all three screens with the task, timer_secs on the host. List the twelve statements in printables, ending each false one with "(fake)" (not printed), and name the three fakes in watch_for.`,
  },
  {
    id: "organiser", name: "Graphic organiser", kind: "paper", jobs: ["main", "second"], type: "designed_slide",
    topics: ["knowledge", "judgement"], lean: L(0, 1, 2), print: "mat",
    paperless: `Pairs draw the organiser in their books from the big screen.`,
    at: {"pre": false, "e1": "a spider diagram filled with single words or drawings", "e23": "two columns or a spider diagram, single words"},
    seen: "Spider diagrams at Entry 1 (Our First Flat); a table split into two columns at Level 1 (Salon)",
    what: `Graphic organiser: a mat (a Venn, cause and effect, or before / during / after) that pairs fill with what they learned. designed_slide layout "compare" or "steps" on all three screens showing its shape, timer_secs on the host. Name the organiser in printables.`,
  },
  {
    id: "speed_explain", name: "30-second explain", kind: "talk", jobs: ["second", "hard"], type: "designed_slide",
    topics: ["language", "knowledge", "method"], lean: L(1, 2, 0),
    at: {"pre": false, "e1": false, "e23": "say three sentences with the frame on screen, then swap"},
    what: `designed_slide layout "question" on all three screens: "Explain ... to your partner in 30 seconds. Swap." Two rounds with a different prompt, timer_secs on the host.`,
  },

  // ── The hard case (A3, A4): which is best, and why? ──
  {
    id: "take_a_side", name: "Take a side", kind: "talk", jobs: ["hard"], type: "designed_slide",
    topics: ["judgement"], lean: L(1, 2, 0),
    at: {"pre": false, "e1": false, "e23": "two sides of one short line each; learners move to a side and say one reason with 'I think ... because ...'"},
    seen: "Walking to a corner and agreeing a reason at GCSE (Santa's Data Lab)",
    what: `designed_slide layout "compare" on all three screens: two sides of a hard case; learners pick a side, give a reason, and may move if persuaded.`,
  },
  {
    id: "spot_the_mistake", name: "Spot the mistake", kind: "talk", jobs: ["hard"], type: "designed_slide",
    topics: ["method", "language", "knowledge"], lean: L(1, 1, 2),
    at: {"pre": false, "e1": "three lines, each a number or three words; learners point to the wrong one", "e23": "three or four short lines"},
    seen: "Right and wrong worked sums at Level 1 (Ohm's Law)",
    what: `designed_slide layout "steps" on all three screens: a worked answer or a piece of work as numbered points, one step per point, with one real mistake (from the MISTAKES) in one point; "Which line is wrong? Explain it and put it right." Learner screens add the job in "text".`,
  },
  {
    id: "best_answer", name: "Best answer", kind: "talk", jobs: ["hard"], type: "designed_slide",
    topics: ALL, lean: L(1, 1, 1),
    at: {"pre": false, "e1": false, "e23": "two answers of six words each; learners choose and say why with 'because'"},
    seen: "ESOL Entry 2 (Adjectives: 'clever and thoughtful both look right')",
    what: `designed_slide layout "question" on all three screens: a hard case where two answers both look right; "Which is best, and why?" timer_secs on the host.`,
  },
  {
    id: "what_next", name: "What would you do next?", kind: "talk", jobs: ["hard"], type: "designed_slide",
    topics: ["judgement"], lean: L(0, 1, 2),
    at: {"pre": false, "e1": false, "e23": "the twist in one short line, read aloud"},
    what: `designed_slide layout "question" on all three screens: a twist on the case ("And then ..."); pairs decide what to do next and why, then compare.`,
  },
  {
    id: "team_huddle", name: "Team huddle", kind: "talk", jobs: ["hard"], type: "designed_slide",
    topics: ALL, lean: L(2, 0, 0),
    at: {"pre": false, "e1": false, "e23": "the case in two short lines, read aloud; the answer is said, not written"},
    what: `designed_slide layout "question" on all three screens: one hard case; each team agrees one answer with a reason in 2 minutes; the better reason wins the point. timer_secs on the host.`,
  },

  // ── Make it (D1): something of their own, against criteria ──
  {
    id: "take_away_card", name: "Take-away card", kind: "paper", jobs: ["make"], type: "designed_slide",
    topics: ALL, lean: L(1, 1, 2), print: "take-away card",
    paperless: `The card's sections on the big screen; learners copy and fill them in their books, then photograph the page.`,
    at: {"pre": "three boxes to draw in or tick, one word each, and their name", "e1": "three sections of one starter each; ticks for the checks", "e23": "sections with short starters"},
    seen: "Level 2 (Camera On)",
    what: `Take-away card: each learner fills a card of their own (numbered sections with starters) and keeps it; an amber checklist of the criteria at the bottom. designed_slide layout "steps" on all three screens: what goes on it (the criteria), timer_secs on the host. Describe the card's sections and checklist in printables.`,
  },
  {
    id: "write_rules", name: "Three rules", kind: "paper", jobs: ["make"], type: "designed_slide",
    topics: ["judgement", "knowledge"], lean: L(0, 2, 1),
    at: {"pre": false, "e1": "three rules as three drawings with one word each", "e23": "three rules of six words at most"},
    what: `designed_slide layout "steps" on all three screens: "Write three rules for someone new", with what good rules look like (the criteria), timer_secs on the host. Written on paper or a mini whiteboard (say "paper or a whiteboard" on the screens; nothing is printed).`,
  },
  {
    id: "briefing", name: "30-second briefing", kind: "talk", jobs: ["make"], type: "designed_slide",
    topics: ["language", "judgement"], lean: L(0, 2, 1),
    at: {"pre": false, "e1": "two sentences with the frame on screen", "e23": "three sentences with the frame on screen"},
    what: `designed_slide layout "steps" on all three screens: "Give a 30-second briefing to your partner", with what a good briefing has (the criteria).`,
  },
  {
    id: "exam_question", name: "Write the exam question", kind: "paper", jobs: ["make"], type: "designed_slide",
    topics: ["method", "knowledge"], lean: L(1, 1, 1),
    at: {"pre": false, "e1": false, "e23": false},
    what: `designed_slide layout "steps" on all three screens: pairs write one exam-style question with its answer and how many marks, then swap and answer another pair's. The criteria for a good question, timer_secs on the host. Written on paper or a mini whiteboard (say "paper or a whiteboard" on the screens; nothing is printed).`,
  },
  {
    id: "mini_boards", name: "Mini whiteboards quiz", kind: "check", jobs: ["make"], type: "whiteboard",
    topics: ["method", "knowledge", "language"], lean: L(2, 1, 1),
    at: {"pre": "answers are a drawing, a tick or a cross, or a number; the tutor reads every question", "e1": "answers are one word or a number"},
    seen: "Number and picture dictation at ESOL Pre-Entry (This Is Me, Daily Routines)",
    what: `Mini whiteboards quiz (LEAD Demonstrate): 5 or 6 short questions, one at a time, read by the tutor and shown in the whiteboard title; every learner writes the answer on the drawing pad and sends it (or holds up a mini whiteboard), so the tutor sees every answer at once. whiteboard on all three screens, title = "Question 1 of 6: ..." with the others listed in the tutor note.`,
  },
  {
    id: "exam_questions", name: "Exam-style questions", kind: "paper", jobs: ["make"], type: "designed_slide",
    topics: ["method", "knowledge", "judgement", "language"], lean: L(1, 1, 2), print: "worksheet",
    paperless: `The questions on the big screen with their marks; learners answer alone in their books.`,
    at: {"pre": false, "e1": false, "e23": false},
    seen: "A peer-marked exam question at Level 2 dental (Patient Zero); an exam answer at GCSE (Santa's Data Lab)",
    what: `Exam-style questions (LEAD Demonstrate): a worksheet of 6 to 8 questions as the course's assessment asks them, each with its marks in brackets ("(2 marks)"), from a 1-mark recall question to a 4 to 6-mark explain or evaluate question. Learners answer alone, so the tutor sees what each can do. designed_slide layout "steps" on all three screens: answer alone, show your working, timer_secs on the host. The mark scheme is NOT printed: it goes on the big screen at D2.`,
  },
  {
    id: "observed_practice", name: "Do it, partner observes", kind: "talk", jobs: ["make"], type: "designed_slide",
    topics: ALL, lean: L(1, 2, 2), print: "role cards",
    paperless: `The new case on the big screen and the observer's ticks on the learner screens; pairs swap and the tutor gives a second case aloud.`,
    at: { pre: "two or three picture checks; the tutor does it first", e1: "three checks, read aloud; the tutor does it first" },
    seen: "Acting the client's visit at reception, planned first, at Level 1 hairdressing (Customer Service)",
    what: `designed_slide layout "steps" on all three screens: each learner does it for real (the conversation with a new made-up client or customer, the technique, the check) while a partner observes and ticks each criterion (points, 3 to 5, the same ones D2 uses), then they swap; the observer says one thing done well and one to improve. A new case card per pair, so it is not the one practised: list the case cards (who the made-up person is and what they need) in printables. timer_secs on the host.`,
  },
  {
    id: "team_product", name: "Team product", kind: "paper", jobs: ["make"], type: "designed_slide",
    topics: ALL, lean: L(2, 0, 1),
    at: {"pre": false, "e1": false, "e23": "a poster with three pictures and labels; three checks to tick"},
    what: `designed_slide layout "steps" on all three screens: each team makes the product (a plan, a guide, a checklist) on paper or a whiteboard against 4 or 5 criteria (points), a point each; the other team scores it at D2 with the same criteria. timer_secs on the host.`,
  },
  {
    id: "dialogue_make", name: "Write and perform", kind: "talk", jobs: ["make"], type: "designed_slide",
    topics: ["language"], lean: L(1, 2, 1),
    at: {"pre": "no writing: pairs say the model with their own word in it, then perform it", "e1": "pairs change two words in the model and perform it; writing is optional"},
    what: `designed_slide layout "steps" on all three screens: pairs write a four-line dialogue using the phrases taught, then perform it to another pair. The criteria (the phrases that must appear), timer_secs on the host.`,
  },

  // ── Check it (D2) ──
  {
    id: "peer_tick", name: "Partner ticks it", kind: "talk", jobs: ["check"], type: "designed_slide",
    topics: ALL, lean: L(0, 2, 2),
    at: {"pre": "a thumbs up for each of three picture checks; no writing", "e1": "a tick for each of three checks; say one thing that was good"},
    what: `designed_slide layout "steps" on all three screens: swap with a partner, tick their work against each criterion, and give one thing to improve.`,
  },
  {
    id: "mark_scheme", name: "Mark it against the scheme", kind: "talk", jobs: ["check"], type: "designed_slide",
    topics: ALL, lean: L(1, 1, 2),
    at: {"pre": false, "e1": false, "e23": false},
    seen: "Peer marking against a scheme at Level 2 dental (Patient Zero)",
    what: `Self or peer assessment (LEAD Demonstrate): designed_slide layout "steps" on all three screens with the mark scheme or success criteria, one point per line; partners swap, mark each other's work, add the total, and write one thing to do next (feed forward). If the step before was exam questions, these are the answers with their marks.`,
  },
  {
    id: "score_other_team", name: "Score the other team", kind: "talk", jobs: ["check"], type: "designed_slide",
    topics: ALL, lean: L(2, 0, 0),
    at: {"pre": "a thumbs up for each of three checks, read aloud", "e1": "a tick for each of three checks, read aloud"},
    what: `designed_slide layout "steps": each team scores the OTHER team's product against the SAME criteria as D1 (points), one point each. The tutor adds the scores and names the winning team.`,
  },
  {
    id: "gallery_walk", name: "Gallery walk", kind: "talk", jobs: ["check"], type: "designed_slide",
    topics: ALL, lean: L(1, 1, 2),
    at: {"pre": "walk and leave one tick; no writing", "e1": "walk and leave one tick and one word"},
    seen: "Tables judging another table's board at Level 1 (Salon); the next group adding in another colour at Entry 1 (Our First Flat)",
    what: `designed_slide layout "steps" on all three screens: work stays on the tables; pairs walk round and leave one tick and one question on two other pairs' work. timer_secs on the host.`,
  },
  // ── Solo thinking games (src/lib/games.ts; Clark, 9 Dec 2026: "good solo
  //    activities that aren't just quizzes"). Each learner plays alone on their
  //    own screen with an instant right or wrong; the big screen shows progress
  //    and "Show the answers". One identical payload on all three screens. ──
  {
    id: "match_up", name: "Match them up", kind: "activity", jobs: ["main", "second"], type: "match_sort",
    topics: ["knowledge", "language", "method"], lean: L(1, 1, 1),
    jobsAt: { pre: ["input", "main", "second"], e1: ["input", "main", "second"] },
    at: {
      pre: "4 pairs, a picture (an emoji in the words) to its word, the words already taught and said aloud; no facts",
      e1: "5 pairs, a picture or emoji to its word, or a word to a three-word meaning; a fact of four words at most",
      e23: "6 pairs, a word to its meaning or a question to its answer, six words at most a card",
      l1: "8 pairs, a term to its meaning, a problem to its fix, a situation to the right action",
      l23: "8 to 10 pairs that need real thought: a case to the rule that applies, a symptom to its cause, a term to its definition in the course's words",
    },
    what: `match_sort on all three screens, identical, mode "match": {"type":"match_sort","mode":"match","title":"...","prompt":"Drag each ... to its ...","pairs":[{"left":{"text":"🔥 hob"},"right":{"text":"the hot part you cook on"},"fact":"one short line shown when it is right"}]}. 6 to 8 pairs; each left card has exactly one right partner and no two pairs start with the same card. Each learner drags the cards on their own screen and is told at once if one is right; the big screen shows how far the class has got and the tutor presses "Show the answers". The words come from the topic and the setting; use a real mistake as a tempting right card where you can. Emoji go in "text"; never write an "image". Give pairs who finish first a stretch in teacher_says ("explain one pair to your partner").`,
  },
  {
    id: "sort_screen", name: "Drag into groups", kind: "activity", jobs: ["main", "second"], type: "match_sort",
    topics: ALL, lean: L(1, 1, 1), best: ["pre", "e1"],
    at: {
      pre: "2 groups, 6 cards, each an emoji and one word, the tutor naming each card aloud; no tricky cards",
      e1: "2 groups, 8 cards of one to three words with an emoji",
      e23: "3 groups, 9 cards of six words at most",
      l1: "3 groups, 12 cards, one or two deliberately tricky",
      l23: "4 groups, 14 to 16 cards, three or four of them tricky (they could go in two groups until learners think)",
    },
    what: `match_sort on all three screens, identical, mode "sort": {"type":"match_sort","mode":"sort","title":"...","prompt":"Drag each card into the right group","groups":[{"name":"Group heading","items":[{"text":"a card"},{"text":"another"}]}]}. 3 or 4 groups of 3 to 5 cards each (12 to 15 cards in all, never more than 16), the groups the real categories of the topic, one or two cards a tempting wrong group (a real mistake), no card in two groups. Each learner sorts on their own screen and is told at once; the big screen shows progress and the tutor presses "Show the answers". Emoji go in "text"; never write an "image". Stretch in teacher_says: "make one more card for each group".`,
  },
  {
    id: "sort_first", name: "Sort what you know", kind: "activity", jobs: ["input"], type: "match_sort",
    topics: ["knowledge", "judgement", "method"], lean: L(0, 1, 1),
    at: {
      pre: false, e1: false,
      e23: "2 groups, 8 cards of six words at most (true or myth), read aloud first",
      l1: "2 or 3 groups, 10 cards",
      l23: "3 groups, 12 cards that need what learners already half know",
    },
    what: `match_sort on all three screens, identical, mode "sort": a find-out-first sort BEFORE the key ideas (LEAD Establish: "what do you already know?"). {"type":"match_sort","mode":"sort","prompt":"Sort these. Do not worry about being wrong.","groups":[{"name":"True","items":[{"text":"..."}]},{"name":"Myth","items":[{"text":"..."}]}]}: 8 to 10 cards that learners half know, two or three of them common myths or mistakes (from the MISTAKES). Learners are told at once which are wrong; the tutor then says "that is what we find out next" and E3 teaches exactly what the sort showed. Emoji go in "text"; never write an "image".`,
  },
  {
    id: "order_steps", name: "Put it in order (on screen)", kind: "activity", jobs: ["main", "second"], type: "rank_order",
    topics: ["method", "language"], lean: L(0, 1, 1),
    at: {
      pre: "3 steps, each an emoji and one word, the steps already acted out; the tutor reads them aloud",
      e1: "4 steps of three words with an emoji",
      e23: "5 steps of six words at most, or 5 lines of a dialogue",
      l1: "6 steps",
      l23: "7 or 8 steps, the order depending on understanding why (what must come before what)",
    },
    what: `rank_order on all three screens, identical: {"type":"rank_order","title":"...","prompt":"Put these in the right order","items":[{"text":"first step"},{"text":"second step"}],"top_label":"First","bottom_label":"Last"}. 5 to 7 items of a method, a procedure or a dialogue, written in the RIGHT order (the app shuffles them for learners), each item a different step with one clear place; "top_label" and "bottom_label" say what the ends mean. Each learner drags their own order and is told how many are in the right place; the big screen shows progress and the tutor presses "Show the answers". Never a ranking where the order is a matter of opinion. Emoji go in "text"; never write an "image". Stretch in teacher_says: "which step is most often forgotten, and what happens?".`,
  },
  {
    id: "rank_priorities", name: "What comes first?", kind: "activity", jobs: ["second", "hard"], type: "rank_order",
    topics: ["judgement", "knowledge"], lean: L(0, 2, 1),
    jobsAt: { l1: ["main", "second", "hard"], l23: ["main", "second", "hard"] },
    at: {
      pre: false, e1: false,
      e23: "4 items of six words at most, read aloud; the order can be explained with 'because'",
      l1: "5 items",
      l23: "6 or 7 items where each neighbouring pair needs a reason",
    },
    what: `rank_order on all three screens, identical, for a judgement: {"type":"rank_order","title":"...","prompt":"What do you do first? Put them in order","items":[{"text":"most urgent or most important"},{"text":"next"}],"top_label":"First","bottom_label":"Last"}. 5 or 6 things to do, or things to weigh, most to least (what to do first in a situation, most to least serious, safest to riskiest), written in the order a good practitioner would give and could explain with the rule taught at E3: never a matter of taste. Each learner puts them in order alone and is told how many are in the right place; the big screen shows progress; the tutor presses "Show the answers" and pairs argue the pair they got wrong ("Why does this one come before that one?"). Emoji go in "text"; never write an "image".`,
  },
  {
    id: "word_pairs", name: "Pairs", kind: "activity", jobs: ["main", "second"], type: "pairs_game",
    topics: ["language", "knowledge"], lean: L(1, 1, 1),
    jobsAt: { pre: ["starter", "input", "main", "second"], e1: ["starter", "input", "main", "second"] },
    at: {
      pre: "6 pairs of the same emoji (leave 'b' out), the words already taught; the tutor says each word as it turns over; no timer, no moves",
      e1: "6 to 8 pairs, an emoji or a picture word with its written word; the tutor says each word as it turns over",
      e23: "8 pairs, a word to a three-word meaning, six words at most a card",
      l1: "8 to 10 pairs, a term to its short meaning",
      l23: false,
    },
    what: `pairs_game on all three screens, identical: {"type":"pairs_game","title":"...","prompt":"Turn over two cards to find a pair","pairs":[{"a":{"text":"🍎"},"b":{"text":"apple"}}],"timer":true,"moves":true}. 6 to 10 pairs of cards from the topic's own words; "b" is the matching card (a word for a picture, a meaning for a term), or left out for two of the same card; no two pairs start with the same card. Each learner plays alone, turning two cards at a time on their own screen, and the big screen shows who has finished and how fast. A memory game: quick and low-stakes, good for new words. Emoji go in "text"; never write an "image".`,
  },
  {
    id: "unscramble", name: "Unscramble the words", kind: "activity", jobs: ["starter", "second"], type: "anagram",
    topics: ["language", "knowledge", "method"], lean: L(1, 1, 1),
    at: {
      pre: false,
      e1: "4 words of 3 to 5 letters already taught; clue1 is an emoji and a first letter, clue2 the word read aloud by the tutor",
      e23: "5 words of 4 to 7 letters; clue1 a short meaning, clue2 the first letter",
      l1: "6 key words of the topic, clue1 a short meaning, clue2 the first letter",
      l23: "6 to 8 technical terms, clue1 a one-line definition in the course's words",
    },
    what: `anagram on all three screens, identical: {"type":"anagram","title":"...","words":[{"word":"kettle","clue1":"you boil water in it","clue2":"starts with k"}]}. 5 or 6 KEY WORDS of the topic (one word each, 4 to 10 letters, no spaces needed) that learners must know by the end; "clue1" says what it means without using the word, "clue2" is a second hint they may open when stuck. Each learner unscrambles the letters on their own screen; the big screen shows who has solved how many. It makes the key words familiar (spelling, meaning); never a word the session does not teach. In teacher_says, ask pairs to use each word in a sentence afterwards.`,
  },
  // Fill in the blanks and label the photo (Clark, 9 Dec 2026: the Wordwall
  // kinds of activity are not timed, so they suit every level).
  {
    id: "fill_gaps", name: "Fill in the blanks", kind: "activity", jobs: ["main", "second"], type: "match_sort",
    topics: ["language", "knowledge", "method"], lean: L(1, 1, 1), best: ["e1", "e23"],
    jobsAt: { pre: ["input", "main", "second"], e1: ["input", "main", "second"], e23: ["main", "second", "make"] },
    at: {
      pre: "3 sentences of four words at most, each with an emoji, the missing word one already taught and said aloud; the tutor reads each sentence aloud; no extra words",
      e1: "4 sentences of six words at most with an emoji, everyday words; one extra word at most",
      e23: "5 or 6 sentences of ten words at most, using the sentence frame taught at E3; two extra words",
      l1: "6 to 8 sentences that are the key ideas or a method's steps, the missing word the key term; two or three extra words that are real mistakes",
      l23: "8 sentences in the course's own terms, the gaps the terms that are easily confused; three extra words that are those confusions",
    },
    what: `match_sort on all three screens, identical, mode "gaps": {"type":"match_sort","mode":"gaps","title":"...","prompt":"Drag each word into its gap","gaps":[{"text":"Always ___ the plug before you clean the toaster.","answer":"unplug"}],"extras":["switch"]}. 5 to 8 sentences from the setting and the key ideas, each with exactly one gap written "___" and its one-word (or two-word) answer; no two sentences where the same answer would fit two gaps unless the word is the same; "extras" are up to 3 words that fit no gap, each a real mistake learners make. Each learner drags the words from the bank into the gaps on their own screen and is told at once if one is right; the big screen shows progress and the tutor presses "Show the answers". Emoji go in the sentence. Stretch in teacher_says: "write one more sentence with a gap for your partner".`,
  },
  {
    id: "label_photo", name: "Label the photo", kind: "activity", jobs: ["input", "main", "second"], type: "match_sort",
    topics: ["knowledge", "method", "language"], lean: L(1, 1, 1),
    at: {
      pre: "3 labels, one word each, things already shown and named aloud; the tutor says each label aloud",
      e1: "4 labels of one or two words",
      e23: "5 labels of three words at most",
      l1: "5 or 6 labels, the proper names of the parts",
      l23: "6 to 8 labels in the course's own technical terms (the parts of an engine, a circuit board, a joint), including the parts that are easily confused",
    },
    what: `match_sort on all three screens, identical, mode "label": {"type":"match_sort","mode":"label","title":"...","prompt":"Drag each name onto its number","labels":[{"text":"plug"},{"text":"cable"},{"text":"switch"}],"image_search":"toaster on kitchen worktop"}. One photo of a real thing from the setting whose parts learners must know (a piece of equipment, a room, a tool, a body part, a vehicle, a dish) and 4 to 6 labels: the names of parts that are CLEARLY SEEN in an ordinary photo of it (never a hidden or inside part). "image_search" is two to five plain words for that thing, the SAME on all three screens; never write "image_url" or "label_at": the app finds the photo and places the numbers. Each learner drags the names onto the numbered points on their own screen and is told at once; the big screen shows the photo and progress, and the tutor presses "Show the answers". Stretch in teacher_says: "tell your partner what each part is for".`,
  },
  {
    id: "match_check", name: "Match check", kind: "check", jobs: ["make"], type: "match_sort",
    topics: ["knowledge", "language", "method"], lean: L(1, 1, 1),
    at: {
      pre: "4 pairs, a picture (an emoji in the words) to its word; the tutor reads every word aloud",
      e1: "5 pairs, an emoji or picture to its word",
      e23: "6 pairs of six words at most",
    },
    what: `match_sort on all three screens, identical, mode "match": a quick check at the end (LEAD Demonstrate), the session's key ideas matched: 6 to 8 pairs, a term to what it means, a situation to the right action, or a question to its answer, NEW pairs that use only what the session taught (never anything new): {"type":"match_sort","mode":"match","title":"...","prompt":"Match each ... to its ...","pairs":[{"left":{"text":"..."},"right":{"text":"..."}}]}. Each learner works alone and is told at once; the big screen shows who got them all; the tutor presses "Show the answers". The score goes in D2 (a partner or team checks what was missed). Emoji go in "text"; never write an "image".`,
  },
  {
    id: "key_word_check", name: "Key word check", kind: "check", jobs: ["make"], type: "anagram",
    // Never reached D1's four choices (the pretend sessions, 9 Dec 2026): it
    // suits Entry 2 to Level 1 language and knowledge, where key words matter most.
    topics: ["language", "knowledge"], lean: L(1, 1, 1), best: ["e23", "l1"],
    at: {
      pre: false, e1: false,
      e23: "4 words of 4 to 7 letters; clue1 a short meaning, clue2 the first letter",
    },
    what: `anagram on all three screens, identical: a quick check at the end (LEAD Demonstrate) that the key words stuck: {"type":"anagram","title":"...","words":[{"word":"...","clue1":"what it means, without using the word","clue2":"starts with ..."}]}. 5 or 6 key words the session taught, one word each, each with a clue1 that is the meaning in the session's own words. Each learner solves alone; the big screen shows who has finished; in teacher_says the tutor asks three learners to use a word in a sentence about the setting.`,
  },

];

export type MenuItem = Pick<Activity, "id" | "name" | "kind" | "type" | "hostType" | "print"> & {
  what: string;
  printed: boolean;
};

/**
 * In the bank but not offered by Create for now. Label the photo: on the first
 * live build (11 Dec 2026) no stock photo showed three of the labels, so the
 * step was left with no photo. The game itself works (the designer makes one
 * from the tutor's own photo); take it off this list once Create finds its
 * photos reliably.
 */
export const PAUSED = ["label_photo"];

/** The step jobs (BASE_STEPS ids) that choose from the bank. */
export const STEP_JOBS: Record<string, Job[]> = {
  L1: ["starter"],
  E1: ["input"],
  A1: ["main"],
  A2: ["second"],
  A3: ["hard"],
  A4: ["second", "hard"],
  D1: ["make"],
  D2: ["check"],
};

/**
 * The menu for one step: activities that do its job, suit the topic type, can
 * run with or without printing and with or without a clip, ordered by what the
 * shape favours. At least `min` long when the bank allows (the topic filter is
 * relaxed before the menu is left too short).
 */
export function menuFor(
  stepId: string,
  shape: ShapeId,
  topic: TopicType,
  opts: {
    printed: boolean;
    video: boolean;
    min?: number;
    max?: number;
    avoid?: string[];
    band?: Band;
    /** How the course assesses it: no exam-style work for a practical course. */
    assessment?: "exam" | "practical" | "mixed";
    /** The skill is a conversation: practising it comes first. */
    conversation?: boolean;
  },
): MenuItem[] {
  const jobs = STEP_JOBS[stepId];
  if (!jobs) return [];
  const min = opts.min ?? 3;
  const max = opts.max ?? 6;
  const band = opts.band ?? "l1";
  const usable = BANK.filter(
    (a) =>
      !PAUSED.includes(a.id) &&
      a.at?.[band] !== false &&
      !(opts.assessment === "practical" && EXAM_WORK.includes(a.id)) &&
      (a.jobsAt?.[band] ?? a.jobs).some((j) => jobs.includes(j)) &&
      (!a.needsVideo || opts.video) &&
      (opts.printed || !a.print || a.paperless),
  );
  // An activity made for this kind of topic beats an all-rounder, so a maths
  // session and a safeguarding session stop getting the same task.
  // And below Level 1, one with a way of working written for these learners
  // beats one that merely is not ruled out.
  const score = (a: Activity) =>
    a.lean[shape] * 2 +
    (a.topics.includes(topic) ? 3 + (4 - a.topics.length) : 0) +
    (a.needsVideo ? 3 : 0) +
    (LOW_BANDS.includes(band) && typeof a.at?.[band] === "string" ? 2 : 0) +
    (a.best?.includes(band) ? 3 : 0) +
    // Exam-style work where the course is examined (Clark, 9 Dec 2026: a
    // Level 2 hairdressing session ended on six-mark essay questions).
    (opts.assessment === "exam" && EXAM_WORK.includes(a.id) && (band === "l1" || band === "l23") ? 3 : 0) +
    // A conversation skill is learned by doing the conversation.
    (opts.conversation && CONVERSATION_WORK.includes(a.id) ? 5 : 0) +
    // Below Level 1 the time away from the screen is the hardest to keep to the
    // 30% rule (the pretend sessions, 9 Dec 2026): talk and paper lead a little.
    (LOW_BANDS.includes(band) && (a.kind === "talk" || a.kind === "paper") ? 1 : 0) +
    // Printing is on: something to handle is worth the trouble of printing.
    (opts.printed && a.print ? 1 : 0);
  const fits = usable.filter((a) => a.topics.includes(topic));
  const pool = fits.length >= min ? fits : usable;
  // What an earlier step already offers goes to the back, so A2's three
  // choices are not A1's three again.
  const avoid = new Set(opts.avoid ?? []);
  return [...pool]
    .sort((a, b) => Number(avoid.has(a.id)) - Number(avoid.has(b.id)) || score(b) - score(a))
    .slice(0, max)
    .map((a) => ({
      id: a.id,
      name: a.name,
      kind: a.kind,
      type: a.type,
      hostType: a.hostType,
      print: opts.printed ? a.print : undefined,
      printed: !!(opts.printed && a.print),
      what:
        (!opts.printed && a.print && a.paperless ? `${a.what.split(". ")[0]}. NOTHING IS PRINTED: ${a.paperless}` : a.what) +
        (typeof a.at?.[band] === "string" ? ` WITH ${BAND_NAMES[band].toUpperCase()} LEARNERS: ${a.at[band]}` : ""),
    }));
}

/**
 * The solo games learners drag, match, sort, order, pair, fill or label on
 * their own screen, at their own pace (src/lib/games.ts). Every Create session
 * has at least one (Clark, 9 Dec 2026: "it works for all levels"). Closest
 * answer is left out: it is a guess, not a task worked through.
 */
export const SOLO_GAME_TYPES = ["match_sort", "rank_order", "pairs_game", "anagram"];
export const isSoloGame = (id: string | null | undefined) =>
  !!id && SOLO_GAME_TYPES.includes(BANK.find((a) => a.id === id)?.type ?? "");

/**
 * Which solo game suits each band best, first to last (Clark, 9 Dec 2026:
 * fill in the blanks suits the lower levels best; matching and labelling a
 * photo work at every level because they are made harder, see each
 * activity's "at": a Level 3 motor vehicle class labels an engine).
 * Label the photo is last everywhere for now: on the first live build
 * (11 Dec 2026) no stock photo showed three of the labels, so the step had no
 * photo. It stays on the menus as a choice and a swap; move it back up once
 * photo finding for it is proven.
 * Rule 10 picks the session's game from this order; a game not listed for a
 * band is used only when nothing listed fits the step.
 */
export const GAME_RANK: Record<Band, string[]> = {
  pre: ["match_up", "word_pairs", "sort_screen", "fill_gaps", "match_check", "order_steps", "label_photo"],
  e1: ["fill_gaps", "match_up", "sort_screen", "word_pairs", "match_check", "order_steps", "unscramble", "label_photo"],
  e23: ["fill_gaps", "match_up", "sort_screen", "order_steps", "match_check", "unscramble", "key_word_check", "word_pairs", "sort_first", "rank_priorities", "label_photo"],
  l1: ["match_up", "sort_screen", "order_steps", "rank_priorities", "fill_gaps", "sort_first", "match_check", "key_word_check", "unscramble", "word_pairs", "label_photo"],
  l23: ["match_up", "rank_priorities", "sort_screen", "order_steps", "sort_first", "fill_gaps", "match_check", "unscramble", "label_photo"],
};
/** Lower is better; a game not ranked for the band comes after every ranked one. */
export const gameRank = (id: string, band: Band) => {
  const i = GAME_RANK[band].indexOf(id);
  return i < 0 ? 99 : i;
};

export function activityById(id: string): Activity | undefined {
  return BANK.find((a) => a.id === id);
}
