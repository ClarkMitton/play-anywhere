// Create (docs/create-handover.md): turning what the "create" call returns
// into a lesson, and checking it against the shape it was asked for.
//
// No database import, so scripts/shapes-test.ts runs exactly these checks.
// The shapes themselves are in supabase/functions/_shared/sessionShapes.ts.

import { validateAgentBuild, type AgentDraft } from "./agentValidate";
import { contentSchema } from "./sessionSchema";
import {
  planSession,
  SHAPES,
  STEP_KINDS,
  type PlannedStep,
  type SessionLength,
  type ShapeId,
  type StepKind,
  type TopicFlags,
} from "../../supabase/functions/_shared/sessionShapes";

/** Clark (8 Dec 2026): a quiz (question round, Questions & Answers, quiz buzzer) has at least this many questions. */
export const MIN_QUIZ_QUESTIONS = 5;

export {
  planSession,
  SHAPES,
  STEP_KINDS,
  type PlannedStep,
  type SessionLength,
  type ShapeId,
  type StepKind,
  type TopicFlags,
};

export type ShapeFit = "good" | "ok" | "not_recommended";

/** Call 1's answer. */
export type SessionOutline = {
  title: string;
  aims: string[];
  video_search: string;
  flags: {
    sensitive: boolean;
    safety_critical: boolean;
    opinion: boolean;
    nothing_to_argue: boolean;
  };
  shapes: Record<ShapeId, { line: string; fit: ShapeFit; why: string }>;
};

/** What the page sends for call 2. */
export type CreateRequest = {
  input: { topic: string; level: string; length: SessionLength; printed: boolean; notes?: string };
  shape: ShapeId;
  aims: string[];
  flags: SessionOutline["flags"];
  video_search: string;
  /** False switches the clip search off (the shapes test uses it). */
  videos?: boolean;
};

/** Call 2's answer, as the function returns it. */
export type CreateReply = {
  data: unknown;
  plan: PlannedStep[];
  flags: TopicFlags;
  videos: { url: string; title: string; channel: string; seconds: number }[];
};

type Screen = Record<string, unknown> & { type?: string };
type RawStep = {
  step?: string;
  name?: string;
  lead_phase?: string;
  kind?: string;
  host?: Screen;
  screen1?: Screen;
  screen2?: Screen;
  teacher_says?: string;
  watch_for?: string;
  alternative?: {
    name?: string;
    kind?: string;
    host?: Screen;
    screen1?: Screen;
    screen2?: Screen;
    teacher_says?: string;
    watch_for?: string;
  };
};
type Raw = {
  lesson?: { title?: string; description?: string; level?: string };
  aims?: unknown[];
  teaching_notes?: Record<string, unknown>;
  printables?: { title?: string; what?: string }[];
  slots?: RawStep[];
};

