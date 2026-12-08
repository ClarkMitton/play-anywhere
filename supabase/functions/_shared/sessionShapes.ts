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

import { menuFor, type MenuItem, type TopicType } from "./activityBank.ts";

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
    what: `designed_slide, layout "steps", kicker "Today", title "By the end you can", points = the three learning aims, the same on all three screens.`,
  },
  L3: {
    kind: "activity",
    what: `voting on all three screens (identical): a question whose answer the session teaches, 2 to 4 options, answer hidden (a prediction). Asked again at D3.`,
  },
  E2: {
    kind: "talk",
    what: `designed_slide layout "question" on all three screens with the SAME questions learners had at E1 (never a new question), timer_secs on the host. Pairs talk, then the room.`,
  },
  E3: {
    kind: "slide",
    what: `designed_slide (layout split, compare or steps) teaching the two or three ideas the tasks below need, on all three screens. The learner screens add a talk prompt in "text".`,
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
    what: `question_round with exactly ONE multiple_choice question on all three screens (identical): the SAME question and options as L3, now with "correct" set, so learners see how far they have come. This one is a single closing question, not a quiz.`,
  },
  D4: {
    kind: "talk",
    what: `designed_slide layout "steps", kicker "Look back", title "Which can you do now?", points = the three aims as "I can ..." lines. Learner screens: the same, with text "Tell your partner which you can do now, and one thing to practise."`,
  },
};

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
};

const OPINION: Record<string, StepForm> = {
  L3: { kind: "activity", what: `voting on all three screens: a strong statement about the topic, options "Agree", "Not sure", "Disagree".` },
  D3: { kind: "activity", what: `voting on all three screens: the SAME statement and options as L3. Title it so the room sees who changed their mind.` },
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
};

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
  const steps: PlannedStep[] = kept.map((s) => {
    const base = { id: s.id, phase: s.phase, label: s.label, mins: s.mins, swap: !!s.swap, optional: length === 60 && !!s.short };
    const fixed = (flags.opinion && OPINION[s.id]) || FIXED[s.id];
    if (fixed) return { ...base, swap: false, fixed };
    // Nothing to argue about: the hard case is a mistake to spot, not a debate,
    // so it chooses from what a method topic would.
    const hardAsMethod = flags.nothingToArgue && s.id === "A3";
    const avoid = (AVOID[s.id] ?? []).flatMap((id) => offered[id] ?? []);
    let menu = menuFor(s.id, shapeId, hardAsMethod ? "method" : topic, { printed: flags.printed !== false, video: !flags.noVideo, min: s.swap ? 3 : 1, avoid });
    if (hardAsMethod)
      menu = [...menu.filter((m) => m.id === "spot_the_mistake"), ...menu.filter((m) => m.id !== "spot_the_mistake" && m.id !== "take_a_side")];
    if (!menu.length) throw new Error(`No activity in the bank for step ${s.id}`);
    offered[s.id] = menu.slice(0, 1 + SWAPS_PER_STEP).map((m) => m.id);
    return { ...base, swap: !!s.swap && menu.length >= 1 + SWAPS_PER_STEP, menu };
  });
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
      const how = s.swap
        ? `  CHOOSE 3 different activities from this menu: the best fit for the topic goes in the slot ("activity"), the next two in "alternatives" (complete, ready to swap in). Prefer ones higher in the list.`
        : `  CHOOSE 1 activity from this menu (the best fit for the topic) and set "activity" to its id.`;
      return `${head}\n${how}\n${menuLines(s.menu ?? [])}`;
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
  if (flags.sensitive)
    lines.push(
      "SENSITIVE TOPIC: use one made-up person throughout, never ask about learners' own experiences, and put a step-out rule and where to get help in the tutor note for L2." +
        (shapeId === "race" ? " Keep the competition on the tasks, never on what happened to the person in the case." : ""),
    );
  if (flags.safetyCritical)
    lines.push("SAFETY-CRITICAL TOPIC: follow the safety rules (no figures, legal duties or thresholds stated as fact); list what the tutor must check in verify_before_teaching.");
  if (flags.opinion)
    lines.push("OPINION TOPIC: there is no right answer to the opening question; checks with right answers test facts that were taught, never opinions.");
  if (flags.nothingToArgue) lines.push("FACTS OR A METHOD: the hard case is a mistake to spot, not a debate.");
  if (flags.esol)
    lines.push(
      "ESOL: the learners are adults learning English. Everything is about using the language: model it, then they say it, many times, in pairs. Every new word has a picture. Plain words, no idioms or slang, short sentences in the present tense unless the topic is a tense. Situations from adult life in Bradford (shops, the GP, the bus, work, school gates), never childish.",
    );
  if (flags.lowReading)
    lines.push('LOW READING LEVEL: every screen and card is short: titles of six words or fewer, three options at most on any question, aims as "I can ..." in six words or fewer, a picture on every card, the tutor reads everything aloud.');
  lines.push(
    flags.printed !== false
      ? 'PRINTED RESOURCES: yes. For every activity marked "printed" that you use (in the slot or as an alternative), add one entry to "printables": the step, the piece, a title, who gets one (per pair, per table, per learner), and the exact words of every card, strip, exhibit or role. Follow the print style: one idea and ten words at most per card, a fitting emoji for each card, made-up names that reflect the room, a trap or decoy where the piece has one, no single right answer for ranking. Nothing for the tutor to read: no answer sheets or instructions on paper. HOW MANY ITEMS (fewer is not worth printing): big cards (9) exactly 9; cards (12) exactly 12 (six pairs); small cards with headings 3 or 4 headings written "# HEADING" then 12 to 15 cards; challenge ladder 3 Bronze, 3 Silver, 3 Gold, then 1 to 3 Boss, each written "Bronze: ..." and so on; strips with a trap 5 to 7 strips with 1 or 2 decoys ending "(bin)"; case file 4 exhibits written "Title: what it says"; role cards 2 to 4 written "Who: situation. Secret: ..."; take-away card 3 or 4 numbered sections ending "..." then 4 to 6 checks starting "☐"; worksheet at least 8 items: an optional first "Example: ...", "Text: ..." or "Case: ...", then questions, with "Bronze:", "Silver:", "Gold:" or "Boss:" where they climb and "(N marks)" on exam questions.'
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
Look: "${shape.look}" on every designed_slide.

Write exactly these steps, in this order, one slot each, with these minutes. "step" in each slot is
the step id below. FIXED steps are the same in every session. Other steps choose from a menu of
activities; set "activity" to the id you chose. Choose for THIS topic: what would a good teacher
of this subject actually do here? Never use the same activity id in two slots.
These steps MUST each have "alternatives" with exactly ${SWAPS_PER_STEP} complete activities from their menu,
different from the one in the slot and from each other: ${swapIds.join(", ")}. A session missing any is incomplete.

${planForPrompt(steps)}

${flagsForPrompt(flags, shapeId)}
═══════════════════════════════════════════════════════════════`;
}
