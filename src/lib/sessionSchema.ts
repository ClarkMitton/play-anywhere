// ─────────────────────────────────────────────────────────────
// CANONICAL CONTRACT for AI-generated sessions.
//
// This file is the source of truth and the ONLY place these rules are enforced
// in full. The edge function deliberately does not duplicate it (Deno cannot
// import from src/, and a second copy of a 300-line schema would drift within a
// release); it does a shallow type check just to decide whether to retry. If
// you add a content type, add it here and to LEGAL_TYPES in
// supabase/functions/generate-session/index.ts.
//
// Why this matters: SlotRenderer falls through to a blank "Standing by"
// screen on an unknown content type, so invalid content does not throw. It
// looks fine in the designer and dies in front of a class. Nothing reaches
// the database without passing through here.
// ─────────────────────────────────────────────────────────────

import { z } from "zod";

// ─── Vocabularies, ported from the sibling Lesson Weaver app so both tools
// ─── describe learners the same way (src/types/lesson.ts).
export const LEVELS = [
  "Pre-Entry",
  "Entry 1",
  "Entry 2",
  "Entry 3",
  "Level 1",
  "Level 2",
  "Level 3",
  "HE/Foundation",
  "GCSE",
  "Functional Skills",
  "Other",
] as const;

export const DEPARTMENTS = [
  "Adult Skills",
  "Construction",
  "Early Years, Education and Social Care",
  "Engineering",
  "Science and Digital",
  "Professional and Creative",
  "14-16",
  "Apprenticeships",
  "PLW",
] as const;

export const LEAD_PHASES = ["Launch", "Establish", "Apply", "Demonstrate"] as const;

const ENTRY_LEVELS = ["Pre-Entry", "Entry 1", "Entry 2", "Entry 3"];
export function isEntryLevel(level: string): boolean {
  return ENTRY_LEVELS.includes(level);
}

// ─────────────────────────────────────────────
// The legal content types. Anything outside this union is rejected, which
// is what keeps the phantom teacher_note / html_upload / webpage / host_webcam
// types out of generated lessons.
// ─────────────────────────────────────────────

const waiting = z.object({ type: z.literal("waiting") });

const textSlide = z.object({
  type: z.literal("text_slide"),
  text: z.string().min(1),
  /** Optional heading, shown boxed above the main text. */
  title: z.string().optional(),
  subtitle: z.string().optional(),
  size: z.enum(["sm", "md", "lg", "xl", "2xl"]).optional(),
  color: z.string().optional(),
  /** A page that cannot be embedded (Kahoot), opened in a new tab from the Host only. */
  link: z.object({ url: z.string().min(1), label: z.string().optional() }).optional(),
  /** Starts the Host's corner timer when this slide opens, so the task stays on screen. */
  timer_secs: z.number().int().positive().optional(),
});

const image = z.object({
  type: z.literal("image"),
  url: z.string().min(1),
  title: z.string().optional(),
  file_name: z.string().optional(),
});

const youtube = z.object({
  type: z.literal("youtube"),
  url: z.string().min(1),
});

// An uploaded video file. Unlike YouTube or a Canva embed it can loop and
// start by itself, which is what an unattended welcome screen needs.
// Authored in the designer only: the model has no file to point at.
const video = z.object({
  type: z.literal("video"),
  url: z.string().min(1),
  file_name: z.string().optional(),
  loop: z.boolean().optional(),
});

// A sound file for a listening task. It plays on the Host only, when the tutor
// presses Play, and can be paused or played again; it never starts or moves
// the lesson on by itself.
// Authored in the designer only: the model has no file to point at.
const audio = z.object({
  type: z.literal("audio"),
  url: z.string().min(1),
  file_name: z.string().optional(),
  /** What learners are listening for, shown large while the sound plays. */
  title: z.string().optional(),
});

const embed = z.object({
  type: z.literal("embed"),
  url: z.string().min(1),
  /** What the page shows, in the tutor's words. The app cannot see inside an embed, so the lesson plan prints this. */
  description: z.string().optional(),
});

const confidenceChecker = z.object({
  type: z.literal("confidence_checker"),
  prompt: z.string().min(1),
  scale_mode: z.enum(["numbers", "emoji", "likert"]).optional(),
  max: z.number().int().min(2).max(10).optional(),
  optional_qualitative: z.boolean().optional(),
  checkpoint: z.enum(["start", "final"]).optional(),
});

