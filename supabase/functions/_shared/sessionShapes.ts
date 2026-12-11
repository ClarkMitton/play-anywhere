// The three session shapes for Create (docs/lessons/SHAPES.md).
//
// One definition, used in three places: the lesson-agent prompt (Deno), the
// Create page and its code checks (src/lib/shapedSession.ts), and the shapes
// test (scripts/shapes-test.ts). The human version is docs/lessons/SHAPES.md:
// change both together.
//
// What is fixed, and what is chosen (Clark, 8 Dec 2026, after the first test
// gave every subject the same activities):
// - FIXED every time: the LEAD order, the bookends (starter, aims, opening
//   question; the same question again, aims revisited), the teaching slides
//   and the quick check.
// - CHOSEN per topic: each middle step is a job with a menu from the activity
//   bank (activityBank.ts), narrowed by the topic type and ordered by what the
//   shape favours. A swap step gets three activities from its menu: the one
//   used and two to swap to, so a tutor can change it with no waiting.

import { bandOf, gameRank, isSoloGame, menuFor, type Band, type MenuItem, type TopicType } from "./activityBank.ts";

export type ShapeId = "race" | "talk" | "make";
export type Phase = "Launch" | "Establish" | "Apply" | "Demonstrate";
export type StepKind = "slide" | "talk" | "paper" | "video" | "activity" | "check";
export type SessionLength = 30 | 45 | 60 | 90;

export const STEP_KINDS: StepKind[] = ["slide", "talk", "paper", "video", "activity", "check"];
export const LENGTHS: SessionLength[] = [30, 45, 60, 90];
/** Activities to swap to on each swap step (so three to choose from in all). */
export const SWAPS_PER_STEP = 2;

/** What a fixed step is: its kind and what to put on the screens. */
export type StepForm = { kind: StepKind; what: string };

type BaseStep = {
  id: string;
  phase: Phase;
  label: string;
  /** Minutes in a 60 minute session. */
  mins: number;
  /** Made with two more activities to swap to. */
  swap?: boolean;
  /** Left out of a 45 minute session (and kept "optional" in a 60, so it can be dropped later). */
  short?: boolean;
  /** Left out of a 30 minute session as well. */
  shortest?: boolean;
  /** Keeps its minutes when the session is stretched or squeezed. */
  fixed?: boolean;
  /** Only in a 90 minute session. */
  long?: boolean;
};

/** The running order every shape follows. Minutes add up to 60. */
export const BASE_STEPS: BaseStep[] = [
  { id: "L1", phase: "Launch", label: "Starter", mins: 3, swap: true },
  { id: "L2", phase: "Launch", label: "Learning aims", mins: 2, fixed: true },
  { id: "L3", phase: "Launch", label: "Opening question", mins: 3 },
  { id: "E1", phase: "Establish", label: "The way in", mins: 5 },
  { id: "E2", phase: "Establish", label: "Talk about it", mins: 4 },
  { id: "E3", phase: "Establish", label: "The key ideas", mins: 5 },
  { id: "E4", phase: "Establish", label: "Quick check", mins: 4, short: true },
  { id: "BREAK", phase: "Establish", label: "Break", mins: 5, fixed: true, long: true },
  { id: "A1", phase: "Apply", label: "Main task", mins: 9, swap: true },
  { id: "A2", phase: "Apply", label: "Second task", mins: 6, swap: true, short: true },
  { id: "A3", phase: "Apply", label: "The hard case", mins: 5, swap: true, shortest: true },
  { id: "A4", phase: "Apply", label: "Second round", mins: 10, swap: true, long: true },
  { id: "D1", phase: "Demonstrate", label: "Make it", mins: 7, swap: true },
  { id: "D2", phase: "Demonstrate", label: "Check it", mins: 3 },
  { id: "D3", phase: "Demonstrate", label: "Opening question again", mins: 2, fixed: true },
  { id: "D4", phase: "Demonstrate", label: "Aims revisited", mins: 2, fixed: true },
];

