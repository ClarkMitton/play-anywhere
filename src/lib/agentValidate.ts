// Repair and validation for lessons the AI writes (the lesson agent and
// Create). Moved out of lessonAgent.ts so it has no database import: the Create
// page, the agent page and scripts/shapes-test.ts all use exactly these checks.

import { repairAndValidate, type RepairWarning } from "./sessionRepair";
import { LEVELS, type Brief, type GeneratedSession } from "./sessionSchema";

export type AgentDraft = {
  session: GeneratedSession;
  ambientUrl: string | null;
  level: string;
  warnings: RepairWarning[];
};

const PHASES = ["Launch", "Establish", "Apply", "Demonstrate"];
const SINGLE_QUESTION = ["multiple_choice", "true_or_false"];

/**
 * Put right the rule breaks that have one obvious fix, so a good lesson is
 * not thrown away (and a minute of building repeated) over a detail. Each
 * fix is reported, so the teacher sees what changed.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function fixRoomRules(d: any): RepairWarning[] {
  const warnings: RepairWarning[] = [];
  const slots: Record<string, unknown>[] = d.slots.filter((s: unknown) => s && typeof s === "object");
  const contents = (s: Record<string, unknown>) =>
    (["host", "screen1", "screen2"] as const).map((k) => s[k]).filter((c): c is Record<string, unknown> => !!c && typeof c === "object");

  // A "final" confidence check needs an earlier "start" one to compare with.
  let sawStart = false;
  slots.forEach((s, i) => {
    let changed = false;
    for (const c of contents(s)) {
      if (c.type !== "confidence_checker") continue;
      if (c.checkpoint === "start") sawStart = true;
      else if (c.checkpoint === "final" && !sawStart) {
        delete c.checkpoint;
        changed = true;
      }
    }
    if (changed) warnings.push({ slotIndex: i, message: "the closing confidence check has no opening one to compare with, so it asks on its own" });
  });

  // LEAD phases only move forward.
  let highest = 0;
  slots.forEach((s, i) => {
    const rank = PHASES.indexOf(String(s.lead_phase));
    if (rank < 0) {
      s.lead_phase = PHASES[highest];
    } else if (rank < highest) {
      warnings.push({ slotIndex: i, message: `moved from ${s.lead_phase} to ${PHASES[highest]} so the phases run in order` });
      s.lead_phase = PHASES[highest];
    } else {
      highest = rank;
    }
  });

  // Tools whose results show on the big screen must be on the big screen too.
  // A quiz beside a teaching slide shows the answers while learners choose; a
  // whiteboard on the touch screens alone has nowhere to send drawings.
  const MIRROR = ["question_round", "word_cloud", "voting", "padlet", "quiz_buzzer", "confidence_checker", "whiteboard", "match_sort", "rank_order", "closest_number", "pairs_game", "anagram"];
  slots.forEach((s, i) => {
    const touch = s.screen1 as Record<string, unknown> | undefined;
    const host = s.host as Record<string, unknown> | undefined;
    if (!touch || !MIRROR.includes(String(touch.type)) || host?.type === touch.type) return;
    s.host = { ...touch };
    if (s.screen2 && (s.screen2 as Record<string, unknown>).type !== touch.type) s.screen2 = { ...touch };
    warnings.push({ slotIndex: i, message: `put the ${String(touch.type).replace(/_/g, " ")} on the big screen too, so its results show there` });
  });

  slots.forEach((s, i) => {
    // A designed slide's picture must be one of ours; anything else becomes a
    // stock photo search on the slide's title instead of a broken picture.
    for (const c of contents(s)) {
      if ((c.type !== "designed_slide" && c.type !== "whiteboard") || !c.image_url) continue;
      if (typeof c.image_url !== "string" || !c.image_url.includes("/storage/v1/object/public/lesson-media/")) {
        c.image_search = typeof c.image_search === "string" && c.image_search ? c.image_search : String(c.title ?? "");
        delete c.image_url;
        delete c.image_credit;
        warnings.push({ slotIndex: i, message: "replaced a picture address the agent made up with a stock photo search" });
      }
    }
    // The big-screen-only timer shows nothing on a touch screen.
    for (const k of ["screen1", "screen2"]) {
      const c = s[k] as Record<string, unknown> | undefined;
      if (c?.type === "host_timer") s[k] = { ...c, type: "countdown_timer" };
    }
    // A single question belongs on the right-hand screen only; when the
    // left-hand one has it too, make it a round everyone answers.
    const left = s.screen1 as Record<string, unknown> | undefined;
    if (left && SINGLE_QUESTION.includes(String(left.type))) {
      const { type, text, options, correct, correct_tf } = left;
      const round = { type: "question_round", questions: [{ type, text, options, correct, correct_tf }] };
      s.host = round;
      s.screen1 = round;
      s.screen2 = round;
      warnings.push({ slotIndex: i, message: "made the single question a round both touch screens answer" });
    }
  });
  return warnings;
}

/**
 * The fast model adds confidence checks whether or not anyone asked (the
 * shared LEAD notes suggest them). Unless the teacher asked, take those steps
 * out and give their minutes to the longest remaining step, so the lesson
 * keeps its length.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function dropConfidenceChecks(d: any): RepairWarning[] {
  const isCheck = (s: Record<string, unknown>) =>
    ["host", "screen1", "screen2"].some((k) => (s?.[k] as { type?: string } | undefined)?.type === "confidence_checker");
  const removed = d.slots.filter((s: Record<string, unknown>) => s && isCheck(s));
  if (!removed.length || removed.length === d.slots.length) return [];
  // Old step number to new, so each tutor note stays on its own step.
  const newIndex = new Map<number, number>();
  d.slots.forEach((s: Record<string, unknown>, i: number) => {
    if (!(s && isCheck(s))) newIndex.set(i, newIndex.size);
  });
  d.slots = d.slots.filter((s: Record<string, unknown>) => !(s && isCheck(s)));
  const notes = d.teaching_notes;
  if (notes && Array.isArray(notes.run_sheet)) {
    notes.run_sheet = notes.run_sheet
      .filter((r: { slot_index?: number }) => newIndex.has(Number(r?.slot_index)))
      .map((r: { slot_index: number }) => ({ ...r, slot_index: newIndex.get(Number(r.slot_index)) }));
  }
  const freed = removed.reduce((n: number, s: { duration_mins?: number }) => n + (Number(s.duration_mins) || 0), 0);
  const longest = d.slots.reduce((a: { duration_mins?: number }, b: { duration_mins?: number }) =>
    (Number(b?.duration_mins) || 0) > (Number(a?.duration_mins) || 0) ? b : a, d.slots[0]);
  if (longest && freed) longest.duration_mins = (Number(longest.duration_mins) || 0) + freed;
  return [{ slotIndex: null, message: `took out ${removed.length} confidence check${removed.length === 1 ? "" : "s"} nobody asked for` }];
}

/** Repair and validate the agent's JSON with the same rules the generator uses. */
export function validateAgentBuild(
  raw: unknown,
  opts: { allowConfidence?: boolean } = {},
): { ok: true; draft: AgentDraft } | { ok: false; issues: string[] } {
  // Untrusted model output, so loose types on purpose.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const d = raw as any;
  if (!d || typeof d !== "object" || !Array.isArray(d.slots)) {
    return { ok: false, issues: ["the build had no steps"] };
  }
  const roomFixes = opts.allowConfidence ? [] : dropConfidenceChecks(d);
  roomFixes.push(...fixRoomRules(d));
  for (const s of d.slots) {
    if (s && typeof s === "object") {
      if (typeof s.recipe !== "string" || !s.recipe) s.recipe = "AGENT";
      if (!Array.isArray(s.alternatives)) s.alternatives = [];
      s.duration_mins = Math.min(60, Math.max(1, Math.round(Number(s.duration_mins) || 2)));
    }
  }
  const level = (LEVELS as readonly string[]).includes(d?.lesson?.level) ? d.lesson.level : "Other";
  const total = d.slots.reduce((n: number, s: { duration_mins?: number }) => n + (s?.duration_mins ?? 0), 0);
  d.lesson = { ...d.lesson, estimated_duration_mins: Math.max(1, total) };
  const brief = {
    topic: String(d?.lesson?.title ?? "Lesson"),
    level,
    department: "Adult Skills",
    vocationalContext: "",
    durationMins: Math.max(1, total),
    groupSize: 16,
    threeScreens: true,
    shape: "balanced",
    imageSource: "none",
    includeConfidenceArc: false,
    objectives: [],
    notes: "",
    msFormUrl: "",
    documents: [],
  } as Brief;
  // The agent works from the teacher's own links, so their embeds are kept.
  const result = repairAndValidate(d, brief, { keepEmbeds: true });
  if (!result.ok) return { ok: false, issues: result.issues };
  const ambient = typeof d.ambient_url === "string" && d.ambient_url.includes("/lesson-media/") ? d.ambient_url : null;
  return { ok: true, draft: { session: result.session, ambientUrl: ambient, level, warnings: [...roomFixes, ...result.warnings] } };
}