const voting = z.object({
  type: z.literal("voting"),
  question: z.string().min(1),
  options: z.array(z.string().min(1)).min(2).max(6),
});

const quizBuzzer = z.object({
  type: z.literal("quiz_buzzer"),
  question: z.string().optional(),
  questions: z.array(z.string().min(1)).optional(),
  answers: z.array(z.string()).optional(),
  team1_name: z.string().optional(),
  team2_name: z.string().optional(),
});

const wheelSpinner = z.object({
  type: z.literal("wheel_spinner"),
  /** The task the spin feeds. When set, the result is shown plainly, not as a win. */
  prompt: z.string().optional(),
  items: z.array(z.string().min(1)).min(2).max(12),
});

const countdownTimer = z.object({
  type: z.literal("countdown_timer"),
  label: z.string().optional(),
  duration_secs: z.number().int().positive(),
});

const hostTimer = z.object({
  type: z.literal("host_timer"),
  label: z.string().optional(),
  duration_secs: z.number().int().positive(),
});

const multipleChoice = z.object({
  type: z.literal("multiple_choice"),
  id: z.string().optional(),
  text: z.string().min(1),
  options: z.array(z.string().min(1)).min(2).max(6),
  correct: z.number().int().min(0).optional(),
});

const trueOrFalse = z.object({
  type: z.literal("true_or_false"),
  id: z.string().optional(),
  text: z.string().min(1),
  correct_tf: z.boolean().optional(),
});

const roundQuestion = z.union([
  z.object({
    type: z.literal("multiple_choice"),
    id: z.string().optional(),
    text: z.string().min(1),
    options: z.array(z.string().min(1)).min(2).max(6),
    correct: z.number().int().min(0).optional(),
  }),
  z.object({
    type: z.literal("true_or_false"),
    id: z.string().optional(),
    text: z.string().min(1),
    correct_tf: z.boolean().optional(),
  }),
]);

const questionRound = z.object({
  type: z.literal("question_round"),
  questions: z.array(roundQuestion).min(1).max(10),
});

const wordCloud = z.object({
  type: z.literal("word_cloud"),
  prompt: z.string().min(1),
  title: z.string().optional(),
  max_words: z.number().int().min(1).max(10).optional(),
});

// A shared board for longer written answers. Learners type on the touch
// screens and the Host shows the board.
const padlet = z.object({
  type: z.literal("padlet"),
  question: z.string().min(1),
  title: z.string().optional(),
});

const rotationTimer = z.object({
  type: z.literal("rotation_timer"),
  label: z.string().optional(),
  details: z.string().optional(),
  rounds: z.number().int().min(1).max(12),
  round_secs: z.number().int().min(5),
  move_secs: z.number().int().min(0).max(120).optional(),
  move_text: z.string().optional(),
});

// Authored in the designer only: the model cannot place coordinates on an
// image it has not seen, so this is deliberately absent from LEGAL_TYPES.
const hazardHotspots = z.object({
  type: z.literal("hazard_hotspots"),
  url: z.string().min(1),
  title: z.string().optional(),
  hotspots: z
    .array(
      z.object({
        id: z.string().min(1),
        x: z.number().min(0).max(100),
        y: z.number().min(0).max(100),
        r: z.number().min(1).max(50).optional(),
        label: z.string().min(1),
      }),
    )
    .min(1),
});

// A slide with a proper layout and look (see components/DesignedSlide.tsx).
// The lesson agent writes these; image_search is a photo still to be found,
// filled from free stock photography after the build.
const designedSlide = z.object({
  type: z.literal("designed_slide"),
  layout: z.enum(["cover", "split", "steps", "statement", "compare", "question"]),
  look: z.enum(["clean", "paper", "bold", "calm", "night"]).optional(),
  kicker: z.string().optional(),
  title: z.string().min(1),
  text: z.string().optional(),
  points: z.array(z.string()).max(6).optional(),
  columns: z.array(z.object({ heading: z.string(), text: z.string() })).max(2).optional(),
  chip: z.string().optional(),
  image_url: z.string().optional(),
  image_search: z.string().optional(),
  /** Who took the photo and its licence, shown small on the slide (Openverse pictures need it). */
  image_credit: z.string().max(200).optional(),
  /** The photo's frame (components/DesignedSlide.tsx PHOTO_FRAMES); unset picks from the photo's shape. */
  image_frame: z.enum(["auto", "wide", "tall", "square", "screen"]).optional(),
  /** Starts the Host's corner timer when this slide opens. */
  timer_secs: z.number().int().positive().optional(),
});