/** Steps every session fills the same way. */
const FIXED: Record<string, StepForm> = {
  L2: {
    kind: "slide",
    what: `host: designed_slide layout "split", kicker "Today", title "By the end you can", points = the three learning aims, image_search = the SETTING's photo (one clear subject: the place, the person at work, the real thing). screen1 and screen2: designed_slide layout "question", kicker "Today", title "Which is hardest for you?", points = the three aims, text "Tell your partner." (no photo). The aims may run longer than the eight-word limit for points.`,
  },
  L3: {
    kind: "activity",
    what: `voting on all three screens (identical): a question whose answer the session teaches, 2 to 4 options, answer hidden (a prediction). Asked again at D3 with EXACTLY these options in this order, so the big screen shows each option's share the first time and now ("20% → 60%").`,
  },
  E2: {
    kind: "talk",
    what: `designed_slide layout "question" on all three screens about what learners have just seen, heard or tried at E1: the SAME questions when E1 gave them some (never new ones), otherwise one question on what they noticed and why it matters. timer_secs on the host; the learner screens add what to tell their partner in "text". Pairs talk, then the room.`,
  },
  E3: {
    kind: "slide",
    what: `designed_slide (layout split, compare or steps) teaching the two to four ideas the tasks below need, on all three screens. When a later task needs learners to say or write sentences (always for a language topic and for Entry learners), this slide also shows the sentence frame with an example. The learner screens add a talk prompt in "text".`,
  },
  E4: {
    kind: "check",
    what: `question_round, 5 questions (never fewer) on exactly what E1 to E3 taught, mixing true_or_false and multiple_choice, every answer set (correct / correct_tf). Identical on all three screens.`,
  },
  BREAK: {
    kind: "slide",
    what: `designed_slide layout "statement", title "Break", text "Back in 5 minutes", chip "5 minutes", on all three screens.`,
  },
  D3: {
    kind: "check",
    what: `question_round with exactly ONE multiple_choice question on all three screens (identical): the SAME question and EXACTLY the same options in the same order as L3 (copy them; only the wording of the question may change), now with "correct" set, so learners see how far they have come and the big screen shows before and after. teacher_says asks the room which answer moved most, and why. This one is a single closing question, not a quiz.`,
  },
  D4: {
    kind: "talk",
    what: `designed_slide layout "steps", kicker "Look back", title "Which can you do now?", points = the three aims as "I can ..." lines. Learner screens: the same, with text "Tell your partner one you can do now."`,
  },
};

// ── The ten rules every Create session follows, whatever the subject ──
// (Clark, 8 Dec 2026, after reviewing a fractions session: right maths, but
// abstract, too little practice, no photos.) The checks in
// src/lib/shapedSession.ts use the same numbers; docs/lessons/SHAPES.md
// explains them.

/** Photos in a session (rule 7) at Level 1 and above: the aims slide's and the others, on the big screen. */
export const PHOTOS = { min: 3, max: 6 } as const;

/**
 * Photos by level (rule 7; Clark, 8 Dec 2026, after "Anglo-Saxons at the
 * Museum" came out with one photo). Pre-Entry: every screen is a picture with
 * one to three words, and real Pre-Entry and Entry lessons are a third
 * picture slides (docs/lessons/ACTIVITY-MAP.md). "share" is the part of the
 * big screen's designed slides that carry a photo; the least is the larger of
 * that and "min".
 */
export const PHOTOS_BY_BAND: Record<Band, { share: number; min: number; max: number; say: string }> = {
  pre: { share: 0.8, min: 5, max: 12, say: "a photo on nearly every big-screen slide (all but one or two), one for each thing taught" },
  e1: { share: 0.6, min: 5, max: 10, say: "a photo on most big-screen slides, one for each thing taught where you can" },
  e23: { share: 0.35, min: 4, max: 8, say: "4 to 8 photos" },
  l1: { share: 0, min: PHOTOS.min, max: PHOTOS.max, say: `${PHOTOS.min} to ${PHOTOS.max} photos` },
  l23: { share: 0, min: PHOTOS.min, max: PHOTOS.max, say: `${PHOTOS.min} to ${PHOTOS.max} photos` },
};

/** The fewest and most photos for this band, given how many designed slides the big screen has. */
export function photoRange(band: Band, designedSlides: number): { min: number; max: number } {
  const p = PHOTOS_BY_BAND[band];
  return { min: Math.min(p.max, Math.max(p.min, Math.round(p.share * designedSlides))), max: p.max };
}
/** Layouts that show a photo (components/DesignedSlide.tsx); any other drops it. */
export const PICTURE_LAYOUTS = ["cover", "split", "question"];
/** Activities whose task is on the photo, so it goes on the learner screens too (rule 7). */
export const LOOK_CLOSELY = ["picture_puzzle", "mystery_object", "photo_markup", "real_case", "team_whiteboard", "label_photo"];
/** Printed pieces that are practice, held to about one item per minute (rule 3). */
export const PRACTICE_PIECES = ["challenge ladder", "worksheet"];
/** Activities that show the idea before it is explained (rule 2). */
export const SHOWS_IT = ["watch_with_task", "tutor_demo", "demo_hook", "have_a_go", "picture_story", "mystery_object", "picture_puzzle"];
/** Practice items asked for at most, however long the step (rule 3). */
export const PRACTICE_CAP = 12;