/** Per step, what the Clock view and Swap need beside the lesson itself. */
export type StepMeta = {
  step: string;
  kind: StepKind;
  optional: boolean;
  alt: null | {
    name: string;
    kind: StepKind;
    host: Screen;
    screen1: Screen;
    screen2: Screen;
    teacher_says: string;
    watch_for: string;
  };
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
];
const QUESTIONS = ["voting", "multiple_choice", "true_or_false", "question_round", "quiz_buzzer"];
const NOT_IN_CREATE = [
  "rotation_timer",
  "hazard_hotspots",
  "embed",
  "image",
  "video",
  "audio",
  "text_slide",
];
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
const youTubeId = (url: unknown) =>
  /(?:youtube\.com\/(?:watch\?(?:[^#\s]*&)?v=|shorts\/|embed\/)|youtu\.be\/)([\w-]{11})/.exec(
    String(url ?? ""),
  )?.[1] ?? null;

/**
 * Small slips the model makes now and then, put right before anything is
 * checked (from the shapes test, 8 Dec 2026): a question written under
 * "question" instead of "text", and a learner screen 2 that differs from
 * screen 1. Returns a tidied copy and a note for each fix.
 */
export function tidyCreated(raw: unknown): { data: Raw; fixes: string[] } {
  const data = JSON.parse(JSON.stringify(raw ?? {})) as Raw;
  const fixes: string[] = [];
  const fixQuestion = (q: Screen | undefined, where: string) => {
    if (!q || (q.type !== "multiple_choice" && q.type !== "true_or_false")) return;
    if (!q.text && typeof q.question === "string") {
      q.text = q.question;
      delete q.question;
      fixes.push(`${where}: question written as "question", moved to "text"`);
    }
  };
  for (const s of Array.isArray(data.slots) ? data.slots : []) {
    for (const holder of [s, s.alternative]) {
      if (!holder) continue;
      for (const k of SCREENS) {
        const c = holder[k];
        fixQuestion(c, `${s.step} ${k}`);
        for (const q of Array.isArray(c?.questions) ? (c!.questions as Screen[]) : []) fixQuestion(q, `${s.step} ${k}`);
      }
      if (holder.screen1 && !same(holder.screen1, holder.screen2)) {
        holder.screen2 = JSON.parse(JSON.stringify(holder.screen1));
        fixes.push(`${s.step}${holder === s ? "" : " swap"}: screen2 made the same as screen1`);
      }
    }
  }
  return { data, fixes };
}

/** The closing question: one multiple choice with its answer, on its own or as a one-question round. */
function closingQuestion(c: Screen): Screen | null {
  if (c.type === "multiple_choice") return c;
  const qs = Array.isArray(c.questions) ? (c.questions as Screen[]) : [];
  return c.type === "question_round" && qs.length === 1 && qs[0]?.type === "multiple_choice" ? qs[0] : null;
}

/**
 * The create reply in the lesson agent's build shape, so it goes through the
 * same repair and checks as every other AI-written lesson. Minutes come from
 * the plan, never the model, so the session always adds up.
 */
export function toBuild(
  raw: unknown,
  plan: PlannedStep[],
): { build: Record<string, unknown>; meta: StepMeta[] } {
  const d = tidyCreated(raw).data;
  const slots = Array.isArray(d.slots) ? d.slots : [];
  const byStep = new Map(plan.map((p) => [p.id, p]));
  const meta: StepMeta[] = [];
  const built = slots.map((s, i) => {
    const p = (s.step && byStep.get(s.step)) || plan[i];
    const a = s.alternative;
    meta.push({
      step: s.step ?? p?.id ?? `?${i}`,
      kind: asKind(s.kind, p?.default.kind ?? "slide"),
      optional: !!p?.optional,
      alt:
        a && a.host && a.screen1
          ? {
              name: String(a.name ?? p?.label ?? "Swap"),
              kind: asKind(a.kind, p?.alt?.kind ?? "activity"),
              host: a.host,
              screen1: a.screen1,
              screen2: a.screen2 ?? a.screen1,
              teacher_says: String(a.teacher_says ?? ""),
              watch_for: String(a.watch_for ?? ""),
            }
          : null,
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
      })),
    },
    slots: built,
  };
  return { build, meta };
}

export type ShapeCheck = {
  /** Rule breaks: each one means the session is not as the shape asked. */
  problems: string[];
  /** Worth knowing, not a failure (repairs made, small gaps). */
  notes: string[];
  stats: { steps: number; minutes: number; awayPct: number; swaps: number; swapsReady: number };
  /** The repaired lesson, when it passed validation. */
  draft: AgentDraft | null;
  meta: StepMeta[];
};

/**
 * Check a created session against its plan: the shape's order and phases,
 * aims, no activity twice, ask then reveal, time away from screens, every swap
 * ready, clips only from the search, reading load. Then the same repair and
 * validation as every other AI-written lesson.
 */
export function checkShapedSession(
  raw: unknown,
  plan: PlannedStep[],
  opts: { videos?: string[]; flags?: TopicFlags } = {},
): ShapeCheck {
  const problems: string[] = [];
  const tidied = tidyCreated(raw);
  const notes: string[] = tidied.fixes.map((f) => `tidied: ${f}`);
  const d = tidied.data;
  const slots: RawStep[] = Array.isArray(d.slots) ? d.slots : [];
  const flags = opts.flags ?? {};
  const allowed = new Set((opts.videos ?? []).map(youTubeId).filter(Boolean));

  // Order and phases.
  const got = slots.map((s) => String(s.step ?? "?"));
  const want = plan.map((p) => p.id);
  if (!same(got, want))
    problems.push(`steps are ${got.join(" ")} but the shape asks for ${want.join(" ")}`);
  slots.forEach((s, i) => {
    const p = plan.find((x) => x.id === s.step);
    const label = s.step ?? `slot ${i + 1}`;
    if (p && s.lead_phase !== p.phase)
      problems.push(`${label}: phase is ${s.lead_phase} but should be ${p.phase}`);
    if (!STEP_KINDS.includes(s.kind as StepKind))
      problems.push(`${label}: kind "${s.kind}" is not one of ${STEP_KINDS.join(", ")}`);
    else if (p && s.kind !== p.default.kind)
      notes.push(`${label}: kind is ${s.kind}, the shape expected ${p.default.kind}`);
    if (!String(s.teacher_says ?? "").trim() || !String(s.watch_for ?? "").trim())
      problems.push(`${label}: tutor note missing`);
  });

  const at = (id: string) => slots.find((s) => s.step === id);
  const learner = (s?: RawStep) => s?.screen1 ?? {};

  // Aims.
  const aims = Array.isArray(d.aims) ? d.aims.map(String).filter(Boolean) : [];
  if (aims.length !== 3) problems.push(`there should be 3 learning aims, not ${aims.length}`);
  const aimsSlide = at("L2")?.host;
  if (
    aimsSlide?.type !== "designed_slide" ||
    !Array.isArray(aimsSlide.points) ||
    aimsSlide.points.length !== 3
  )
    problems.push("L2 should be a designed slide listing the three aims");

  // The opening question, asked again at the end.
  const open = learner(at("L3"));
  const close = learner(at("D3"));
  if (open.type !== "voting") problems.push(`L3 should be a vote, not ${open.type}`);
  if (flags.opinion) {
    if (close.type !== "voting")
      problems.push(`D3 should repeat the opening vote (opinion topic), not ${close.type}`);
  } else if (typeof closingQuestion(close)?.correct !== "number") {
    problems.push("D3 should be one multiple choice question with its answer set");
  }
  if (
    open.type &&
    close.type &&
    norm(open.question) !== norm(close.type === "voting" ? close.question : closingQuestion(close)?.text)
  )
    notes.push("D3 does not use exactly the same words as L3");

  // The quick check has every answer set.
  const check = learner(at("E4"));
  if (at("E4")) {
    const qs = Array.isArray(check.questions) ? (check.questions as Screen[]) : [];
    if (check.type !== "question_round")
      problems.push(`E4 should be a question round, not ${check.type}`);
    else if (
      qs.some((q) =>
        q.type === "multiple_choice"
          ? typeof q.correct !== "number"
          : typeof q.correct_tf !== "boolean",
      )
    )
      problems.push("E4 has a question with no answer set");
  }

  // Clips only from the search, and none at all when there were none.
  const everyScreen: [string, Screen][] = [];
  slots.forEach((s) => {
    for (const k of SCREENS) if (s[k]) everyScreen.push([`${s.step} ${k}`, s[k]!]);
    for (const k of SCREENS)
      if (s.alternative?.[k]) everyScreen.push([`${s.step} swap ${k}`, s.alternative[k]!]);
  });
  for (const [where, c] of everyScreen) {
    if (c.type === "youtube" && !allowed.has(youTubeId(c.url)))
      problems.push(`${where}: a YouTube clip that the search did not find (${c.url})`);
    if (NOT_IN_CREATE.includes(String(c.type)))
      problems.push(`${where}: ${c.type} is not used in Create`);
    if (c.image_url) notes.push(`${where}: wrote an image address; it becomes a photo search`);
  }
  // Clark (8 Dec 2026): every quiz has at least 5 questions. Checked once per step.
  const quizChecked = new Set<string>();
  for (const [where, c] of everyScreen) {
    const step = where.split(" ").slice(0, -1).join(" ");
    // The closing question (D3) is one question on purpose, not a quiz.
    if (quizChecked.has(step) || step.startsWith("D3")) continue;
    const qs = c.type === "question_round" || c.type === "questions_answers" || c.type === "quiz_buzzer"
      ? (Array.isArray(c.questions) ? c.questions.length : 0) : null;
    if (qs === null) continue;
    quizChecked.add(step);
    if (qs < MIN_QUIZ_QUESTIONS) problems.push(`${step}: a quiz needs at least ${MIN_QUIZ_QUESTIONS} questions (has ${qs})`);
  }
  if (!flags.noVideo && host(at("E1")).type !== "youtube")
    problems.push("E1 should play one of the clips found");

  // Same on both learner screens (tablets show screen1; the room shows both).
  slots.forEach((s) => {
    if (s.screen1?.type === "waiting")
      problems.push(`${s.step}: the learner screen has nothing to do`);
    // Ask, then reveal: a question on the learner screens is the same question on the big screen.
    if (QUESTIONS.includes(String(s.screen1?.type)) && s.host?.type !== s.screen1?.type)
      problems.push(
        `${s.step}: learners answer a ${s.screen1?.type} but the big screen shows a ${s.host?.type}`,
      );
  });

  // No app activity twice among what is made (the opening vote may come back at the end).
  const counts = new Map<string, string[]>();
  for (const s of slots) {
    const t = String(s.screen1?.type);
    if (s.step === "D3" && closingQuestion(s.screen1 ?? {})) continue;
    if (INTERACTIVE.includes(t)) counts.set(t, [...(counts.get(t) ?? []), String(s.step)]);
  }
  for (const [t, where] of counts) {
    const pairOk = t === "voting" && same(where, ["L3", "D3"]);
    if (where.length > 1 && !pairOk)
      problems.push(`${t.replace(/_/g, " ")} is used ${where.length} times (${where.join(", ")})`);
  }

  // Every swap is ready, complete and different.
  let swapsReady = 0;
  const swaps = plan.filter((p) => p.swap);
  for (const p of swaps) {
    const s = at(p.id);
    const a = s?.alternative;
    if (!a?.host || !a.screen1) {
      problems.push(`${p.id}: the swap is missing`);
      continue;
    }
    const bad = SCREENS.filter((k) => a[k] && !contentSchema.safeParse(a[k]).success);
    if (bad.length) problems.push(`${p.id}: the swap's ${bad.join(" and ")} would not show`);
    // Two talk tasks may both be slides (take a side, role play); they must still differ.
    if (
      same(a.screen1, s?.screen1) ||
      (a.screen1.type === s?.screen1?.type &&
        norm(a.screen1.title ?? a.screen1.prompt ?? a.screen1.question) ===
          norm(s?.screen1?.title ?? s?.screen1?.prompt ?? s?.screen1?.question))
    )
      problems.push(`${p.id}: the swap is the same as the default`);
    if (!String(a.teacher_says ?? "").trim()) problems.push(`${p.id}: the swap has no tutor note`);
    const t = String(a.screen1.type);
    const elsewhere = counts.get(t)?.filter((x) => x !== p.id) ?? [];
    if (INTERACTIVE.includes(t) && elsewhere.length)
      notes.push(
        `${p.id}: the swap repeats the ${t.replace(/_/g, " ")} at ${elsewhere.join(", ")}`,
      );
    if (!bad.length) swapsReady++;
  }

  // Reading load.
  if (flags.lowReading) {
    for (const [where, c] of everyScreen) {
      if (c.type === "designed_slide" && words(c.title) > 8)
        problems.push(`${where}: title of ${words(c.title)} words is too long for the level`);
      const options = [c, ...((c.questions as Screen[] | undefined) ?? [])]
        .map((q) => q.options)
        .filter(Array.isArray) as unknown[][];
      if (options.some((o) => o.length > 3))
        problems.push(`${where}: more than three options for the level`);
    }
  }

  // Paper and talk steps carry a timer on the big screen.
  slots.forEach((s) => {
    if (
      (s.kind === "paper" || s.kind === "talk") &&
      s.host?.type === "designed_slide" &&
      !s.host.timer_secs &&
      !["L2", "D4", "BREAK"].includes(String(s.step))
    )
      notes.push(`${s.step}: ${s.kind} step with no timer on the big screen`);
  });

  // Time away from the screens.
  const minutes = plan.reduce((n, p) => n + p.mins, 0);
  const away = slots.reduce(
    (n, s) =>
      n +
      (s.kind === "talk" || s.kind === "paper"
        ? (plan.find((p) => p.id === s.step)?.mins ?? 0)
        : 0),
    0,
  );
  const awayPct = minutes ? Math.round((away / minutes) * 100) : 0;
  if (awayPct < 30)
    problems.push(`only ${awayPct}% of the time is talk or paper (aim for about half)`);

  // The same repair and validation as every AI-written lesson.
  const { build, meta } = toBuild(raw, plan);
  const v = validateAgentBuild(build);
  let draft: AgentDraft | null = null;
  if (v.ok) {
    draft = v.draft;
    for (const w of v.draft.warnings)
      notes.push(
        `repaired: ${w.slotIndex === null ? "" : `step ${w.slotIndex + 1}, `}${w.message}`,
      );
  } else {
    problems.push(...v.issues.map((x) => `validation: ${x}`));
  }

  return {
    problems,
    notes,
    stats: { steps: slots.length, minutes, awayPct, swaps: swaps.length, swapsReady },
    draft,
    meta,
  };
}

function host(s?: RawStep): Screen {
  return s?.host ?? {};
}

/** Which shapes suit this topic, from the outline (the page greys out "not recommended"). */
export function shapeAdvice(
  outline: SessionOutline,
): { id: ShapeId; name: string; line: string; fit: ShapeFit; why: string }[] {
  return (Object.keys(SHAPES) as ShapeId[]).map((id) => ({
    id,
    name: SHAPES[id].name,
    ...outline.shapes[id],
  }));
}