const whiteboard = z.object({
  type: z.literal("whiteboard"),
  title: z.string().optional(),
  /** Optional picture learners draw on top of. */
  image_url: z.string().optional(),
  file_name: z.string().optional(),
  /** A photo still to be found to draw on (the lesson agent), filled from stock after the build. */
  image_search: z.string().optional(),
});


// ─────────────────────────────────────────────
// The five solo thinking activities (src/lib/games.ts has their types and the
// board logic). One definition goes on the host and both touch screens; each
// learner plays alone with instant feedback. Minimums and maximums here are
// what Create and the lesson agent are held to; games.ts gameProblem is the
// looser "can it run" check the designer uses.
// ─────────────────────────────────────────────

/** Words, a picture, or both; an emoji goes in text. */
const gameCard = z
  .object({
    text: z.string().max(80).optional(),
    image: z.string().optional(),
  })
  .refine((c) => !!(c.text ?? "").trim() || !!c.image, { message: "a card needs words or a picture" });

const matchSort = z.object({
  type: z.literal("match_sort"),
  title: z.string().optional(),
  prompt: z.string().optional(),
  mode: z.enum(["match", "sort", "gaps", "label"]),
  pairs: z
    .array(z.object({ left: gameCard, right: gameCard, fact: z.string().max(160).optional() }))
    .min(3)
    .max(10)
    .optional(),
  groups: z
    .array(z.object({ name: z.string().min(1).max(40), image: z.string().optional(), items: z.array(gameCard).min(2).max(8) }))
    .min(2)
    .max(4)
    .optional(),
  once: z.boolean().optional(),
  // Fill in the blanks: sentences with "___" and the word that goes there; spare words for the bank.
  gaps: z.array(z.object({ text: z.string().min(1).max(160), answer: z.string().min(1).max(40) })).min(3).max(8).optional(),
  extras: z.array(z.string().max(40)).max(3).optional(),
  // Label the photo: the names, and where each pin sits (percent from the top left).
  labels: z.array(z.object({ text: z.string().min(1).max(40) })).min(3).max(8).optional(),
  label_at: z.array(z.object({ x: z.number().min(0).max(100), y: z.number().min(0).max(100) })).max(8).optional(),
  image_url: z.string().optional(),
  image_search: z.string().optional(),
  image_credit: z.string().optional(),
  photo_missed: z.boolean().optional(),
});

const rankOrder = z.object({
  type: z.literal("rank_order"),
  title: z.string().optional(),
  prompt: z.string().optional(),
  /** In the right order, top first. Learners get them shuffled. */
  items: z.array(gameCard).min(3).max(8),
  top_label: z.string().max(40).optional(),
  bottom_label: z.string().max(40).optional(),
});

const closestNumber = z.object({
  type: z.literal("closest_number"),
  title: z.string().optional(),
  question: z.string().min(1),
  answer: z.number().finite(),
  unit: z.string().max(20).optional(),
  image: z.string().optional(),
  points: z.boolean().optional(),
});

const pairsGame = z.object({
  type: z.literal("pairs_game"),
  title: z.string().optional(),
  prompt: z.string().optional(),
  /** b left out: the pair is two of the same card. */
  pairs: z.array(z.object({ a: gameCard, b: gameCard.optional() })).min(4).max(16),
  timer: z.boolean().optional(),
  moves: z.boolean().optional(),
});

const anagram = z.object({
  type: z.literal("anagram"),
  title: z.string().optional(),
  words: z
    .array(
      z.object({
        word: z
          .string()
          .refine((w) => w.replace(/\s+/g, "").length >= 2 && w.replace(/\s+/g, "").length <= 16, { message: "a word is 2 to 16 letters" }),
        clue1: z.string().max(120).optional(),
        clue2: z.string().max(120).optional(),
      }),
    )
    .min(1)
    .max(8),
});