export const SESSION_RULES = (band: Band = "l1") => `
═══ TEN RULES FOR EVERY SESSION, WHATEVER THE SUBJECT ═══
1. ONE REAL SETTING. The session happens in the SETTING given with the topic: where these learners
   will really use this. The L2 photo, the example or case at E1, the main task at A1 and the thing
   made at D1 are all set there, with made-up people. For a method, about half the practice items
   may be plain (no story) so learners still get the volume.
2. SHOW IT BEFORE YOU EXPLAIN IT. By E3, learners have seen the idea in something real: a photo of
   the real thing, the clip, the tutor showing it with a real object, or a printed piece they handle.
   When the tutor shows something, put what they bring in "bring" on that slot ("six strips of
   paper", "a food probe"): ordinary things a college has, never something to buy. A method is shown
   with real objects (fold paper strips into thirds and quarters; measure a real board). The room has
   screens and a carpet: nothing wet, dusty, hot, sharp or chemical is used in it, and nothing real is
   put on a person. Show those with a photo, the clip, or clean stand-ins (dry sand in cups, an empty
   bottle, a head block).
3. ENOUGH PRACTICE FOR THE TIME. Apply tasks give about one item per minute of the step (a 9 minute
   ladder or worksheet: at least 9 items; a 6 minute quiz: at least 6 questions; never more than
   ${PRACTICE_CAP}), getting harder as they go. Written questions with marks: no more marks than the
   step has minutes (20 marks need 20 minutes), and a step's writing fits its time. This is for ladders, worksheets and quizzes. Every task
   done on paper has its paper: a case, roles, cards or a score sheet that learners are told to use is
   listed in printables (with printing on), never only mentioned. Every other table
   task (a sort, strips, a match, a case file) has a stretch for pairs who finish, said in
   teacher_says and shown as "Stretch: ..." on the learner screen; strips or a match alone never fill
   a step of more than 7 minutes.
4. EVERY WRONG ANSWER IS A REAL MISTAKE. Wrong options in votes and quizzes, the error to spot, myths
   and trap strips are the MISTAKES given with the topic, or others learners at this level really
   make; never a made-up or nonsense option. watch_for names the mistake each one catches.
5. THE STARTER USES THE TOPIC ITSELF, in the shape's feel: a guess, a puzzle, a picture, an object or
   a case from the topic. Never a mood or feelings question unless feelings are the topic.
6. LEARNER SCREENS NEVER COPY THE BIG SCREEN. A learner designed_slide has its own job in "text"
   (what to say, decide, find or write); never the big screen's slide repeated unchanged.
7. PHOTOS EARN THEIR PLACE. ${PHOTOS_BY_BAND[band].say} (image_search), counting L2's, on the big screen
   (host), and only on ${PICTURE_LAYOUTS.join(", ")} layouts (or a whiteboard)${["pre", "e1", "e23"].includes(band) ? `, so at this
   level E1, E3 and the task slides use split or question layouts` : ""}. Each photo is what the slide is about:
   the setting, the real object, the case. If nobody would miss it, leave it out. A photo goes on the
   learner screens too ONLY in an activity whose task is on the photo: ${LOOK_CLOSELY.join(", ")}.
   Search words: two to four plain words naming ONE person at work, place or thing that a stock photo
   library is sure to have ("Anglo-Saxon helmet", "chef washing hands", "hairdresser and client at
   mirror", "micrometer", "fire exit door"), the thing itself LAST ("warehouse fire exit", never "fire
   exit in a warehouse with boxes"). Never a long description (the libraries match every word), never
   a feeling or a moment ("unhappy client", "tense conversation"), and never a staged situation or a
   mistake being made ("boxes blocking fire exit", "worker ignoring alarm", "spill on salon floor"):
   nobody photographs those. Ask for the ordinary thing ("fire exit door", "salon floor") and let the
   slide's words and the tutor say what is wrong.
8. WHAT IS SAID MATCHES WHAT IS SHOWN. Anything a slide, a learner screen or the tutor note refers to
   is there: "line 3" needs the working as numbered points; "score out of 5" needs exactly 5
   criteria; peer scoring at D2 uses the same criteria as the task at D1. And:
   - Say the topic's own name: the words learners will be asked about (the topic as given, e.g.
     "Prevent", "cross-contamination") are on the aims slide (L2) and the key ideas slide (E3).
   - Invent nothing local: you do not know this college, so never a room number, a building, a
     member of staff, a college policy or a phone extension. Say "your classroom", "reception", "your
     tutor", "the college's policy".
   - No times in the words: the timer on the big screen shows how long a step lasts, and tutors move
     minutes, so teacher_says and the screens never say "you have 9 minutes" or "for 5 minutes".
   - Words for learners only: what learners see or hold reads as written for them, never a label
     ("Card 1:", "Role A:", "Item 3 -"), a note to the AI or a placeholder. A role card starts with
     who you are ("You are the receptionist...").
   - The big screen shows what the class sends: when learners vote, answer, send words or draw,
     the host runs the same activity (it shows the live count and the reveal). Only when a picture
     must stay up does the host keep a slide; then teacher_says tells the tutor to press "Show
     answers" to see the results.
   - Plan each reveal: word clouds, single questions, true or false and tap-the-photo gather out of
     sight (a count only) until the tutor reveals them, and tap-the-photo shows where the class
     tapped before the real spots. teacher_says gives the question to ask when each one appears
     ("Why is gloves the biggest word?").
   - Paper and talk steps get a big banner on every screen from the step's kind: "On paper" for
     printed pieces, "Write it down" (paper or a mini whiteboard) for writing with nothing
     printed, "Have a go" for trying it at the tables, "Talk it through" for talk. A step's kind
     says honestly where the work happens; never promise printed sheets that are not printed. Never a step that
     photographs learners' paper or tables.
9. ONE THREAD. The key ideas taught at E3 run through the whole session: E1 shows them in the real
   setting, E2 checks exactly what E1 showed (never new facts), the Apply tasks practise them, D1
   uses them and D3 asks the opening question again. Nothing is checked that was not shown.
10. ONE SOLO GAME. At least one step is a game each learner works through alone on their own
   screen, at their own pace, told at once when they are right: match, sort, fill in the blanks,
   label the photo, put in order, pairs or unscramble. It is made for the level (more cards, harder
   words and real mistakes higher up), never a race against the clock, and uses only what the
   session has shown.
═══════════════════════════════════════════════════════════════`;

