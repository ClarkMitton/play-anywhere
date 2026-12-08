// The three session shapes for Create (docs/create-handover.md, section 4).
//
// One definition, used in three places: the lesson-agent prompt (Deno), the
// Create page and its code checks (src/lib/shapedSession.ts), and the shapes
// test (scripts/shapes-test.ts). Plain TypeScript with no imports, so all
// three can load it. The human version is docs/lessons/SHAPES.md: change both
// together.
//
// A shape is a fixed running order. The topic changes; the order does not, so
// staff learn it. Each step says what goes on the screens. Steps marked swap
// are made with a second activity, so a swap needs no AI call.

export type ShapeId = "race" | "talk" | "make";
export type Phase = "Launch" | "Establish" | "Apply" | "Demonstrate";
export type StepKind = "slide" | "talk" | "paper" | "video" | "activity" | "check";
export type SessionLength = 30 | 45 | 60 | 90;

export const STEP_KINDS: StepKind[] = ["slide", "talk", "paper", "video", "activity", "check"];
export const LENGTHS: SessionLength[] = [30, 45, 60, 90];

/** What one form of a step is: its kind and what to put on the screens. */
export type StepForm = { kind: StepKind; what: string };

type BaseStep = {
  id: string;
  phase: Phase;
  label: string;
  /** Minutes in a 60 minute session. */
  mins: number;
  /** Made with a second activity to swap to. */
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
  { id: "E1", phase: "Establish", label: "Watch with a task", mins: 5 },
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

/** Steps every shape fills the same way. */
const COMMON: Record<string, StepForm> = {
  L2: {
    kind: "slide",
    what: `designed_slide, layout "steps", kicker "Today", title "By the end you can", points = the three learning aims, the same on all three screens.`,
  },
  L3: {
    kind: "activity",
    what: `voting on all three screens (identical): a question whose answer the session teaches, 2 to 4 options, answer hidden (a prediction). Asked again at D3.`,
  },
  E1: {
    kind: "video",
    what: `youtube on the host: one clip from VIDEOS, trimmed with &start= and &end= to at most 4 minutes, chosen from its transcript. screen1 and screen2: designed_slide layout "question", kicker "Watch for", two or three watching questions as points.`,
  },
  E2: {
    kind: "talk",
    what: `designed_slide layout "question" on all three screens with the SAME watching questions as E1 (never a new question), timer_secs on the host. Pairs talk, then the room.`,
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

type ShapeSteps = Record<string, { default: StepForm; alt?: StepForm }>;

export type Shape = {
  id: ShapeId;
  name: string;
  /** One line for the shape card. */
  line: string;
  /** How the whole session should feel, for the prompt. */
  feel: string;
  look: "clean" | "paper" | "bold" | "calm" | "night";
  steps: ShapeSteps;
};

export const SHAPES: Record<ShapeId, Shape> = {
  race: {
    id: "race",
    name: "Head to head",
    line: "Blue v Red all session. Points on screen and on paper, a final, a winner.",
    feel: "Two teams, Blue and Red, all session (Blue is screen1 and Red screen2 in the room; on tablets the class is split at join). The tutor keeps score on the board. Every task can win a point. Fast, loud, but every point still needs a reason.",
    look: "bold",
    steps: {
      L1: {
        default: {
          kind: "activity",
          what: `word_cloud on all three screens: "Closest guess wins". A number question about the topic with a surprising answer; learners send one number; the tutor reveals the real figure and the closest team gets the first point. Never state a legal or safety figure as fact.`,
        },
        alt: {
          kind: "talk",
          what: `designed_slide layout "question" with image_search: a picture that raises the session's question, "What is going on here?". Teams shout guesses; best guess wins a point.`,
        },
      },
      E2: {
        default: {
          kind: "talk",
          what: `As E1's questions, but each team agrees an answer to each; a point for each good answer.`,
        },
      },
      A1: {
        default: {
          kind: "activity",
          what: `quiz_buzzer, 5 or 6 questions that APPLY the ideas to cases (not recall), one-word or short answers. Leave team1_name and team2_name empty.`,
        },
        alt: {
          kind: "activity",
          what: `whiteboard on all three screens, title = a team challenge to draw or label (with image_search if it needs a picture to draw on). Each team sends one drawing; the better one wins the point.`,
        },
      },
      A2: {
        default: {
          kind: "paper",
          what: `A table race on paper: designed_slide layout "steps" on all three screens with the task and the rules, timer_secs on the host. First team to finish correctly wins 3 points.`,
        },
        alt: {
          kind: "activity",
          what: `wheel_spinner on all three screens: up to 8 short cases or questions; the wheel picks one, the team that answers it best wins a point.`,
        },
      },
      A3: {
        default: {
          kind: "talk",
          what: `Team huddle: designed_slide layout "question", one hard case where two answers both look right, "Which is best, and why?", timer_secs on the host. Each team gives one answer with a reason.`,
        },
        alt: {
          kind: "talk",
          what: `Take a side: designed_slide layout "compare", two columns for the two sides of a hard case. Each team is given a side and must win the other team over.`,
        },
      },
      A4: {
        default: {
          kind: "activity",
          what: `padlet on all three screens: each team posts its answer to a new, harder case; the tutor reads both and awards the point.`,
        },
        alt: {
          kind: "talk",
          what: `designed_slide layout "question": a new, harder case argued out loud, one speaker per team.`,
        },
      },
      D1: {
        default: {
          kind: "paper",
          what: `Each team makes something on paper (a plan, a set of rules, a checklist): designed_slide layout "steps" on all three screens listing what a good one has (the criteria), timer_secs on the host.`,
        },
        alt: {
          kind: "activity",
          what: `padlet on all three screens: each team writes its product there (a plan, rules, a message) against the criteria on the host.`,
        },
      },
      D2: {
        default: {
          kind: "talk",
          what: `designed_slide layout "steps": each team scores the OTHER team's product against the criteria, out of 5. The tutor adds the scores and names the winning team.`,
        },
      },
    },
  },
  talk: {
    id: "talk",
    name: "Talk it through",
    line: "Mostly pairs and the room talking. Vote, argue, see the answer, talk about why.",
    feel: "Pairs and the whole room talking: think, pair, share; ranking; taking a side; explaining. The screens carry the prompts and collect what is said. Calm and thoughtful; nobody shares their own private experience.",
    look: "paper",
    steps: {
      L1: {
        default: {
          kind: "talk",
          what: `Picture talk: designed_slide layout "question" with image_search, "What do you notice?", on all three screens. Pairs talk for a minute.`,
        },
        alt: {
          kind: "activity",
          what: `word_cloud on all three screens: "One word that comes to mind when you hear ..." (one word each).`,
        },
      },
      A1: {
        default: {
          kind: "paper",
          what: `Ranking in pairs: designed_slide layout "steps" with up to six cards as points (the things to rank), title "Rank these: most to least important", timer_secs on the host. Pairs rank them on paper and must agree the top one.`,
        },
        alt: {
          kind: "activity",
          what: `whiteboard on all three screens, title "Draw your ranking as a ladder: most important at the top", listing the same items in the title or as a short list. Pairs send their ladder.`,
        },
      },
      A2: {
        default: {
          kind: "activity",
          what: `wheel_spinner on all three screens with the pairs' table numbers or 6 to 8 items: the wheel picks a pair to defend their top card ("Our top card is ... because ...").`,
        },
        alt: {
          kind: "activity",
          what: `padlet on all three screens: each pair posts its top card and one reason.`,
        },
      },
      A3: {
        default: {
          kind: "talk",
          what: `Take a side: designed_slide layout "compare" with the two sides of a hard case; learners pick a side, give a reason, and may move if persuaded.`,
        },
        alt: {
          kind: "talk",
          what: `Role play: designed_slide layout "question" with a short scene and two roles; pairs act it, then swap roles.`,
        },
      },
      A4: {
        default: {
          kind: "talk",
          what: `Think, pair, share on a new, harder case: designed_slide layout "question", timer_secs on the host.`,
        },
        alt: {
          kind: "activity",
          what: `padlet on all three screens: each pair writes what they would do in a new, harder case.`,
        },
      },
      D1: {
        default: {
          kind: "paper",
          what: `Write it: designed_slide layout "steps" on all three screens, "Write three rules for someone new", with what good rules look like (the criteria), timer_secs on the host. Written on paper.`,
        },
        alt: {
          kind: "talk",
          what: `Say it: designed_slide layout "steps", "Give a 30 second briefing to your partner", with what a good briefing has (the criteria).`,
        },
      },
      D2: {
        default: {
          kind: "talk",
          what: `designed_slide layout "steps": partners swap and tick each other's work against the criteria, one thing to improve.`,
        },
      },
    },
  },
  make: {
    id: "make",
    name: "Make and prove it",
    line: "A real case first, then learners make something and test it against a checklist.",
    feel: "Built around one realistic case (made up but true to life, never a real named person). Learners judge the case before being taught, then make something that would have prevented it, and test it against criteria.",
    look: "clean",
    steps: {
      L1: {
        default: {
          kind: "talk",
          what: `The case: designed_slide layout "split" with image_search, title naming what happened, text = the case in one or two short lines, "What went wrong?" on all three screens.`,
        },
        alt: {
          kind: "activity",
          what: `word_cloud on all three screens: "One word: what went wrong here?" beside the case in the prompt.`,
        },
      },
      A1: {
        default: {
          kind: "paper",
          what: `Case file: designed_slide layout "steps" with what to find in the case (three or four things), timer_secs on the host. Pairs mark it up on paper.`,
        },
        alt: {
          kind: "activity",
          what: `whiteboard on all three screens with image_search of the scene: "Circle what went wrong" (learners draw on the photo and send it).`,
        },
      },
      A2: {
        default: {
          kind: "activity",
          what: `padlet on all three screens: a second, different case; each pair writes what should happen next.`,
        },
        alt: {
          kind: "activity",
          what: `wheel_spinner on all three screens with up to 8 short cases; the wheel picks one and the room solves it.`,
        },
      },
      A3: {
        default: {
          kind: "talk",
          what: `designed_slide layout "question": "Would your answer have held up?" A twist on the case where two answers both look right; pairs decide which is best, and why.`,
        },
        alt: {
          kind: "talk",
          what: `designed_slide layout "compare": two answers to the case side by side; "Which is better, and why?"`,
        },
      },
      A4: {
        default: {
          kind: "paper",
          what: `A third case on paper: designed_slide layout "steps" with the case and what to decide, timer_secs on the host.`,
        },
        alt: {
          kind: "talk",
          what: `designed_slide layout "question": a third case talked through in pairs.`,
        },
      },
      D1: {
        default: {
          kind: "paper",
          what: `Make it: designed_slide layout "steps" on all three screens, the product (a plan, checklist, sheet or poster that would have prevented the case) and what a good one has (the criteria), timer_secs on the host.`,
        },
        alt: {
          kind: "activity",
          what: `whiteboard on all three screens: make the product as a drawing or labelled plan (image_search if it needs a picture to draw on).`,
        },
      },
      D2: {
        default: {
          kind: "talk",
          what: `designed_slide layout "steps": swap with another pair and check their product against the criteria, one thing to fix.`,
        },
      },
    },
  },
};

/** When a step cannot be filled the usual way, it changes form; the order holds. */
export type TopicFlags = {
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
};

const FORMS = {
  noVideo: {
    E1: {
      kind: "slide" as StepKind,
      what: `NO VIDEO: designed_slide layout "split" with image_search on the host, a short real-life case in two lines (the tutor reads the rest from teacher_says). screen1 and screen2: designed_slide layout "question", kicker "Listen for", the same two or three questions. Never write a YouTube link.`,
    },
  },
  opinion: {
    L3: {
      kind: "activity" as StepKind,
      what: `voting on all three screens: a strong statement about the topic, options "Agree", "Not sure", "Disagree".`,
    },
    D3: {
      kind: "activity" as StepKind,
      what: `voting on all three screens: the SAME statement and options as L3. Title it so the room sees who changed their mind.`,
    },
  },
  nothingToArgue: {
    A3: {
      kind: "talk" as StepKind,
      what: `Spot the mistake: designed_slide layout "compare", a worked example with one mistake beside the correct one (or two answers, one wrong); "Which is right? Find the mistake and explain it."`,
    },
  },
};

export type PlannedStep = {
  id: string;
  phase: Phase;
  label: string;
  mins: number;
  swap: boolean;
  /** In this plan, but dropped when the session is shortened to 45 minutes. */
  optional: boolean;
  default: StepForm;
  alt?: StepForm;
};

/** The exact steps, forms and minutes for a shape, a length and a topic. */
export function planSession(
  shapeId: ShapeId,
  length: SessionLength,
  flags: TopicFlags = {},
): PlannedStep[] {
  const shape = SHAPES[shapeId];
  const kept = BASE_STEPS.filter((s) => {
    if (s.long) return length === 90;
    if (s.short) return length >= 60;
    if (s.shortest) return length >= 45;
    return true;
  });
  const steps: PlannedStep[] = kept.map((s) => {
    const own = shape.steps[s.id];
    let def: StepForm = own?.default ?? COMMON[s.id];
    let alt = own?.alt;
    if (flags.noVideo && s.id === "E1") def = FORMS.noVideo.E1;
    if (flags.opinion && (s.id === "L3" || s.id === "D3")) def = FORMS.opinion[s.id];
    if (flags.nothingToArgue && s.id === "A3") {
      alt = def;
      def = FORMS.nothingToArgue.A3;
    }
    if (!def) throw new Error(`Shape ${shapeId} has nothing for step ${s.id}`);
    return {
      id: s.id,
      phase: s.phase,
      label: s.label,
      mins: s.mins,
      swap: !!s.swap && !!alt,
      optional: length === 60 && !!s.short,
      default: def,
      alt: s.swap ? alt : undefined,
    };
  });
  // Stretch or squeeze to the length: fixed steps keep their minutes, the
  // rest share what is left in proportion, at least 2 minutes each.
  const fixedMins = steps
    .filter((s) => BASE_STEPS.find((b) => b.id === s.id)?.fixed)
    .reduce((n, s) => n + s.mins, 0);
  const flexible = steps.filter((s) => !BASE_STEPS.find((b) => b.id === s.id)?.fixed);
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

/** The plan as the model reads it: one block per step. */
export function planForPrompt(steps: PlannedStep[]): string {
  return steps
    .map((s) => {
      const head = `${s.id} · ${s.phase} · ${s.label} · ${s.mins} min${s.optional ? " · optional" : ""}`;
      const def = `  DEFAULT (kind ${s.default.kind}): ${s.default.what}`;
      const alt = s.alt
        ? `\n  SWAP (kind ${s.alt.kind}), written in "alternative": ${s.alt.what}`
        : "";
      return `${head}\n${def}${alt}`;
    })
    .join("\n");
}

/** What changes for this topic, for the prompt. */
export function flagsForPrompt(flags: TopicFlags, shapeId: ShapeId): string {
  const lines: string[] = [];
  if (flags.sensitive)
    lines.push(
      "SENSITIVE TOPIC: use one made-up person throughout, never ask about learners' own experiences, and put a step-out rule and where to get help in the tutor note for L2." +
        (shapeId === "race"
          ? " Keep the competition on the tasks, never on the people in the case."
          : ""),
    );
  if (flags.safetyCritical)
    lines.push(
      "SAFETY-CRITICAL TOPIC: follow the safety rules (no figures, legal duties or thresholds stated as fact); list what the tutor must check in verify_before_teaching.",
    );
  if (flags.opinion)
    lines.push(
      "OPINION TOPIC: there is no right answer to the opening question; checks with right answers test facts that were taught, never opinions.",
    );
  if (flags.nothingToArgue)
    lines.push("FACTS OR A METHOD: the hard case is a mistake to spot, not a debate.");
  if (flags.lowReading)
    lines.push(
      'LOW READING LEVEL: every screen is short: titles of six words or fewer, three options at most on any question, aims as "I can ..." in six words or fewer, the tutor reads everything aloud.',
    );
  lines.push(
    flags.printed
      ? 'PRINTED RESOURCES: yes. Paper steps may use a printed sheet or cards; list each in "printables" (title and what is on it). Nothing is printed yet: the tutor makes them after the session is finished.'
      : 'PRINTED RESOURCES: no. Paper steps use plain paper or exercise books only; "printables" is an empty list.',
  );
  return lines.join("\n");
}

/** The SWAP lines for some steps only, for asking again for swaps the model left out. */
export function swapsForPrompt(steps: PlannedStep[], ids: string[]): string {
  return steps
    .filter((s) => s.alt && ids.includes(s.id))
    .map(
      (s) =>
        `${s.id} · ${s.phase} · ${s.label}\n  DEFAULT was (kind ${s.default.kind}): ${s.default.what}\n  SWAP (kind ${s.alt!.kind}): ${s.alt!.what}`,
    )
    .join("\n");
}

/** The whole shape section of the create prompt. */
export function shapePromptBlock(
  shapeId: ShapeId,
  steps: PlannedStep[],
  flags: TopicFlags,
): string {
  const shape = SHAPES[shapeId];
  return `
═══ THE SESSION SHAPE: ${shape.name.toUpperCase()} (follow it exactly) ═══
${shape.feel}
Look: "${shape.look}" on every designed_slide.

Write exactly these steps, in this order, one slot each, with these minutes. "step" in each slot is
the step id below. A step with a SWAP line also has "alternative": the other activity, complete and
ready, so the tutor can swap with no waiting. The two must be genuinely different activities.
These steps MUST each have "alternative": ${steps.filter((x) => x.swap).map((x) => x.id).join(", ")}. A session
missing any of them is incomplete.

${planForPrompt(steps)}

${flagsForPrompt(flags, shapeId)}
═══════════════════════════════════════════════════════════════`;
}