const GAME_TYPES_IN_SCHEMA = ["match_sort", "rank_order", "closest_number", "pairs_game", "anagram"];

/**
 * What a union member cannot say: a match needs its pairs, a sort its groups
 * (4 to 16 cards in all), and no two cards on a rank or a sort may be the
 * same words (the answer would be ambiguous). Returns plain sentences.
 */
export function gameShapeIssues(c: unknown): string[] {
  const g = c as { type?: string } & Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
  if (!g || !GAME_TYPES_IN_SCHEMA.includes(String(g.type))) return [];
  const label = (x: { text?: string; image?: string } | undefined) => String(x?.text ?? x?.image ?? "").trim().toLowerCase();
  const out: string[] = [];
  const dupes = (list: (string | undefined)[]) => list.filter((x, i) => x && list.indexOf(x) !== i);
  if (g.type === "match_sort") {
    if (g.mode === "gaps") {
      if (!Array.isArray(g.gaps)) out.push("fill in the blanks needs its sentences");
      else if (g.gaps.some((x: any) => !/_{2,}/.test(String(x?.text ?? "")))) out.push('every sentence needs its gap marked "___"'); // eslint-disable-line @typescript-eslint/no-explicit-any
    } else if (g.mode === "label") {
      if (!Array.isArray(g.labels)) out.push("label the photo needs its labels");
      else {
        const d = dupes(g.labels.map((l: any) => label(l))); // eslint-disable-line @typescript-eslint/no-explicit-any
        if (d.length) out.push(`the label "${d[0]}" is there twice`);
      }
    } else if (g.mode === "match") {
      if (!Array.isArray(g.pairs)) out.push("a match needs its pairs");
      else {
        const d = dupes(g.pairs.map((p: any) => label(p.left))); // eslint-disable-line @typescript-eslint/no-explicit-any
        if (d.length) out.push(`two pairs start with the same card ("${d[0]}")`);
      }
    } else {
      if (!Array.isArray(g.groups)) out.push("a sort needs its groups");
      else {
        const cards = g.groups.flatMap((x: any) => x.items ?? []); // eslint-disable-line @typescript-eslint/no-explicit-any
        if (cards.length < 4 || cards.length > 16) out.push(`a sort has 4 to 16 cards in all, not ${cards.length}`);
        const d = dupes(cards.map(label));
        if (d.length) out.push(`the card "${d[0]}" is in two places`);
      }
    }
  }
  if (g.type === "rank_order" && Array.isArray(g.items)) {
    const d = dupes(g.items.map(label));
    if (d.length) out.push(`"${d[0]}" is in the order twice`);
  }
  if (g.type === "pairs_game" && Array.isArray(g.pairs)) {
    const d = dupes(g.pairs.map((p: any) => label(p.a))); // eslint-disable-line @typescript-eslint/no-explicit-any
    if (d.length) out.push(`"${d[0]}" is on two pairs`);
  }
  return out;
}

export const contentSchema = z.discriminatedUnion("type", [
  waiting,
  textSlide,
  image,
  youtube,
  video,
  audio,
  embed,
  confidenceChecker,
  voting,
  quizBuzzer,
  wheelSpinner,
  countdownTimer,
  hostTimer,
  multipleChoice,
  trueOrFalse,
  questionRound,
  wordCloud,
  whiteboard,
  padlet,
  rotationTimer,
  hazardHotspots,
  designedSlide,
  matchSort,
  rankOrder,
  closestNumber,
  pairsGame,
  anagram,
]);

export type Content = z.infer<typeof contentSchema>;

// ─────────────────────────────────────────────
// Slots
// ─────────────────────────────────────────────

// Tools that write to the responses table, so the slot must wait for learners
// to submit rather than advancing on a timer. whiteboard is deliberately absent:
// it is a shared drawing surface that persists nothing.
const ANSWER_COLLECTING = [
  "multiple_choice",
  "true_or_false",
  "question_round",
  "confidence_checker",
  "voting",
  "word_cloud",
  // The five solo thinking games: each learner sends one result.
  "match_sort",
  "rank_order",
  "closest_number",
  "pairs_game",
  "anagram",
] as const;