export type Shape = {
  id: ShapeId;
  name: string;
  /** One line for the shape card. */
  line: string;
  /** How the whole session should feel, for the prompt. */
  feel: string;
  look: "clean" | "paper" | "bold" | "calm" | "night";
};

export const SHAPES: Record<ShapeId, Shape> = {
  race: {
    id: "race",
    name: "Head to head",
    line: "Blue v Red all session. Points on screen and on paper, a final, a winner.",
    feel: "Two teams, Blue and Red, all session (Blue is screen1 and Red screen2 in the room; on tablets the class is split at join). The tutor keeps score on the board. Every task can win a point, including the talk and paper ones. Fast, loud, but every point still needs a reason.",
    look: "bold",
  },
  talk: {
    id: "talk",
    name: "Talk it through",
    line: "Mostly pairs and the room talking. Vote, argue, see the answer, talk about why.",
    feel: "Pairs and the whole room talking: think, pair, share; ranking; taking a side; explaining. The screens carry the prompts and collect what is said. Calm and thoughtful; nobody shares their own private experience.",
    look: "paper",
  },
  make: {
    id: "make",
    name: "Make and prove it",
    line: "A real case first, then learners make something and test it against a checklist.",
    feel: "Built around one realistic case (made up but true to life, never a real named person) that runs through the session. Learners judge the case before being taught, then make something that would have prevented it, and test it against criteria.",
    look: "clean",
  },
};

/** What is known about the topic and the room. */
export type TopicFlags = {
  /** method, language, judgement or knowledge (from the outline). */
  topicType?: TopicType;
  /** No usable clip was found (or video search is off). */
  noVideo?: boolean;
  /** An opinion topic: there is no right answer to the opening question. */
  opinion?: boolean;
  /** Pure facts or a method: nothing to argue about. */
  nothingToArgue?: boolean;
  /** Safeguarding, abuse, bereavement and the like. */
  sensitive?: boolean;
  /** Health and safety, food hygiene, electrical work and so on. */
  safetyCritical?: boolean;
  /** Printed resources: false means nothing is printed. */
  printed?: boolean;
  /** Pre-Entry or Entry: low reading. */
  lowReading?: boolean;
  /** ESOL: adults learning English (Pre-Entry to Entry 3). */
  esol?: boolean;
  /** The level as chosen on the Create page ("ESOL Entry 2", "Level 1"): it picks the band of activities. */
  level?: string;
  /** The skill is a conversation: the main task is practising it, and the ending is doing it. */
  conversation?: boolean;
  /** How the course assesses it: exam-style questions only for "exam" or "mixed". */
  assessment?: "exam" | "practical" | "mixed";
};

