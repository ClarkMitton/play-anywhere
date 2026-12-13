// Create (docs/create-handover.md): turning what the "create" call returns
// into a lesson, and checking it against the shape it was asked for.
//
// No database import, so scripts/shapes-test.ts runs exactly these checks.
// The shapes are in supabase/functions/_shared/sessionShapes.ts and the
// activities they choose from in supabase/functions/_shared/activityBank.ts.

import type { DeckForAgent } from "./deckImport";
import { validateAgentBuild, type AgentDraft } from "./agentValidate";
import { printableProblems } from "./printKit";
import { gameProblem, isGame, type GameContent } from "./games";
import { contentSchema, gameShapeIssues } from "./sessionSchema";
import {
  kindOf,
  LOOK_CLOSELY,
  bandFor,
  photoRange,
  PICTURE_LAYOUTS,
  planSession,
  PRACTICE_CAP,
  PRACTICE_PIECES,
  SHOWS_IT,
  SHAPES,
  STEP_KINDS,
  SWAPS_PER_STEP,
  type PlannedStep,
  type SessionLength,
  type ShapeId,
  type StepKind,
  type TopicFlags,
} from "../../supabase/functions/_shared/sessionShapes";
import { activityById, BANK, isSoloGame, TOPIC_TYPES, type TopicType } from "../../supabase/functions/_shared/activityBank";
import type { SessionPlan } from "../../supabase/functions/_shared/sessionPlan";

/** Clark (8 Dec 2026): a quiz (question round, Questions & Answers, quiz buzzer) has at least this many questions. */
export const MIN_QUIZ_QUESTIONS = 5;

export {
  activityById,
  BANK,
  planSession,
  SHAPES,
  STEP_KINDS,
  SWAPS_PER_STEP,
  TOPIC_TYPES,
  type PlannedStep,
  type SessionLength,
  type ShapeId,
  type StepKind,
  type TopicFlags,
  type TopicType,
};

export type ShapeFit = "good" | "ok" | "not_recommended";

/** Call 1's answer. */
export type SessionOutline = {
  title: string;
  /** With an imported deck: the learners' level worked out from it ("Level 2", "ESOL Entry 3"). */
  level?: string;
  aims: string[];
  /** Where these learners will really use this (rule 1). Older outlines have none. */
  setting?: string;
  /** The common mistakes or myths at this level (rule 4). */
  mistakes?: string[];
  video_search: string;
  /** Words for a photo of the setting, looked for while the kind of session is chosen. */
  photo?: string;
  topic_type: TopicType;
  flags: {
    sensitive: boolean;
    safety_critical: boolean;
    opinion: boolean;
    nothing_to_argue: boolean;
    /** The skill is a conversation (a complaint, a consultation): practising it is the main task. */
    conversation?: boolean;
    /** How the course assesses this topic: exam-style work only where it is "exam" or "mixed". */
    assessment?: "exam" | "practical" | "mixed";
  };
  shapes: Record<ShapeId, { line: string; fit: ShapeFit; why: string }>;
};

/** What the page sends for call 2. */
export type CreateRequest = {
  input: { topic: string; level: string; length: SessionLength; printed: boolean; notes?: string; deck?: DeckForAgent };
  shape: ShapeId;
  aims: string[];
  flags: SessionOutline["flags"];
  topic_type?: TopicType;
  setting?: string;
  mistakes?: string[];
  video_search: string;
  /** The setting photo's search words, already looked for by the page (outline.photo). */
  setting_photo?: string;
  /** Clips already found ("clips", started on the mode screen); absent means search now. */
  clips?: FoundClip[];
  /** "later": write no swaps now; the page asks for them with "swaps" once the session shows. */
  swaps?: "later";
  /** The plan from "plan": the slides and the swaps are written from it at the same time. */
  plan?: SessionPlan;
  /** With a plan: write only these steps (clock order), as one batch of the slides. */
  only?: string[];
  /** False switches the clip search off (the shapes test uses it). */
  videos?: boolean;
};

/** A clip found for the topic, with its transcript for the model. */
export type FoundClip = { url: string; title: string; channel: string; seconds: number; transcript: string };

/** Call 2's answer, as the function returns it. */
export type CreateReply = {
  data: unknown;
  plan: PlannedStep[];
  flags: TopicFlags;
  videos: { url: string; title: string; channel: string; seconds: number }[];
};

type Screen = Record<string, unknown> & { type?: string };
type RawAlt = {
  activity?: string;
  name?: string;
  kind?: string;
  host?: Screen;
  screen1?: Screen;
  screen2?: Screen;
  teacher_says?: string;
  watch_for?: string;
  /** What the tutor brings to show (rule 2). */
  bring?: string;
  /** The tutor's own link (a YouTube clip or a Wordwall), put in on the Create page: not held to the menus. */
  own?: boolean;
};
type RawStep = RawAlt & {
  step?: string;
  lead_phase?: string;
  alternatives?: RawAlt[];
  /** The first version of the shapes had one swap here; still read. */
  alternative?: RawAlt;
};
export type Printable = { step?: string; activity?: string; piece?: string; title?: string; per?: string; items?: string[]; what?: string };
type Raw = {
  lesson?: { title?: string; description?: string; level?: string };
  aims?: unknown[];
  teaching_notes?: Record<string, unknown>;
  printables?: Printable[];
  slots?: RawStep[];
};

/** One ready activity for a step: what is in the slot, or one to swap to. */
export type StepChoice = {
  activity: string | null;
  name: string;
  kind: StepKind;
  host: Screen;
  screen1: Screen;
  screen2: Screen;
  teacher_says: string;
  watch_for: string;
  bring: string;
};

/** Per step, what the Clock view and Swap need beside the lesson itself. */
export type StepMeta = {
  step: string;
  activity: string | null;
  kind: StepKind;
  optional: boolean;
  /** The other activities ready to swap in (two on a swap step). */
  alts: StepChoice[];
};

const SCREENS = ["host", "screen1", "screen2"] as const;
const INTERACTIVE = [
  "voting",
  "word_cloud",
  "padlet",
  "wheel_spinner",
  "question_round",
  "quiz_buzzer",
  "whiteboard",
  "multiple_choice",
  "true_or_false",
  // The solo thinking games (src/lib/games.ts). A drag and drop counts as two
  // activities, a match and a sort (see appType).
  "match_sort:match",
  "match_sort:sort",
  "rank_order",
  "closest_number",
  "pairs_game",
  "anagram",
];
/** What counts as "the same app activity" for the no-repeats rule: a match and a sort are different tasks. */
const appType = (c?: Screen | null) => (c?.type === "match_sort" ? `match_sort:${String(c.mode ?? "match")}` : String(c?.type));
const appName = (t: string) => (t.startsWith("match_sort:") ? `drag and drop (${t.slice(11)})` : t.replace(/_/g, " "));
const QUESTIONS = ["voting", "multiple_choice", "true_or_false", "question_round", "quiz_buzzer"];
const NOT_IN_CREATE = ["rotation_timer", "hazard_hotspots", "embed", "image", "video", "audio", "text_slide"];
const asKind = (k: unknown, fallback: StepKind): StepKind =>
  STEP_KINDS.includes(k as StepKind) ? (k as StepKind) : fallback;
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const words = (s: unknown) =>
  String(s ?? "")
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
const norm = (s: unknown) =>
  String(s ?? "")
    .toLowerCase()
    .replace(/[^a-z0-9 ]/g, "")
    .replace(/\s+/g, " ")
    .trim();