export function isAnswerCollecting(type: string): boolean {
  return (ANSWER_COLLECTING as readonly string[]).includes(type);
}

/**
 * An alternative way to run the same moment.
 *
 * A sequence is all three screens together, so an alternative replaces the
 * whole set rather than one screen: swapping only Touch Screen 1 would break
 * the rule that both touch screens always show the same activity.
 */
export const slotAlternativeSchema = z
  .object({
    label: z.string().min(1),
    why: z.string().default(""),
    host: contentSchema,
    screen1: contentSchema,
    screen2: contentSchema,
  })
  .superRefine((alt, ctx) => addGameIssues(alt, ctx));

/** A game that breaks what a union member cannot say is reported on its screen. */
function addGameIssues(slot: { host: unknown; screen1: unknown; screen2: unknown }, ctx: z.RefinementCtx) {
  for (const screen of ["host", "screen1", "screen2"] as const)
    for (const message of gameShapeIssues(slot[screen]))
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: [screen], message });
}

export type SlotAlternative = z.infer<typeof slotAlternativeSchema>;

export const generatedSlotSchema = z
  .object({
    name: z.string().min(1),
    lead_phase: z.enum(LEAD_PHASES),
    duration_mins: z.number().min(1).max(60),
    recipe: z.string().min(1),
    host: contentSchema,
    screen1: contentSchema,
    screen2: contentSchema,
    /** Other ways to run this moment. Empty where there is no real choice. */
    alternatives: z.array(slotAlternativeSchema).max(2).default([]),
  })
  .superRefine((slot, ctx) => {
    addGameIssues(slot, ctx);
    // host_timer is invisible to the touch screens, so putting it there leaves
    // a blank screen with no way to recover.
    for (const screen of ["screen1", "screen2"] as const) {
      if (slot[screen].type === "host_timer") {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: [screen],
          message:
            "host_timer is host-only; use countdown_timer to show a timer on the touch screens",
        });
      }
    }

    // A single question is answered on screen2 only. If it lands on screen1 the
    // teacher surface becomes a duplicate answer pad and the script is lost.
    if (slot.screen1.type === "multiple_choice" || slot.screen1.type === "true_or_false") {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["screen1"],
        message:
          "single multiple_choice/true_or_false is answered on screen2 only; screen1 should carry the teacher script (use question_round if both touch screens should answer)",
      });
    }
  });

export type GeneratedSlot = z.infer<typeof generatedSlotSchema>;

// ─────────────────────────────────────────────
// Whole payload
// ─────────────────────────────────────────────

export const mediaRequestSchema = z.object({
  slot_index: z.number().int().min(0),
  screen: z.enum(["host", "screen1", "screen2"]),
  kind: z.enum(["image", "youtube"]),
  search_phrase: z.string().min(1),
  why: z.string().default(""),
});

export const generatedSessionSchema = z
  .object({
    lesson: z.object({
      title: z.string().min(1),
      description: z.string().default(""),
      estimated_duration_mins: z.number().int().positive(),
    }),
    teaching_notes: z.object({
      rationale: z.string().default(""),
      objectives: z.array(z.string()).default([]),
      run_sheet: z
        .array(
          z.object({
            slot_index: z.number().int().min(0),
            teacher_says: z.string().default(""),
            watch_for: z.string().default(""),
            /** What the tutor brings to show (Create, rule 2). */
            bring: z.string().optional(),
          }),
        )
        .default([]),
      verify_before_teaching: z.array(z.string()).default([]),
      safety_note: z.string().nullable().default(null),
    }),
    media_requests: z.array(mediaRequestSchema).default([]),
    slots: z.array(generatedSlotSchema).min(3).max(40),
  })
  .superRefine((session, ctx) => {
    // A "final" confidence check renders a start-versus-now comparison. Without
    // an earlier "start" it shows a comparison against nothing.
    const checkpoints: { index: number; checkpoint: string }[] = [];
    session.slots.forEach((slot, i) => {
      for (const screen of ["host", "screen1", "screen2"] as const) {
        const c = slot[screen];
        if (c.type === "confidence_checker" && c.checkpoint) {
          checkpoints.push({ index: i, checkpoint: c.checkpoint });
        }
      }
    });
    const firstStart = checkpoints.find((c) => c.checkpoint === "start");
    const firstFinal = checkpoints.find((c) => c.checkpoint === "final");
    if (firstFinal && (!firstStart || firstStart.index >= firstFinal.index)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["slots", firstFinal.index],
        message:
          'a confidence_checker with checkpoint "final" needs an earlier slot with checkpoint "start" to compare against',
      });
    }

    // LEAD runs in order. Going backwards means the lesson jumps phases.
    const order = LEAD_PHASES as readonly string[];
    let highest = 0;
    session.slots.forEach((slot, i) => {
      const rank = order.indexOf(slot.lead_phase);
      if (rank < highest) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["slots", i, "lead_phase"],
          message: `lead_phase went backwards to ${slot.lead_phase}; phases must run Launch to Demonstrate in order`,
        });
      }
      highest = Math.max(highest, rank);
    });
  });