/** The band of activities for these flags: from the level, or low reading when only that is known. */
export function bandFor(flags: TopicFlags): Band {
  return flags.level ? bandOf(flags.level) : flags.lowReading ? "e23" : "l1";
}

const OPINION: Record<string, StepForm> = {
  L3: { kind: "activity", what: `voting on all three screens: a strong statement about the topic, options "Agree", "Not sure", "Disagree".` },
  D3: { kind: "activity", what: `voting on all three screens: the SAME statement and EXACTLY the same options in the same order as L3, so the big screen shows before and after. Title it so the room sees who changed their mind.` },
};

export type PlannedStep = {
  id: string;
  phase: Phase;
  label: string;
  mins: number;
  /** Made with two more activities from the menu to swap to. */
  swap: boolean;
  /** In this plan, but dropped when the session is shortened to 45 minutes. */
  optional: boolean;
  /** A step every session fills the same way. */
  fixed?: StepForm;
  /** A step chosen from the activity bank: the activities that fit, best first. */
  menu?: MenuItem[];
  /** This step is the session's solo game when the plan chose none elsewhere (rule 10). */
  game?: boolean;
};

/** Where the session's solo game goes when no step offers one first: the second task, then the main task, then the rest. */
const GAME_STEPS = ["A2", "A1", "D1", "E1", "A4", "L1", "A3"];

/** The exact steps, menus and minutes for a shape, a length and a topic. */
export function planSession(shapeId: ShapeId, length: SessionLength, flags: TopicFlags = {}): PlannedStep[] {
  const topic: TopicType = flags.topicType ?? (flags.nothingToArgue ? "method" : "judgement");
  const kept = BASE_STEPS.filter((s) => {
    if (s.long) return length === 90;
    if (s.short) return length >= 60;
    if (s.shortest) return length >= 45;
    return true;
  });
  // A later step leaves the earlier one's three choices to the back of its menu.
  const AVOID: Record<string, string[]> = { A2: ["A1"], A4: ["A2", "A3"] };
  const offered: Record<string, string[]> = {};
  const steps: (PlannedStep & { games?: MenuItem[] })[] = kept.map((s) => {
    const base = { id: s.id, phase: s.phase, label: s.label, mins: s.mins, swap: !!s.swap, optional: length === 60 && !!s.short };
    const fixed = (flags.opinion && OPINION[s.id]) || FIXED[s.id];
    if (fixed) return { ...base, swap: false, fixed };
    // Nothing to argue about: the hard case is a mistake to spot, not a debate,
    // so it chooses from what a method topic would.
    const hardAsMethod = flags.nothingToArgue && s.id === "A3";
    const avoid = (AVOID[s.id] ?? []).flatMap((id) => offered[id] ?? []);
    const menuOpts = {
      printed: flags.printed !== false,
      video: !flags.noVideo,
      min: s.swap ? 3 : 1,
      // The ten test sessions (8 Dec 2026): given six to choose from, nine of
      // ten ended on the same take-away card. Four keeps the ending to what
      // suits this mode, topic and level.
      max: s.id === "D1" ? 4 : undefined,
      avoid,
      band: bandFor(flags),
      assessment: flags.assessment,
      conversation: flags.conversation,
    };
    let menu = menuFor(s.id, shapeId, hardAsMethod ? "method" : topic, menuOpts);
    // Rule 10: every solo game this step could be, even one its short menu left out.
    const games = menuFor(s.id, shapeId, hardAsMethod ? "method" : topic, { ...menuOpts, min: 1, max: 99 }).filter((m) => isSoloGame(m.id));
    if (hardAsMethod)
      menu = [...menu.filter((m) => m.id === "spot_the_mistake"), ...menu.filter((m) => m.id !== "spot_the_mistake" && m.id !== "take_a_side")];
    if (!menu.length) throw new Error(`No activity in the bank for step ${s.id}`);
    offered[s.id] = menu.slice(0, 1 + SWAPS_PER_STEP).map((m) => m.id);
    return { ...base, swap: !!s.swap && menu.length >= 1 + SWAPS_PER_STEP, menu, games };
  });
  // Rule 10: one solo game in every session. A step whose first choice is one
  // is it; otherwise the first step in GAME_STEPS that has one puts it first.
  // The game is the one that suits these learners best (GAME_RANK).
  const band = bandFor(flags);
  // A step that already leads with a game ranked for these learners is it.
  const leads = steps.find((s) => s.menu && isSoloGame(s.menu[0]?.id) && gameRank(s.menu[0].id, band) < 99);
  // A conversation skill's main task stays the conversation (A1 is role play).
  const can = GAME_STEPS.filter((id) => !(flags.conversation && id === "A1"))
    .map((id) => steps.find((s) => s.id === id && s.games?.length)).filter((s): s is (typeof steps)[number] => !!s);
  const bestOf = (s: (typeof steps)[number]) => [...s.games!].sort((a, b) => gameRank(a.id, band) - gameRank(b.id, band))[0];
  const pick = (list: typeof can) => list.reduce<(typeof can)[number] | undefined>((b, s) => (!b || gameRank(bestOf(s).id, band) < gameRank(bestOf(b).id, band) ? s : b), undefined);
  // The second task first (a short solo game suits it; the main task stays
  // the main task), as long as one of these learners' top four games fits it.
  const host = leads ?? can.find((s) => gameRank(bestOf(s).id, band) < 4) ?? pick(can.filter((s) => !s.optional)) ?? pick(can);
  if (host) {
    const g = leads ? host.menu![0] : bestOf(host);
    host.menu = [g, ...host.menu!.filter((m) => m.id !== g.id)];
    host.game = true;
  }
  for (const s of steps) delete s.games;
  // Stretch or squeeze to the length: fixed steps keep their minutes, the
  // rest share what is left in proportion, at least 2 minutes each.
  const isFixed = (id: string) => !!BASE_STEPS.find((b) => b.id === id)?.fixed;
  const fixedMins = steps.filter((s) => isFixed(s.id)).reduce((n, s) => n + s.mins, 0);
  const flexible = steps.filter((s) => !isFixed(s.id));
  const flexTotal = flexible.reduce((n, s) => n + s.mins, 0);
  const room = length - fixedMins;
  for (const s of flexible) s.mins = Math.max(2, Math.round((s.mins * room) / flexTotal));
  const diff = length - steps.reduce((n, s) => n + s.mins, 0);
  if (diff) {
    const longest = flexible.reduce((a, b) => (b.mins > a.mins ? b : a), flexible[0]);
    longest.mins = Math.max(2, longest.mins + diff);
  }
  return steps;
}