export const youTubeId = (url: unknown) =>
  /(?:youtube\.com\/(?:watch\?(?:[^#\s]*&)?v=|shorts\/|embed\/)|youtu\.be\/)([\w-]{11})/.exec(
    String(url ?? ""),
  )?.[1] ?? null;

/** One of SCREEN'D's own illustrations (lib/illustrations.ts), not a stock photo. */
const isOurIllustration = (url: unknown) => typeof url === "string" && url.includes("/lessons/illustrations/");
const PHOTO_KEYS = ["image_search", "image_url", "image_credit", "image_frame"];
/** A screen that asks for, or has, a photo. */
export const hasPhoto = (c?: Screen | null) =>
  !!c && !c.photo_missed && (!!String(c.image_search ?? "").trim() || !!c.image_url);
const DOING =
  /\b(tell|talk|discuss|decide|choose|pick|find|spot|sort|rank|order|match|put|write|draw|circle|label|explain|predict|guess|say|ask|agree|score|tick|check|swap|make|build|plan|list|name|read|listen|watch|work|solve|complete|show|vote|answer|share|compare|bin|try|fold|measure|act)\b/i;
/** A slide that gives the learner something to do: it asks a question, or says what to do. */
const hasJob = (c: Screen) => {
  const said = [c.kicker, c.title, c.text].map((x) => String(x ?? "")).join(" ");
  const points = Array.isArray(c.points) ? c.points.map(String).join(" ") : "";
  return /\?/.test(`${said} ${points}`) || DOING.test(said);
};
const dropPhoto = (c: Screen) => {
  for (const k of PHOTO_KEYS) delete c[k];
};

/** Remove every `image` from a game's cards, groups and question; true when anything was removed. */
function stripCardPictures(c: Screen): boolean {
  let removed = false;
  const walk = (x: unknown) => {
    if (Array.isArray(x)) return x.forEach(walk);
    if (!x || typeof x !== "object") return;
    const o = x as Record<string, unknown>;
    if ("image" in o) {
      delete o.image;
      removed = true;
    }
    Object.values(o).forEach(walk);
  };
  walk(c);
  return removed;
}

/** A step's swaps, from the current shape ("alternatives") or the first one ("alternative"). */
function altsOf(s: RawStep): RawAlt[] {
  const list = Array.isArray(s.alternatives) ? s.alternatives : s.alternative ? [s.alternative] : [];
  // A swap only offered (named by the plan, written when the tutor picks it) is not one yet.
  return list.filter((a) => a && typeof a === "object" && !(a as { pending_swap?: boolean }).pending_swap);
}

/** Swaps the plan offers that are written only when the tutor picks one (9 Dec 2026). */
function offeredOf(s: RawStep): number {
  return (Array.isArray(s.alternatives) ? s.alternatives : []).filter((a) => (a as { pending_swap?: boolean } | null)?.pending_swap).length;
}

/**
 * Small slips the model makes now and then, put right before anything is
 * checked (from the shapes test, 8 Dec 2026): a question written under
 * "question" instead of "text", a learner screen 2 that differs from screen 1,
 * and several questions where the closing question should be one. Returns a
 * tidied copy and a note for each fix.
 */
/**
 * The imported deck's pictures by id ("deck:3" → its stored address), set by the Create page
 * while a deck is in use (lib/deckImport.ts). The AI names a deck picture by id, never by address.
 */
let deckPictures: Record<string, string> = {};
export function setDeckPictures(map: Record<string, string>) {
  deckPictures = { ...map };
}

export function tidyCreated(raw: unknown): { data: Raw; fixes: string[] } {
  const data = JSON.parse(JSON.stringify(raw ?? {})) as Raw;
  const fixes: string[] = [];
  // A deck picture named by id goes in as its stored address; an id that is not in the deck becomes no picture.
  const useDeckPicture = (c: unknown) => {
    const s = c as Screen | undefined;
    const want = String(s?.image_search ?? "").trim().toLowerCase();
    if (!s || !/^deck:\s*\d+$/.test(want)) return;
    const url = deckPictures[want.replace(/\s+/g, "")];
    delete s.image_search;
    if (url) s.image_url = url;
  };
  const fixQuestion = (q: Screen | undefined, where: string) => {
    if (!q || (q.type !== "multiple_choice" && q.type !== "true_or_false")) return;
    if (!q.text && typeof q.question === "string") {
      q.text = q.question;
      delete q.question;
      fixes.push(`${where}: question written as "question", moved to "text"`);
    }
  };
  const slots = Array.isArray(data.slots) ? data.slots : [];
  for (const s of slots) for (const holder of [s, ...altsOf(s)]) for (const k of SCREENS) useDeckPicture(holder[k]);
  for (const s of slots) {
    if (!s.alternatives && s.alternative) {
      s.alternatives = [s.alternative];
      delete s.alternative;
    }
  }
  // The closing question is ONE question: the opening one, now with its
  // answer. When the model writes several, keep the one that matches the
  // opening vote (or the first).
  const opening = norm(slots.find((x) => x.step === "L3")?.screen1?.question);
  for (const s of slots) {
    if (s.step !== "D3") continue;
    for (const k of SCREENS) {
      const c = s[k];
      const qs = Array.isArray(c?.questions) ? (c!.questions as Screen[]) : [];
      if (c?.type !== "question_round" || qs.length < 2) continue;
      c.questions = [qs.find((q) => norm(q.text ?? q.question) === opening) ?? qs[0]];
      if (k === "screen1") fixes.push(`D3: kept the one closing question (it had ${qs.length})`);
    }
  }
  // Before and after: the big screen compares D3 with L3 only when the options
  // are exactly the same and in the same order. Same options in another order
  // are put back in L3's order, the right answer moving with them.
  const openOpts = optionsOf(slots.find((x) => x.step === "L3")?.screen1);
  for (const s of slots) {
    if (s.step !== "D3" || !openOpts) continue;
    for (const k of SCREENS) {
      const q = askIn(s[k]);
      const opts = optionsOf(q ?? undefined);
      if (!q || !opts || opts.length !== openOpts.length) continue;
      const order = openOpts.map((o) => opts.findIndex((x) => norm(x) === norm(o)));
      if (order.some((i) => i < 0) || order.every((i, n) => i === n)) continue;
      const right = typeof q.correct === "number" ? q.correct : null;
      q.options = order.map((i) => opts[i]);
      if (right !== null) q.correct = order.indexOf(right);
      if (k === "screen1") fixes.push("D3: options put in the same order as L3 (so the big screen shows before and after)");
    }
  }
  // Time said in words goes stale when minutes move: take it out of what learners and tutors read (rule 8).
  const stripTimes = (o: unknown): boolean => {
    let changed = false;
    if (Array.isArray(o)) {
      o.forEach((v, i) => {
        if (typeof v === "string") {
          const t = withoutStepLength(v);
          if (t !== v) { o[i] = t; changed = true; }
        } else if (stripTimes(v)) changed = true;
      });
    } else if (o && typeof o === "object") {
      const rec = o as Record<string, unknown>;
      for (const [k, v] of Object.entries(rec)) {
        if (/url|image|search|credit|type|layout|look|frame|^id$/i.test(k)) continue;
        if (typeof v === "string") {
          const t = withoutStepLength(v);
          if (t !== v) { rec[k] = t; changed = true; }
        } else if (stripTimes(v)) changed = true;
      }
    }
    return changed;
  };
  for (const s of slots) {
    if (s.own || s.step === "BREAK") continue;
    for (const holder of [s, ...altsOf(s)]) {
      let any = false;
      for (const k of [...SCREENS, "teacher_says", "watch_for"] as const) {
        const v = (holder as Record<string, unknown>)[k];
        if (typeof v === "string") {
          const t = withoutStepLength(v);
          if (t !== v) { (holder as Record<string, unknown>)[k] = t; any = true; }
        } else if (stripTimes(v)) any = true;
      }
      if (any) fixes.push(`${s.step}: the step's length taken out of the words (the timer shows it)`);
    }
  }
  // "out of 7" on a screen that lists 4 points: the count follows the list (rule 8; the AI miscounts).
  for (const s of slots) {
    for (const holder of [s, ...altsOf(s)]) {
      const h = holder.host;
      const n = Array.isArray(h?.points) ? h!.points.length : 0;
      if (!h || !n) continue;
      for (const key of ["title", "text"] as const) {
        const v = h[key];
        if (typeof v !== "string") continue;
        const fixed = v.replace(/\bout of (\d+)\b/i, (m, d) => (Number(d) === n ? m : `out of ${n}`));
        if (fixed !== v) {
          h[key] = fixed;
          fixes.push(`${s.step}: "out of" made to match the ${n} points listed`);
        }
      }
    }
  }
  for (const s of slots) {
    for (const holder of [s, ...altsOf(s)]) {
      const where = `${s.step}${holder === s ? "" : ` swap ${holder.activity ?? ""}`}`;
      // The AI cannot point at a picture it has not got: emoji go in the card's
      // words, so any card picture address it wrote is dropped.
      for (const k of SCREENS) {
        const c = holder[k];
        if (c && isGame(String(c.type)) && stripCardPictures(c)) fixes.push(`${where} ${k}: card picture addresses taken out (use an emoji in the words)`);
      }
      // One definition on all three screens: the big screen runs the same game (progress and answers).
      if (holder.screen1 && isGame(String(holder.screen1.type)) && !same(holder.host, holder.screen1)) {
        holder.host = JSON.parse(JSON.stringify(holder.screen1));
        fixes.push(`${where}: big screen made the same game as the learner screens`);
      }
      // Rule 7: a photo shows only on cover, split and question slides (or a
      // whiteboard); anywhere else it would be fetched and never seen. And the
      // learner screens get one only when the task is on the photo, because
      // forty phones each download their own copy.
      const onLearners = LOOK_CLOSELY.includes(String(holder.activity ?? ""));
      for (const k of SCREENS) {
        const c = holder[k];
        if (!c || !hasPhoto(c)) continue;
        const fewPoints = !Array.isArray(c.points) || c.points.length <= 4;
        if (c.type === "designed_slide" && ["steps", "statement"].includes(String(c.layout)) && fewPoints && (k === "host" || onLearners)) {
          // A split shows the same points beside the photo, so keep the photo.
          if (k !== "screen2") fixes.push(`${where} ${k}: ${c.layout} slide made a split, so its photo shows`);
          c.layout = "split";
        } else if (c.type === "designed_slide" && !PICTURE_LAYOUTS.includes(String(c.layout ?? ""))) {
          dropPhoto(c);
          if (k !== "screen2") fixes.push(`${where} ${k}: photo dropped from a ${c.layout ?? "plain"} slide, which cannot show one`);
        } else if (k !== "host" && !onLearners) {
          dropPhoto(c);
          if (k === "screen1") fixes.push(`${where}: photo kept to the big screen`);
        }
      }
      for (const k of SCREENS) {
        const c = holder[k];
        fixQuestion(c, `${s.step} ${k}`);
        for (const q of Array.isArray(c?.questions) ? (c!.questions as Screen[]) : []) fixQuestion(q, `${s.step} ${k}`);
      }
      if (holder.screen1 && !same(holder.screen1, holder.screen2)) {
        holder.screen2 = JSON.parse(JSON.stringify(holder.screen1));
        fixes.push(`${s.step}${holder === s ? "" : ` swap ${holder.activity ?? ""}`}: screen2 made the same as screen1`);
      }
    }
  }
  return { data, fixes };
}

/** The closing question: one multiple choice with its answer, on its own or as a one-question round. */
/** The one vote or multiple choice on a screen (a round of one question counts). */
function askIn(c: Screen | undefined): Screen | null {
  if (!c) return null;
  if (c.type === "voting" || c.type === "multiple_choice") return c;
  return closingQuestion(c);
}

function optionsOf(c: Screen | undefined): string[] | null {
  const q = askIn(c);
  return q && Array.isArray(q.options) ? (q.options as unknown[]).map(String) : null;
}

function closingQuestion(c: Screen): Screen | null {
  if (c.type === "multiple_choice") return c;
  const qs = Array.isArray(c.questions) ? (c.questions as Screen[]) : [];
  return c.type === "question_round" && qs.length === 1 && qs[0]?.type === "multiple_choice" ? qs[0] : null;
}

const choiceOf = (a: RawAlt, p: PlannedStep | undefined): StepChoice => ({
  activity: a.activity ?? null,
  name: String(a.name ?? p?.label ?? "Swap"),
  kind: asKind(a.kind, (p && kindOf(p, a.activity)) ?? "activity"),
  host: a.host ?? {},
  screen1: a.screen1 ?? {},
  screen2: a.screen2 ?? a.screen1 ?? {},
  teacher_says: String(a.teacher_says ?? ""),
  watch_for: String(a.watch_for ?? ""),
  bring: String(a.bring ?? ""),
});

/**
 * The create reply in the lesson agent's build shape, so it goes through the
 * same repair and checks as every other AI-written lesson. Minutes come from
 * the plan, never the model, so the session always adds up.
 */
export function toBuild(raw: unknown, plan: PlannedStep[]): { build: Record<string, unknown>; meta: StepMeta[] } {
  const d = tidyCreated(raw).data;
  const slots = Array.isArray(d.slots) ? d.slots : [];
  const byStep = new Map(plan.map((p) => [p.id, p]));
  const meta: StepMeta[] = [];
  const built = slots.map((s, i) => {
    const p = (s.step && byStep.get(s.step)) || plan[i];
    meta.push({
      step: s.step ?? p?.id ?? `?${i}`,
      activity: s.activity ?? null,
      kind: asKind(s.kind, (p && kindOf(p, s.activity)) ?? "slide"),
      optional: !!p?.optional,
      alts: altsOf(s)
        .filter((a) => a.host && a.screen1)
        .map((a) => choiceOf(a, p)),
    });
    return {
      name: s.name ?? p?.label ?? `Step ${i + 1}`,
      lead_phase: s.lead_phase ?? p?.phase,
      duration_mins: p?.mins ?? 3,
      host: s.host,
      screen1: s.screen1,
      screen2: s.screen2,
    };
  });
  const aims = (Array.isArray(d.aims) ? d.aims : []).map(String);
  const build = {
    lesson: { ...d.lesson },
    teaching_notes: {
      ...(d.teaching_notes ?? {}),
      objectives: aims,
      printables_wanted: (d.printables ?? []).filter((x) => x && x.title),
      run_sheet: slots.map((s, i) => ({
        slot_index: i,
        teacher_says: String(s.teacher_says ?? ""),
        watch_for: String(s.watch_for ?? ""),
        ...(String(s.bring ?? "").trim() ? { bring: String(s.bring).trim() } : {}),
      })),
    },
    slots: built,
  };
  return { build, meta };
}

/**
 * What stops one written slide (or swap) from being shown: empty when the
 * screens can draw it. One broken slide used to fail the whole session's
 * validation ("This one did not come out right", the only way out a full
 * rebuild); now each is checked as it arrives and only that step is re-asked.
 */
export function slideIssues(slot: unknown, plan: PlannedStep[]): string[] {
  const s = slot as RawStep | null;
  if (!s || typeof s !== "object" || !s.host || !s.screen1) return ["a screen is missing"];
  const { alternatives: _a, alternative: _b, ...own } = s;
  // A session needs three steps to validate: two plain slides stand beside the one being checked.
  const plain = { type: "designed_slide", layout: "statement", look: "clean", title: "Check" };
  const filler = (n: number) => ({ step: `_${n}`, name: "Check", host: plain, screen1: plain, screen2: plain });
  const { build } = toBuild({ lesson: { title: "Check", description: "" }, slots: [own, filler(1), filler(2)] }, plan.filter((p) => p.id === s.step));
  const v = validateAgentBuild(build);
  if (!v.ok) return v.issues;
  return v.draft.session.slots.length === 3 ? [] : ["the slide could not be repaired"];
}

export type ShapeCheck = {
  /** Rule breaks: each one means the session is not as the shape asked. */
  problems: string[];
  /** Worth knowing, not a failure (repairs made, small gaps). */
  notes: string[];
  stats: {
    steps: number;
    minutes: number;
    awayPct: number;
    swaps: number;
    swapsReady: number;
    /** Distinct activities across the session, in the slots and ready to swap. */
    activities: number;
    printables: number;
  };
  /** The repaired lesson, when it passed validation. */
  draft: AgentDraft | null;
  meta: StepMeta[];
};

/**
 * Check a created session against its plan: the shape's order and phases,
 * aims, activities chosen from each step's menu and done as described, no
 * activity twice, ask then reveal, time away from screens, every swap step
 * with two complete and different alternatives, clips only from the search,
 * printed resources listed, reading load. Then the same repair and
 * validation as every other AI-written lesson.
 */
/** Every piece of words in a screen (titles, text, points, options, questions), not addresses. */
function wordsIn(x: unknown): string[] {
  if (typeof x === "string") return [x];
  if (Array.isArray(x)) return x.flatMap(wordsIn);
  if (x && typeof x === "object")
    return Object.entries(x as Record<string, unknown>)
      .filter(([k]) => !/url|image|search|credit|type|layout|look|frame|^id$/i.test(k))
      .flatMap(([, v]) => wordsIn(v));
  return [];
}

/** The words that carry meaning: five letters or more, not the everyday ones. */
const COMMON = new Set(["about", "after", "again", "their", "there", "these", "those", "which", "where", "while", "would", "could", "should", "every", "other", "think", "learners", "partner", "screen", "answer", "write", "people"]);
const contentWords = (s: string) =>
  new Set((s.toLowerCase().match(/[a-z][a-z'-]{4,}/g) ?? []).map((w) => w.slice(0, 6)).filter((w) => !COMMON.has(w)));

/** A topic's key words, cut to a stem so "phoning" finds "phone" and "preventing" finds "Prevent". */
const topicStems = (s: string) =>
  new Set(
    (s.toLowerCase().match(/[a-z][a-z'-]{3,}/g) ?? [])
      .filter((w) => !COMMON.has(w) && !["with", "from", "into", "your", "what", "when", "before", "using", "making", "doing", "working"].includes(w))
      .map((w) => w.replace(/(ing|ed|es|s)$/, "").slice(0, 6))
      .filter((w) => w.length >= 4),
  );
const NUMBER_WORDS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"];
const numberOf = (x: string) => {
  const n = Number(/\d+/.exec(x)?.[0]);
  if (!Number.isNaN(n)) return n;
  const w = x.toLowerCase();
  return w === "fifteen" ? 15 : w === "twenty" ? 20 : Math.max(0, NUMBER_WORDS.indexOf(w));
};

/**
 * The step's own length said in words ("You have 9 minutes to sort the cards"), taken out: the timer
 * shows it and tutors move minutes. Only the long forms go (3+ minutes after "you have", "in the next"
 * and "within"; 5+ after "for"), so a short instruction ("talk for one minute, then swap") stays.
 */
const TIME_STRIP = /\b(?:(?:you have|you've got|you get)\s+(\w+)\s+minutes?(?:\s+(?:to|for))?|(?:in the next|within)\s+(\w+)\s+minutes?,?|for\s+(\w+)\s+minutes?)(?=[\s.,!?;:]|$)\s*/gi;
export function withoutStepLength(text: string): string {
  const out = text.replace(TIME_STRIP, (m, a?: string, b?: string, c?: string) => {
    const n = numberOf(String(a ?? b ?? c));
    return n >= (c ? 5 : 3) ? "" : m;
  });
  if (out === text) return text;
  return out
    .replace(/\s+([.,!?;:])/g, "$1")
    .replace(/\s{2,}/g, " ")
    .replace(/(^|[.!?]\s+)([a-z])/g, (_m, pre: string, ch: string) => pre + ch.toUpperCase())
    .trim();
}

/** A made-up local detail: a room, block or extension number the AI cannot know. */
const INVENTED_PLACE = /\b(room|rm\.?|block|wing|building|lab|classroom|ext\.?|extension)\s+[A-Z]?\d{1,4}[A-Z]?\b/i;
/** A time written into the words ("you have 9 minutes", "for 5 minutes", "a 10-minute task"). */
const TIME_IN_WORDS = /\b(you have|you've got|you get|for|take|spend|in the next|within)\s+(\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten|twelve|fifteen|twenty)\s+minutes?\b|\b\d{1,2}[- ]minute (task|activity|step|challenge|round)\b/i;
/** A label left in front of learners' words ("Card 1:", "Role A -", "Item 3:"). */
const LABEL = /^\s*(card|role card|role|item|strip|statement|case card)\s*([A-Z]|\d{1,2})\s*[:\-–—.)]/i;
const AI_NOTE = /\b(note to (the )?ai|placeholder|lorem ipsum|todo|insert (name|text|here)|\[[a-z ]+\])/i;

/** Every multiple choice question on a screen, with the index of the right option when it is set. */
function questionsOf(c?: Screen | null): { text: string; options: string[]; correct?: number }[] {
  if (!c) return [];
  const one = (q: Screen) => {
    const options = Array.isArray(q.options) ? (q.options as unknown[]).map((x) => String(x ?? "")) : [];
    const n = typeof q.correct === "number" ? q.correct : typeof q.correct_index === "number" ? q.correct_index : undefined;
    return options.length >= 2 && String(q.type ?? c.type) !== "voting"
      ? [{ text: String(q.text ?? q.question ?? ""), options, correct: n !== undefined && n >= 0 && n < options.length ? n : undefined }]
      : [];
  };
  return Array.isArray(c.questions) ? (c.questions as Screen[]).flatMap(one) : one(c);
}

export function checkShapedSession(
  raw: unknown,
  plan: PlannedStep[],
  opts: { videos?: string[]; flags?: TopicFlags; topic?: string; mistakes?: string[] } = {},
): ShapeCheck {
  const problems: string[] = [];
  const tidied = tidyCreated(raw);
  const notes: string[] = tidied.fixes.map((f) => `tidied: ${f}`);
  const d = tidied.data;
  const slots: RawStep[] = Array.isArray(d.slots) ? d.slots : [];
  const flags = opts.flags ?? {};
  const allowed = new Set((opts.videos ?? []).map(youTubeId).filter(Boolean));
  const planOf = (id?: string) => plan.find((x) => x.id === id);

  // Order and phases.
  const got = slots.map((s) => String(s.step ?? "?"));
  const want = plan.map((p) => p.id);
  if (!same(got, want)) problems.push(`steps are ${got.join(" ")} but the shape asks for ${want.join(" ")}`);
  slots.forEach((s, i) => {
    const p = planOf(s.step);
    const label = s.step ?? `slot ${i + 1}`;
    if (p && s.lead_phase !== p.phase) problems.push(`${label}: phase is ${s.lead_phase} but should be ${p.phase}`);
    if (!STEP_KINDS.includes(s.kind as StepKind))
      problems.push(`${label}: kind "${s.kind}" is not one of ${STEP_KINDS.join(", ")}`);
    if (!String(s.teacher_says ?? "").trim() || !String(s.watch_for ?? "").trim())
      problems.push(`${label}: tutor note missing`);
  });

  // Each chosen activity comes from the step's menu and is done as it says.
  const doneAs = (where: string, a: RawAlt, p: PlannedStep) => {
    // The tutor's own clip or Wordwall is theirs to choose, not the menu's.
    if (a.own) return;
    const item = p.menu?.find((m) => m.id === a.activity);
    if (!item) {
      problems.push(`${where}: activity "${a.activity ?? "none"}" is not on this step's menu (${p.menu?.map((m) => m.id).join(", ")})`);
      return;
    }
    if (a.screen1?.type !== item.type) problems.push(`${where}: ${item.id} should show a ${item.type} on the learner screens, not ${a.screen1?.type}`);
    if (item.hostType && a.host?.type !== item.hostType) problems.push(`${where}: ${item.id} should show a ${item.hostType} on the big screen`);
    if (a.kind && a.kind !== item.kind) notes.push(`${where}: kind is ${a.kind}, ${item.id} is ${item.kind}`);
  };
  const usedIds = new Map<string, string[]>();
  for (const s of slots) {
    const p = planOf(s.step);
    if (!p?.menu) continue;
    doneAs(String(s.step), s, p);
    if (s.activity) usedIds.set(s.activity, [...(usedIds.get(s.activity) ?? []), String(s.step)]);
  }
  for (const [id, where] of usedIds)
    if (where.length > 1) problems.push(`${id} is used in ${where.length} slots (${where.join(", ")})`);

  const at = (id: string) => slots.find((s) => s.step === id);
  const learner = (s?: RawStep) => s?.screen1 ?? {};

  // Aims.
  const aims = Array.isArray(d.aims) ? d.aims.map(String).filter(Boolean) : [];
  if (aims.length !== 3) problems.push(`there should be 3 learning aims, not ${aims.length}`);
  const aimsSlide = at("L2")?.host;
  if (aimsSlide?.type !== "designed_slide" || !Array.isArray(aimsSlide.points) || aimsSlide.points.length !== 3)
    problems.push("L2 should be a designed slide listing the three aims");

  // The opening question, asked again at the end.
  const open = learner(at("L3"));
  const close = learner(at("D3"));
  if (open.type !== "voting") problems.push(`L3 should be a vote, not ${open.type}`);
  if (flags.opinion) {
    if (close.type !== "voting") problems.push(`D3 should repeat the opening vote (opinion topic), not ${close.type}`);
  } else if (typeof closingQuestion(close)?.correct !== "number") {
    problems.push("D3 should be one multiple choice question with its answer set");
  }
  if (open.type && close.type && norm(open.question) !== norm(close.type === "voting" ? close.question : closingQuestion(close)?.text))
    notes.push("D3 does not use exactly the same words as L3");
  const openOptions = optionsOf(open);
  const closeOptions = optionsOf(close);
  if (openOptions && closeOptions && openOptions.map(norm).join("|") !== closeOptions.map(norm).join("|"))
    problems.push("D3 should have exactly the same options as L3, in the same order (the big screen shows before and after)");

  // The quick check has every answer set.
  const check = learner(at("E4"));
  if (at("E4") && !at("E4")?.own) {
    const qs = Array.isArray(check.questions) ? (check.questions as Screen[]) : [];
    if (check.type !== "question_round") problems.push(`E4 should be a question round, not ${check.type}`);
    else if (qs.some((q) => (q.type === "multiple_choice" ? typeof q.correct !== "number" : typeof q.correct_tf !== "boolean")))
      problems.push("E4 has a question with no answer set");
  }

  // Every screen, in the slots and in the swaps.
  const everyScreen: [string, Screen, boolean][] = [];
  slots.forEach((s) => {
    for (const k of SCREENS) if (s[k]) everyScreen.push([`${s.step} ${k}`, s[k]!, !!s.own]);
    altsOf(s).forEach((a, n) => {
      for (const k of SCREENS) if (a[k]) everyScreen.push([`${s.step} swap${n + 1} ${k}`, a[k]!, !!a.own]);
    });
  });
  for (const [where, c, own] of everyScreen) {
    // A tutor's own clip or Wordwall is theirs to vouch for.
    if (own) continue;
    if (c.type === "youtube" && !allowed.has(youTubeId(c.url)))
      problems.push(`${where}: a YouTube clip that the search did not find (${c.url})`);
    if (NOT_IN_CREATE.includes(String(c.type))) problems.push(`${where}: ${c.type} is not used in Create`);
    if (c.image_url && !String(c.image_url).includes("/lesson-media/")) notes.push(`${where}: wrote an image address; it becomes a photo search`);
  }
  // A clip was found and checked for this topic: some step (or swap) should play it.
  if (allowed.size && !everyScreen.some(([, c, own]) => !own && c.type === "youtube"))
    problems.push("a clip was found for this topic but no step or swap plays it (use it where learners first meet the idea)");
  // Clark (8 Dec 2026): every quiz has at least 5 questions. Checked once per step and swap.
  const quizChecked = new Set<string>();
  for (const [where, c] of everyScreen) {
    const step = where.split(" ").slice(0, -1).join(" ");
    // The closing question (D3) is one question on purpose, not a quiz.
    if (quizChecked.has(step) || step.startsWith("D3")) continue;
    const qs =
      c.type === "question_round" || c.type === "questions_answers" || c.type === "quiz_buzzer"
        ? Array.isArray(c.questions)
          ? c.questions.length
          : 0
        : null;
    if (qs === null) continue;
    quizChecked.add(step);
    if (qs < MIN_QUIZ_QUESTIONS) problems.push(`${step}: a quiz needs at least ${MIN_QUIZ_QUESTIONS} questions (has ${qs})`);
  }

  // The solo thinking games: one definition on all three screens (the Host shows
  // progress and the answers), and each one sound enough to play.
  for (const [where, c, own] of everyScreen) {
    if (own || !isGame(String(c.type))) continue;
    let trouble: (string | null)[];
    try {
      trouble = [gameProblem(c as unknown as GameContent), ...gameShapeIssues(c)];
    } catch {
      trouble = ["its cards or questions are missing"];
    }
    trouble = trouble.filter(Boolean);
    if (trouble.length) problems.push(`${where}: ${String(c.type).replace(/_/g, " ")}: ${trouble.join("; ")}`);
    if (c.type === "closest_number" && typeof c.answer !== "number") problems.push(`${where}: closest number needs the right answer as a number`);
  }
  for (const s of slots) {
    for (const holder of [s, ...altsOf(s)]) {
      if (holder.own || !isGame(String(holder.screen1?.type))) continue;
      if (!same(holder.host, holder.screen1))
        problems.push(`${s.step}${holder === s ? "" : ` swap ${holder.activity ?? ""}`}: a ${String(holder.screen1?.type).replace(/_/g, " ")} is the same on the big screen and both learner screens`);
    }
  }

  // Ask, then reveal; a job on every learner screen.
  slots.forEach((s) => {
    if (s.screen1?.type === "waiting") problems.push(`${s.step}: the learner screen has nothing to do`);
    if (QUESTIONS.includes(String(s.screen1?.type)) && s.host?.type !== s.screen1?.type)
      problems.push(`${s.step}: learners answer a ${s.screen1?.type} but the big screen shows a ${s.host?.type}`);
  });

  // No app activity twice among the slots (the opening vote may come back at the end).
  const counts = new Map<string, string[]>();
  for (const s of slots) {
    const t = appType(s.screen1);
    if (s.step === "D3" && closingQuestion(s.screen1 ?? {})) continue;
    if (INTERACTIVE.includes(t)) counts.set(t, [...(counts.get(t) ?? []), String(s.step)]);
  }
  for (const [t, where] of counts) {
    const pairOk = t === "voting" && same(where, ["L3", "D3"]);
    if (where.length > 1 && !pairOk)
      problems.push(`${appName(t)} is used ${where.length} times (${where.join(", ")})`);
  }

  // Every swap step has two complete alternatives, different from the slot and each other.
  let swapsReady = 0;
  const swaps = plan.filter((p) => p.swap);
  for (const p of swaps) {
    const s = at(p.id);
    const alts = s ? altsOf(s) : [];
    const ready = alts.filter((a) => a.host && a.screen1);
    if (ready.length + (s ? offeredOf(s) : 0) < SWAPS_PER_STEP) {
      problems.push(`${p.id}: ${ready.length} of ${SWAPS_PER_STEP} swaps ready`);
    }
    const ids = [s?.activity, ...ready.map((a) => a.activity)];
    if (new Set(ids).size < ids.length) problems.push(`${p.id}: the swaps repeat an activity (${ids.join(", ")})`);
    ready.forEach((a, n) => {
      const where = `${p.id} swap${n + 1}`;
      doneAs(where, a, p);
      const bad = SCREENS.filter((k) => a[k] && !contentSchema.safeParse(a[k]).success);
      if (bad.length) problems.push(`${where}: its ${bad.join(" and ")} would not show`);
      if (!String(a.teacher_says ?? "").trim()) problems.push(`${where}: no tutor note`);
      const t = appType(a.screen1);
      const elsewhere = counts.get(t)?.filter((x) => x !== p.id) ?? [];
      if (INTERACTIVE.includes(t) && elsewhere.length)
        notes.push(`${where}: repeats the ${appName(t)} at ${elsewhere.join(", ")}`);
      if (!bad.length) swapsReady++;
    });
  }

  // Printed resources: listed for every printed activity used, none when nothing is printed.
  const printables = Array.isArray(d.printables) ? d.printables.filter((x) => x && typeof x === "object") : [];
  if (flags.printed === false && printables.length) problems.push(`nothing is printed, but ${printables.length} printed resources are listed`);
  // Printing is on, so something should be on paper: only when the menus offered a printed activity at all.
  if (flags.printed !== false && !printables.length && plan.some((p) => p.menu?.some((m) => m.printed)))
    problems.push("printing is on but nothing is printed: use at least one printed activity (something for learners to handle)");
  if (flags.printed !== false) {
    for (const s of slots) {
      const item = planOf(s.step)?.menu?.find((m) => m.id === s.activity);
      if (!item?.printed) continue;
      const listed = printables.find((x) => x.step === s.step || x.activity === s.activity);
      if (!listed) problems.push(`${s.step}: ${item.id} is printed but has no printed resource listed`);
      else if (!Array.isArray(listed.items) || listed.items.length < 2) notes.push(`${s.step}: the printed ${item.print} lists no card words`);
      else problems.push(...printableProblems(listed).map((x) => `${s.step}: ${x}`));
    }
  }

  // Reading load.
  if (flags.lowReading) {
    for (const [where, c] of everyScreen) {
      if (c.type === "designed_slide" && words(c.title) > 8)
        problems.push(`${where}: title of ${words(c.title)} words is too long for the level`);
      const options = [c, ...((c.questions as Screen[] | undefined) ?? [])]
        .map((q) => q.options)
        .filter(Array.isArray) as unknown[][];
      if (options.some((o) => o.length > 3)) problems.push(`${where}: more than three options for the level`);
    }
  }

  // ── The ten rules (sessionShapes.ts SESSION_RULES) ──
  // Rule 10: one solo game, when the menus offered one.
  const gameStep = plan.find((p) => p.game);
  if (gameStep && !slots.some((s) => isSoloGame(String(s.activity ?? ""))))
    problems.push(`no solo game in the session: make ${gameStep.id} ${activityById(gameStep.menu![0].id)?.name ?? gameStep.menu![0].id} or swap one in (rule 10)`);
  // Label the photo needs its numbered points on the photo.
  for (const s of slots) {
    const h = s.host as Record<string, unknown> | undefined;
    if (h?.type === "match_sort" && h.mode === "label" && h.image_url && !(Array.isArray(h.label_at) && h.label_at.length >= 3))
      problems.push(`${s.step}: the photo to label has no numbered points: try another photo (rule 7)`);
  }
  // A cover that has one of our illustrations because no photo passed (lib/pictureRule.ts).
  for (const s of slots) {
    const h = s.host as Record<string, unknown> | undefined;
    if (h?.layout === "cover" && isOurIllustration(h.image_url))
      problems.push(`${s.step}: the cover has an illustration because no photo passed: try another photo or use your own (rule 7)`);
  }
  // Rule 1 and 7: the aims slide carries the setting's photo.
  if (at("L2") && !hasPhoto(at("L2")?.host)) problems.push("L2: no photo of the real setting on the aims slide (rules 1 and 7)");
  // Rule 7: three to six photos on the big screen.
  // How many depends on the learners: Pre-Entry wants a photo on nearly every slide.
  const photos = new Set(slots.map((s) => s.host).filter(hasPhoto).map((h) => norm(h!.image_url ?? h!.image_search)));
  // Our illustrations count towards the fewest pictures, not the most: the
  // most is for photos, each one what its slide is about.
  const realPhotos = [...new Set(slots.map((s) => s.host).filter(hasPhoto).filter((h) => !isOurIllustration(h!.image_url)).map((h) => norm(h!.image_url ?? h!.image_search)))];
  const designed = slots.filter((s) => s.host?.type === "designed_slide" && s.step !== "BREAK").length;
  const range = photoRange(flags.level || flags.lowReading ? bandFor(flags) : "l1", designed);
  if (photos.size < range.min)
    problems.push(`only ${photos.size} photo${photos.size === 1 ? "" : "s"} on the big screen; for these learners, at least ${range.min} (rule 7)`);
  if (realPhotos.length > range.max) problems.push(`${realPhotos.length} photos; at most ${range.max}, each one what its slide is about (rule 7)`);
  // Rule 2: something real is shown before the key ideas are explained.
  const beforeWords = ["L1", "L3", "E1", "E2", "E3"];
  const shown = slots.some(
    (s) =>
      beforeWords.includes(String(s.step)) &&
      (hasPhoto(s.host) ||
        s.host?.type === "youtube" ||
        !!String(s.bring ?? "").trim() ||
        SHOWS_IT.includes(String(s.activity ?? "")) ||
        printables.some((x) => x.step === s.step)),
  );
  if (!shown)
    problems.push("nothing real is shown before E3: add a photo of the real thing, the clip, or something the tutor brings (rule 2)");
  // Rule 3: practice to fill the time, about one item a minute.
  for (const s of slots) {
    const p = planOf(s.step);
    if (p?.phase !== "Apply" || s.step === "BREAK") continue;
    const want = Math.min(p.mins, PRACTICE_CAP);
    const printed = printables.find((x) => x.step === s.step && (!x.activity || x.activity === s.activity));
    const c = s.screen1 ?? {};
    let have: number | null = null;
    if (printed && PRACTICE_PIECES.includes(String(printed.piece)))
      have = (printed.items ?? []).filter((x) => !/^\s*(example|text|case)\s*:|^\s*#/i.test(String(x))).length;
    else if (["question_round", "quiz_buzzer", "questions_answers"].includes(String(c.type)))
      have = Array.isArray(c.questions) ? c.questions.length : 0;
    if (have !== null && have < want)
      problems.push(`${s.step}: ${have} practice items for ${p.mins} minutes; about one a minute, so at least ${want} (rule 3)`);
  }
  // Rule 3, for written work: about a mark a minute (Clark, 9 Dec 2026: 20
  // marks of exam questions set for 7 minutes).
  for (const s of slots) {
    const mins = planOf(s.step)?.mins;
    // Every piece printed for the step counts (a step can have more than one).
    const printed = printables.filter((x) => x.step === s.step && (!x.activity || x.activity === s.activity));
    if (!mins || !printed.length) continue;
    const marks = printed.flatMap((x) => x.items ?? []).reduce((n, x) => n + Number(/\((\d+)\s*marks?\)/i.exec(String(x))?.[1] ?? 0), 0);
    if (marks > mins + 1)
      problems.push(`${s.step}: ${marks} marks for ${mins} minutes; about a mark a minute, so ${mins} at most (rule 3)`);
  }
  // Rule 7: an activity whose task is on the photo cannot run without it.
  for (const s of slots) {
    // Team whiteboard uses a photo only when it needs one to draw on.
    if (!LOOK_CLOSELY.includes(String(s.activity ?? "")) || s.activity === "team_whiteboard") continue;
    if (!hasPhoto(s.host) && !hasPhoto(s.screen1))
      problems.push(`${s.step}: ${activityById(String(s.activity))?.name ?? s.activity} needs its photo, and none was found: try another photo, or swap the activity (rule 7)`);
  }

  // Rule 6: the learner screens have a job. Repeating the big screen is only a
  // fault when the slide gives learners nothing to do (the aims copied across):
  // a slide that asks a question or tells them what to do is a job on any screen.
  const copies = (h?: Screen, l?: Screen) =>
    h?.type === "designed_slide" &&
    l?.type === "designed_slide" &&
    norm(h.title) === norm(l.title) &&
    norm(h.text) === norm(l.text) &&
    !hasJob(l);
  for (const s of slots) {
    if (s.step !== "BREAK" && copies(s.host, s.screen1))
      problems.push(`${s.step}: the learner screens only repeat the big screen, with nothing to do (rule 6)`);
    altsOf(s).forEach((a, n) => {
      if (copies(a.host, a.screen1)) notes.push(`${s.step} swap${n + 1}: the learner screens only repeat the big screen (rule 6)`);
    });
  }
  // Rule 8: what is said matches what is shown.
  for (const s of slots) {
    const h = s.host ?? {};
    const points = Array.isArray(h.points) ? h.points.length : 0;
    const out = /\bout of (\d+)\b/i.exec(`${h.title ?? ""} ${h.text ?? ""}`);
    if (out && points && points !== Number(out[1]))
      problems.push(`${s.step}: says "out of ${out[1]}" but lists ${points} (rule 8)`);
    const columns = (Array.isArray(h.columns) ? (h.columns as Screen[]) : []).flatMap((col) => [col?.heading, col?.text]);
    const said = [h.title, h.text, ...columns, s.screen1?.title, s.screen1?.text, s.teacher_says, s.watch_for].map((x) => String(x ?? "")).join(" ");
    const line = /\bline (\d+)\b/i.exec(said);
    if (line && points < Number(line[1]))
      problems.push(`${s.step}: refers to line ${line[1]} but the big screen does not show numbered lines (rule 8)`);
  }
  // Rule 8: the topic's own name is on the aims or the key ideas slide (a
  // Prevent session never said "Prevent", 9 Dec 2026).
  const topicText = String(opts.topic ?? "");
  const shownText = [at("L2")?.host, at("E3")?.host].flatMap(wordsIn).join(" ");
  const topicKeys = [...topicStems(topicText)];
  const acronyms = topicText.match(/\b[A-Z]{2,5}\b/g) ?? [];
  if (topicKeys.length || acronyms.length) {
    const shown = [...topicStems(shownText)];
    const named =
      topicKeys.some((t) => shown.some((w) => w.startsWith(t) || t.startsWith(w))) ||
      acronyms.some((a) => new RegExp(`\\b${a}\\b`).test(shownText));
    if (!named) problems.push(`the topic ("${topicText.trim()}") is not named on the aims slide or the key ideas slide (rule 8)`);
  }
  const timed: string[] = [];
  // Rule 8: nothing local invented, no times in the words, no labels or AI notes for learners.
  for (const s of slots) {
    if (s.own || s.step === "BREAK") continue;
    const screens = [s.host, s.screen1, s.screen2].flatMap(wordsIn);
    const tutor = [s.teacher_says, s.watch_for, s.bring].map((x) => String(x ?? ""));
    const printed = printables.filter((x) => x.step === s.step && (!x.activity || x.activity === s.activity));
    const printedWords = printed.flatMap((x) => [x.title, ...(x.items ?? [])].map((y) => String(y ?? "")));
    const place = [...screens, ...tutor, ...printedWords].map((x) => INVENTED_PLACE.exec(x)?.[0]).find(Boolean);
    if (place) problems.push(`${s.step}: "${place}" is a made-up local detail; say "your classroom" or "reception" (rule 8)`);
    // A time that is the step's own length goes stale when minutes move; a
    // shorter one inside it ("talk for one minute, then swap") is an instruction.
    const mins = planOf(s.step)?.mins;
    const time = [...screens, ...tutor]
      .map((x) => TIME_IN_WORDS.exec(x))
      .find((m) => m && (!mins || numberOf(m[2] ?? m[0]) >= mins - 1));
    if (time) timed.push(s.step === undefined ? "?" : String(s.step));
    const learnerWords = [s.screen1, s.screen2].flatMap(wordsIn).concat(printedWords);
    const label = learnerWords.find((x) => LABEL.test(x));
    if (label) problems.push(`${s.step}: "${label.slice(0, 40)}" starts with a label; learners' words start with who or what (rule 8)`);
    const note = [...screens, ...printedWords].find((x) => AI_NOTE.test(x));
    if (note) problems.push(`${s.step}: "${note.slice(0, 40)}" is a note or placeholder, not words for learners (rule 8)`);
  }
  // Rule 4: a wrong option is a mistake someone really makes, so it speaks in
  // the session's own words, or the outline's mistakes. One that is mostly
  // words the session never uses anywhere, and shares none with its question,
  // the right answer or those mistakes, is probably nonsense ("residents will refuse to drink their prescribed fluids" for a
  // walking frame). Word overlap alone flagged real mistakes ("a loose blanket
  // for warmth", "the first jab never works"), so it takes both.
  const everything = (skip: string) =>
    contentWords(
      [
        ...slots.flatMap((x) => [x.host, x.screen1, x.screen2, x.teacher_says, x.watch_for, x.bring]),
        ...printables.flatMap((x) => [x.title, ...(x.items ?? [])]),
        d.lesson,
      ]
        .flatMap(wordsIn)
        .filter((t) => t !== skip)
        .join(" "),
    );
  const mistakeWords = contentWords((opts.mistakes ?? []).join(" "));
  const flaggedOptions = new Set<string>();
  for (const s of slots) {
    if (s.own || s.step === "BREAK") continue;
    for (const c of [s.host, s.screen1, s.screen2]) {
      for (const q of questionsOf(c)) {
        if (q.correct === undefined) continue;
        const near = contentWords(`${q.text} ${q.options[q.correct] ?? ""}`);
        q.options.forEach((o, i) => {
          const own = [...contentWords(o)];
          if (i === q.correct || own.length < 3 || flaggedOptions.has(o) || own.some((w) => near.has(w) || mistakeWords.has(w))) return;
          const seen = everything(o);
          const unseen = own.filter((w) => !seen.has(w));
          if (unseen.length / own.length >= 0.6) {
            flaggedOptions.add(o);
            problems.push(`${s.step}: wrong option "${o.slice(0, 50)}" uses words the session never uses; check it is a mistake learners really make, not a nonsense option (rule 4)`);
          }
        });
      }
    }
  }
  if (timed.length)
    problems.push(`${timed.join(", ")}: the words say how long the step lasts ("you have 9 minutes"); the timer shows it, and tutors move minutes (rule 8)`);
  // Rule 9: E2 checks what E1 and E3 showed. Most of its questions share a
  // word of substance with them (a Prevent check asked about things never shown).
  const e2 = at("E2");
  if (e2 && !e2.own) {
    const taught = contentWords([at("E1"), at("E3")].flatMap((s) => (s ? [s.host, s.screen1, s.teacher_says] : [])).flatMap(wordsIn).join(" "));
    const qs = (Array.isArray(e2.screen1?.questions) ? (e2.screen1!.questions as Screen[]) : [e2.screen1 ?? {}])
      .map((q) => [q.question, q.title, q.text, q.statement].map((x) => String(x ?? "")).join(" "))
      .filter((q) => q.trim());
    const off = qs.filter((q) => ![...contentWords(q)].some((w) => taught.has(w)));
    if (qs.length && taught.size && off.length > qs.length / 2)
      problems.push(`E2: ${off.length} of ${qs.length} check questions ask about things E1 and E3 never showed (rule 9)`);
  }

  const made = at("D1")?.host?.points;
  const scored = at("D2");
  if (scored?.activity === "score_other_team" && Array.isArray(made) && Array.isArray(scored.host?.points) && made.length !== scored.host.points.length)
    problems.push(`D2 scores ${scored.host.points.length} things but D1 set ${made.length} criteria (rule 8)`);

  // Paper and talk steps carry a timer on the big screen.
  slots.forEach((s) => {
    if (
      (s.kind === "paper" || s.kind === "talk") &&
      s.host?.type === "designed_slide" &&
      !s.host.timer_secs &&
      !["L1", "L2", "D4", "BREAK"].includes(String(s.step))
    )
      notes.push(`${s.step}: ${s.kind} step with no timer on the big screen`);
  });

  // Time away from the screens.
  const minutes = plan.reduce((n, p) => n + p.mins, 0);
  const away = slots.reduce(
    (n, s) => n + (s.kind === "talk" || s.kind === "paper" ? (planOf(s.step)?.mins ?? 0) : 0),
    0,
  );
  const awayPct = minutes ? Math.round((away / minutes) * 100) : 0;
  if (awayPct < 30) problems.push(`only ${awayPct}% of the time is talk or paper (aim for about half)`);

  // The same repair and validation as every AI-written lesson.
  const { build, meta } = toBuild(raw, plan);
  const v = validateAgentBuild(build);
  let draft: AgentDraft | null = null;
  if (v.ok) {
    draft = v.draft;
    for (const w of v.draft.warnings)
      notes.push(`repaired: ${w.slotIndex === null ? "" : `step ${w.slotIndex + 1}, `}${w.message}`);
  } else {
    problems.push(...v.issues.map((x) => `validation: ${x}`));
  }

  const activities = new Set(meta.flatMap((m) => [m.activity, ...m.alts.map((a) => a.activity)]).filter(Boolean)).size;
  return {
    problems,
    notes,
    stats: { steps: slots.length, minutes, awayPct, swaps: swaps.length, swapsReady, activities, printables: printables.length },
    draft,
    meta,
  };
}

/** Which shapes suit this topic, from the outline (the page greys out "not recommended"). */
export function shapeAdvice(outline: SessionOutline): { id: ShapeId; name: string; line: string; fit: ShapeFit; why: string }[] {
  return (Object.keys(SHAPES) as ShapeId[]).map((id) => ({ id, name: SHAPES[id].name, ...outline.shapes[id] }));
}