export type GeneratedSession = z.infer<typeof generatedSessionSchema>;

// ─────────────────────────────────────────────
// The brief the form collects and the function consumes.
// ─────────────────────────────────────────────

export const briefSchema = z.object({
  topic: z.string().min(3),
  level: z.enum(LEVELS),
  department: z.enum(DEPARTMENTS),
  vocationalContext: z.string().default(""),
  durationMins: z.number().int().min(15).max(180),
  groupSize: z.number().int().min(1).max(60),
  threeScreens: z.boolean().default(true),
  shape: z.enum(["quiz-heavy", "discussion-heavy", "balanced"]).default("balanced"),
  /**
   * How image placeholders get filled on the review screen.
   * "none" leaves described placeholders for staff to source themselves.
   */
  imageSource: z.enum(["none", "stock", "ai"]).default("stock"),
  includeConfidenceArc: z.boolean().default(true),
  objectives: z.array(z.string()).default([]),
  notes: z.string().default(""),
  msFormUrl: z.string().default(""),
  documents: z
    .array(z.object({ name: z.string(), text: z.string() }))
    .max(3)
    .default([]),
});

export type Brief = z.infer<typeof briefSchema>;

/** Mirrors the app's own YouTube parser (SlotRenderer.tsx extractYouTubeId). */
export function extractYouTubeId(url: string): string | null {
  try {
    const u = new URL(url);
    if (u.hostname.includes("youtube.com")) {
      const v = u.searchParams.get("v");
      if (v) return v;
      // Shorts, embed and live links keep the ID in the path.
      const m = u.pathname.match(/^\/(?:shorts|embed|live)\/([\w-]{6,})/);
      return m ? m[1] : null;
    }
    if (u.hostname === "youtu.be") return u.pathname.slice(1).split("?")[0];
    return null;
  } catch {
    return null;
  }
}

/**
 * The address inside whatever a tutor pasted into an embed box.
 *
 * Sites hand out three different things under "share" or "embed": a plain
 * link, an <iframe> snippet, or (Jigsaw Planet) a preview picture wrapped in a
 * link. Only the first is an address. For the other two, take the iframe's src
 * or failing that the first link, and undo the HTML escaping of "&".
 */
export function extractEmbedUrl(raw: string): string {
  const trimmed = (raw ?? "").trim();
  if (!trimmed.includes("<")) return trimmed;
  const match =
    trimmed.match(/<iframe[^>]*\ssrc\s*=\s*["']([^"']+)["']/i) ??
    trimmed.match(/<a[^>]*\shref\s*=\s*["']([^"']+)["']/i);
  return match ? match[1].replace(/&amp;/g, "&").trim() : trimmed;
}

/**
 * Start and end times (whole seconds) carried on a YouTube link, as embed
 * params. Lets a lesson play one section of a long video: `&end=460` stops at
 * 7:40. Accepts `start` or YouTube's own `t` (plain seconds, or "90s").
 */
export function youTubeClipParams(url: string): string {
  try {
    const q = new URL(url).searchParams;
    const secs = (v: string | null) => {
      const n = v ? parseInt(v, 10) : NaN;
      return Number.isFinite(n) && n > 0 ? n : null;
    };
    const start = secs(q.get("start") ?? q.get("t"));
    const end = secs(q.get("end"));
    return `${start ? `&start=${start}` : ""}${end ? `&end=${end}` : ""}`;
  } catch {
    return "";
  }
}