/** The kind of a step once its activity is chosen. */
export function kindOf(step: PlannedStep, activityId?: string): StepKind | undefined {
  if (step.fixed) return step.fixed.kind;
  return step.menu?.find((m) => m.id === activityId)?.kind;
}

function menuLines(menu: MenuItem[]): string {
  return menu
    .map((m) => `    - ${m.id} (${m.kind}${m.printed ? `, printed: ${m.print}` : ""}): ${m.what}`)
    .join("\n");
}

/** The plan as the model reads it: one block per step. */
export function planForPrompt(steps: PlannedStep[]): string {
  return steps
    .map((s) => {
      const head = `${s.id} · ${s.phase} · ${s.label} · ${s.mins} min${s.optional ? " · optional" : ""}`;
      if (s.fixed) return `${head}\n  FIXED (kind ${s.fixed.kind}): ${s.fixed.what}`;
      const game = s.game
        ? `\n  THIS STEP IS THE SESSION'S SOLO GAME (rule 10): choose ${s.swap ? "its activity" : "one"} from ${s.menu!.filter((m) => isSoloGame(m.id)).map((m) => m.id).join(", ")}, unless another step already is one.`
        : "";
      const how = s.swap
        ? `  CHOOSE 3 different activities from this menu: the best fit for the topic goes in the slot ("activity"), the next two in "alternatives" (complete, ready to swap in). Prefer ones higher in the list.`
        : `  CHOOSE 1 activity from this menu and set "activity" to its id: the one a good teacher of THIS subject and level would use here. The order of the list means nothing for this step.`;
      return `${head}\n${how}${game}\n${menuLines(s.menu ?? [])}`;
    })
    .join("\n");
}

/** The menu lines for some steps only, for asking again for swaps the model left out. */
export function swapsForPrompt(steps: PlannedStep[], ids: string[]): string {
  return steps
    .filter((s) => s.menu && ids.includes(s.id))
    .map((s) => `${s.id} · ${s.phase} · ${s.label}\n${menuLines(s.menu!)}`)
    .join("\n");
}

// What each band of learners needs, from the rules written after real lessons
// (docs/lessons/WAYS-OF-WORKING.md and the lesson-agent checklist). Level 2 and
// 3 have no rule of their own in those notes beyond a stretch on every task.
const BAND_NOTES: Record<Band, string> = {
  pre: 'PRE-ENTRY LEARNERS: nobody has to read to take part. Model it, act it out, use gestures; the tutor reads every question and option aloud (say so in teacher_says). Every screen is a picture or one to three words, never a sentence. Questions have two or three options; the opening vote has two, one or two words each with an emoji. Drawing, ticking and pointing count as writing. A clip is a minute at most. Use an object, not a person, for anything personal (washing, dressing). Give learners who are waiting something to say to the person next to them. The aims slides (L2, D4) are the exception to "never a sentence": the tutor reads them aloud.',
  e1: 'ENTRY 1 LEARNERS: picture-led, and everything is read aloud. Lines of six words at most and three lines at most on any screen; cards of two short sentences at most; three options at most; plain everyday names instead of technical words. The three-line limit is for running text: a list of points may have four short items. Teach the sentence frame, with an example, before any task that needs sentences.',
  e23: 'ENTRY 2 AND 3 LEARNERS: lines of six words at most and three lines at most on any screen; cards of two short sentences at most; three options at most. The three-line limit is for running text: a list of points may have four or five short items. Teach the sentence frame, with an example, before any speaking or writing task. A clip is three minutes at most.',
  l1: 'LEVEL 1 LEARNERS: real teaching between the activities, starting from what they have already seen or done (at work, on placement, at home). Short lines, never paragraphs.',
  l23: 'LEVEL 2 AND 3 LEARNERS: pitch the content at the level, with the subject\'s proper terms and the depth the course\'s assessment expects (at Level 3 the mechanism and its technical vocabulary, never the simplified school version); where you are unsure what the specification asks, say so in verify_before_teaching. "Why?" or "which is best, and why?" at least twice.',
};

const TOPIC_NOTES: Record<TopicType, string> = {
  method: "A METHOD (a procedure, a calculation, a technique): learners need to see it done, try it, and get faster and harder; practice that climbs matters more than debate.",
  language: "LANGUAGE: learners need a model, then to say and use the words themselves, out loud, many times; speaking matters more than writing.",
  judgement: "JUDGEMENT (care, safety, business, people): learners need cases to weigh up, choices to defend and consequences to think through.",
  knowledge: "KNOWLEDGE (facts, ideas, how something works): learners need to meet it, sort it, connect it and explain it in their own words.",
};

/** What changes for this topic, for the prompt. */
export function flagsForPrompt(flags: TopicFlags, shapeId: ShapeId): string {
  const lines: string[] = [];
  if (flags.topicType) lines.push(`TOPIC TYPE: ${TOPIC_NOTES[flags.topicType]}`);
  if (flags.level || flags.lowReading) lines.push(`${BAND_NOTES[bandFor(flags)]} Where an activity says "WITH ... LEARNERS", do it that way.`);
  if (flags.assessment === "exam")
    lines.push("ASSESSED BY WRITTEN EXAMS: Demonstrate the way the exam asks (questions with marks, marked against a scheme), at about a mark a minute.");
  if (flags.assessment === "practical")
    lines.push("ASSESSED BY DOING IT: learners are observed or signed off, not examined in writing. Keep writing short (a line, a tick, a card); Demonstrate by doing it against criteria. No exam-style questions.");
  if (flags.conversation)
    lines.push("A CONVERSATION SKILL: learners get better by saying it. The main task (A1) is practising the conversation in pairs with a case card, and the session ends with doing it again, observed against criteria. Reading and writing support the talking; they never replace it.");
  if (flags.sensitive)
    lines.push(
      "SENSITIVE TOPIC: the case is about one made-up person throughout (other made-up names may appear only in practice items), never ask about learners' own experiences, and put a step-out rule and where to get help in the tutor note for L2." +
        (shapeId === "race" ? " Keep the competition on the tasks, never on what happened to the person in the case." : ""),
    );
  if (flags.safetyCritical)
    lines.push("SAFETY-CRITICAL TOPIC: follow the safety rules (no figures, legal duties or thresholds stated as fact); list what the tutor must check in verify_before_teaching.");
  if (flags.opinion)
    lines.push("OPINION TOPIC: there is no right answer to the opening question; checks with right answers test facts that were taught, never opinions.");
  if (flags.nothingToArgue) lines.push("FACTS OR A METHOD: the hard case is a mistake to spot, not a debate.");
  if (flags.esol && bandFor(flags) === "l1")
    lines.push(
      "ESOL LEVEL 1: the learners are adults learning English who already hold a conversation and read short texts, so the session works on range, accuracy and register, not first words. Model the language, then they use it in longer turns in pairs and threes: explain, give a reason, agree and disagree, ask a follow-up question. Tasks ask for a reason, not just an answer ('odd one out, and why', 'which is more polite, and why'). New words get a plain-English meaning and an example sentence, not a picture each. Grammar is compared, not listed: two tenses or two ways of saying it side by side, then mixed (present simple or continuous, past simple or present perfect, then a mixed challenge). Formal and informal versions of the same thing side by side (an email to a manager, a message to a friend). A text may run to about 250 words when it has one clear task. Idioms and phrasal verbs only when taught on purpose, with the meaning. Situations from adult life and work in Bradford (job interviews, appointments, complaints, college, the council), never childish.",
    );
  else if (flags.esol)
    lines.push(
      "ESOL: the learners are adults learning English. Everything is about using the language: model it, then they say it, many times, in pairs. Every new word has a picture (an emoji beside the word counts; photos are separate, rule 7). Plain words, no idioms or slang, short sentences in the present tense unless the topic is a tense. Situations from adult life in Bradford (shops, the GP, the bus, work, school gates), never childish.",
    );
  if (flags.lowReading)
    lines.push('LOW READING LEVEL: every screen and card is short: titles of six words or fewer, three options at most on any question, aims as "I can ..." in six words or fewer, a picture on every card, the tutor reads everything aloud.');
  lines.push(
    flags.printed !== false
      ? 'PRINTED RESOURCES: yes. Printing is on, so at least one step in Apply or Demonstrate must use an activity marked "printed" (something for learners to handle), unless no menu offers one. For every activity marked "printed" that you use (in the slot or as an alternative), add one entry to "printables": the step, the piece, a title, who gets one (per pair, per table, per learner), and the exact words of every card, strip, exhibit or role. Follow the print style: one idea and ten words at most per card, a fitting emoji for each card, made-up names that reflect the room, a trap or decoy where the piece has one, no single right answer for ranking. Nothing for the tutor to read: no answer sheets or instructions on paper. HOW MANY ITEMS (fewer is not worth printing; where an activity says "WITH ... LEARNERS", its numbers and its form replace these): big cards (9) exactly 9; cards (12) exactly 12 (six pairs); small cards with headings 3 or 4 headings written "# HEADING" then 12 to 15 cards; challenge ladder 3 Bronze, 3 Silver, 3 Gold, then 1 to 3 Boss, each written "Bronze: ..." and so on; strips with a trap 5 to 7 strips with 1 or 2 decoys ending "(bin)"; case file 4 exhibits written "Title: what it says"; role cards 2 to 4 written "Who: situation. Secret: ..." (or "Who: situation. Say: ..." where the activity says no secret); mat: the name of the organiser, then its 2 to 4 headings or starters; cards with fakes: end each false card with "(fake)", which is not printed; take-away card 3 or 4 numbered sections ending "..." then 4 to 6 checks starting "☐"; worksheet at least 8 items: an optional first "Example: ...", "Text: ..." or "Case: ...", then questions, with "Bronze:", "Silver:", "Gold:" or "Boss:" where they climb and "(N marks)" on exam questions.'
      : 'PRINTED RESOURCES: no. Use each activity\'s "NOTHING IS PRINTED" version; paper steps use plain paper or exercise books; "printables" is an empty list.',
  );
  return lines.join("\n");
}

/** The whole shape section of the create prompt. */
export function shapePromptBlock(shapeId: ShapeId, steps: PlannedStep[], flags: TopicFlags): string {
  const shape = SHAPES[shapeId];
  const swapIds = steps.filter((x) => x.swap).map((x) => x.id);
  return `
═══ THE SESSION SHAPE: ${shape.name.toUpperCase()} (follow it exactly) ═══
${shape.feel}
Look: "${["pre", "e1", "e23"].includes(bandFor(flags)) && (flags.level || flags.lowReading) ? "calm" : shape.look}" on every designed_slide${["pre", "e1", "e23"].includes(bandFor(flags)) && (flags.level || flags.lowReading) ? " (the larger, more readable look for Entry and Pre-Entry learners)" : ""}.

Write exactly these steps, in this order, one slot each, with these minutes. "step" in each slot is
the step id below. FIXED steps are the same in every session. Other steps choose from a menu of
activities; set "activity" to the id you chose. Choose for THIS topic: what would a good teacher
of this subject actually do here? Never use the same activity id in two slots, and set "activity" on every step that has a menu (D2 included). An alternative should not repeat an activity used in another slot either; where its menu leaves nothing else, it may, with different content.
D2 must fit what was made at D1: scoring the other team for a team product, the mark scheme for exam questions, a partner's tick for a card or other work of their own, a gallery walk for work left on the tables.
These steps MUST each have "alternatives" with exactly ${SWAPS_PER_STEP} complete activities from their menu,
different from the one in the slot and from each other: ${swapIds.join(", ")}. A session missing any is incomplete.

${planForPrompt(steps)}

${flagsForPrompt(flags, shapeId)}
═══════════════════════════════════════════════════════════════
${SESSION_RULES(flags.level || flags.lowReading ? bandFor(flags) : "l1")}`;
}
