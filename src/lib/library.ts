// The session library (/staff): pure helpers for its filters, shelves, cover
// thumbnails and running order, kept here so they can be tested.

import type { ContentDef } from "@/types/slot";
import { LEAD_PHASES } from "@/lib/sessionSchema";

export type LibraryLesson = {
  id: string;
  title: string;
  description: string | null;
  estimated_duration_mins: number;
  category: string | null;
  level: string | null;
  featured: boolean;
  archived: boolean;
  /** False for a session a staff member made on Create that an admin has not published (16-create.sql). */
  published?: boolean | null;
  created_by?: string | null;
};

type FeatureClient = {
  from: (t: string) => {
    update: (p: Record<string, unknown>) => {
      eq: (c: string, v: string) => { select: (c: string) => PromiseLike<{ data: unknown[] | null; error: { message: string } | null }> };
    };
  };
};

/**
 * Features or unfeatures a session and says plainly if it did not happen
 * (null means it did). The database answers "no error" when row-level security
 * filters the row out of an UPDATE, so the changed row must come back.
 */
export async function saveFeatured(client: FeatureClient, id: string, featured: boolean): Promise<string | null> {
  const { data, error } = await client.from("lessons").update({ featured }).eq("id", id).select("id");
  if (error) return error.message;
  if (!data || data.length === 0) return "The database did not change it. Only admins can feature a session; check you are signed in as one.";
  return null;
}

/** Why a session cannot be featured, or null. Unpublished sessions are not for the front page. */
export function cannotFeature(l: { published?: boolean | null }): string | null {
  return l.published === false ? "Publish this session before featuring it: the front page shows featured sessions to everyone." : null;
}

export const ALL_SUBJECTS = "All subjects";

export const LENGTHS = ["Any length", "45 minutes or less", "About an hour", "Longer"] as const;
export type Length = (typeof LENGTHS)[number];

export function fitsLength(mins: number, length: string): boolean {
  if (length === "45 minutes or less") return mins <= 45;
  if (length === "About an hour") return mins > 45 && mins <= 75;
  if (length === "Longer") return mins > 75;
  return true;
}

/** Search words, subject and length together. Every word must appear somewhere. */
export function matchesFilters(l: LibraryLesson, q: string, subject: string, length: string): boolean {
  if (subject !== ALL_SUBJECTS && (l.category ?? "") !== subject) return false;
  if (!fitsLength(l.estimated_duration_mins, length)) return false;
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return true;
  const hay = [l.title, l.description, l.category, l.level].filter(Boolean).join(" ").toLowerCase();
  return words.every((w) => hay.includes(w));
}

export function isFiltering(q: string, subject: string, length: string): boolean {
  return q.trim() !== "" || subject !== ALL_SUBJECTS || length !== LENGTHS[0];
}

export const byTitle = <T extends { title: string }>(a: T, b: T) =>
  a.title.localeCompare(b.title, "en-GB", { sensitivity: "base", numeric: true });

/**
 * The start of this college term: 1 September, 1 January or 15 April
 * (after Easter, near enough), whichever came last.
 */
export function termStart(now = new Date()): Date {
  const y = now.getFullYear();
  const starts = [new Date(y - 1, 8, 1), new Date(y, 0, 1), new Date(y, 3, 15), new Date(y, 8, 1)];
  return starts.filter((d) => d <= now).pop()!;
}

/** The most run lessons, most first, leaving out any never run. */
export function mostRun<T extends { id: string; title: string }>(list: T[], runs: Record<string, number>, max = 10): T[] {
  return list
    .filter((l) => (runs[l.id] ?? 0) > 0)
    .sort((a, b) => (runs[b.id] ?? 0) - (runs[a.id] ?? 0) || byTitle(a, b))
    .slice(0, max);
}

/** "60 min · Entry 1 · ESOL", leaving out what is not set. */
export function quietLine(l: { estimated_duration_mins: number; level: string | null; category: string | null }): string {
  return [l.estimated_duration_mins ? `${l.estimated_duration_mins} min` : "", l.level ?? "", l.category ?? ""]
    .filter(Boolean)
    .join(" · ");
}

type CoverSlot = { lesson_id: string; order_index: number; host_content: ContentDef | null };

/**
 * Each lesson's cover: the big-screen content of its first slide, skipping a
 * Standing by screen when a later early slide has something to show.
 */
/** A slide with nothing to draw on a card: an empty text slide, a picture or video with no address. */
function blankCover(c: ContentDef): boolean {
  const has = (k: string) => typeof c[k] === "string" && (c[k] as string).trim() !== "";
  if (c.type === "text_slide") return !has("text") && !has("title") && !has("subtitle");
  if (c.type === "image" || c.type === "video") return !has("url");
  return false;
}

export function pickCovers(slots: CoverSlot[]): Record<string, ContentDef> {
  const sorted = [...slots].sort((a, b) => a.order_index - b.order_index);
  const out: Record<string, ContentDef> = {};
  for (const s of sorted) {
    const c = s.host_content;
    if (!c || !c.type || c.type === "waiting" || blankCover(c)) continue;
    if (!out[s.lesson_id]) out[s.lesson_id] = c;
  }
  return out;
}

export type Phase = (typeof LEAD_PHASES)[number];

/** Slots grouped under Launch, Establish, Apply, Demonstrate (and "Other" for any with no phase). */
export function groupByPhase<T extends { lead_phase: string | null }>(slots: T[]): { phase: string; slots: { slot: T; index: number }[] }[] {
  const names: string[] = [...LEAD_PHASES, "Other"];
  const groups = names.map((phase) => ({ phase, slots: [] as { slot: T; index: number }[] }));
  slots.forEach((slot, index) => {
    const i = names.indexOf(slot.lead_phase ?? "");
    groups[i === -1 ? names.length - 1 : i].slots.push({ slot, index });
  });
  return groups.filter((g) => g.slots.length > 0);
}

/** Minutes in each LEAD phase, in order. Slots with no phase are left out. */
export function phaseMinutes(slots: { lead_phase: string | null; duration_mins: number }[]): { phase: Phase; mins: number }[] {
  return LEAD_PHASES.map((phase) => ({
    phase,
    mins: slots.filter((s) => s.lead_phase === phase).reduce((n, s) => n + (Number(s.duration_mins) || 0), 0),
  }));
}

/** LEAD colours, from the brand kit. */
export const PHASE_TONES: Record<string, { bg: string; fg: string; letter: string }> = {
  Launch: { bg: "#ffd30c", fg: "#021841", letter: "L" },
  Establish: { bg: "#8fb2ff", fg: "#021841", letter: "E" },
  Apply: { bg: "#fd9404", fg: "#021841", letter: "A" },
  Demonstrate: { bg: "#f07ab6", fg: "#021841", letter: "D" },
  Other: { bg: "#27407c", fg: "#f4f1ff", letter: "·" },
};

// ── The session clock (mirrors the Create page) ────────────────────────────

/** A step's kind, as the Create page colours it: slide, talk, paper, video, on screens, check. */
export type ClockKind = "slide" | "talk" | "paper" | "video" | "activity" | "check";

const CHECKS = new Set(["multiple_choice", "true_or_false", "question_round", "confidence_checker"]);
const ON_SCREENS = new Set([
  "quiz", "quiz_buzzer", "voting", "word_cloud", "padlet", "whiteboard", "wheel_spinner", "hazard_hotspots",
  "spot_difference", "questions_answers", "embed", "rotation_timer",
  "match_sort", "rank_order", "closest_number", "pairs_game", "anagram",
]);
const KINDS: ClockKind[] = ["slide", "talk", "paper", "video", "activity", "check"];

/**
 * The kind of a saved step. A session made on Create stored it
 * (ai_notes.create.steps); any other is worked out from what the screens show.
 */
export function stepKind(
  host: { type?: string } | null | undefined,
  learner: { type?: string } | null | undefined,
  stored?: string | null,
): ClockKind {
  if (stored && (KINDS as string[]).includes(stored)) return stored as ClockKind;
  const h = host?.type ?? "";
  const l = learner?.type ?? "";
  if (h === "youtube" || h === "video") return "video";
  if (CHECKS.has(h) || CHECKS.has(l)) return "check";
  if (ON_SCREENS.has(h) || ON_SCREENS.has(l)) return "activity";
  if (h === "host_timer" || h === "countdown_timer") return "talk";
  return "slide";
}

const LEARNER_DOES: Record<string, string> = {
  voting: "Vote",
  word_cloud: "Send a word",
  padlet: "Post on the message wall",
  whiteboard: "Draw and send",
  wheel_spinner: "The wheel",
  quiz_buzzer: "Buzzer",
  question_round: "Answer the questions",
  multiple_choice: "Answer",
  true_or_false: "True or false",
  confidence_checker: "Say how confident they are",
  designed_slide: "Read and talk",
  match_sort: "Drag and drop",
  rank_order: "Put things in order",
  closest_number: "Guess the closest number",
  pairs_game: "Find the pairs",
  anagram: "Solve the anagrams",
  waiting: "Look up at the big screen",
};

/** What a learner screen asks them to do, in a line (as on the Create page). */
export function learnersDo(c: unknown): string {
  const s = (c ?? {}) as Record<string, unknown>;
  const what = String(s.question ?? s.prompt ?? s.title ?? s.text ?? "").trim();
  const qs = Array.isArray(s.questions) ? ` (${s.questions.length} questions)` : "";
  return `${LEARNER_DOES[String(s.type)] ?? "On screen"}${qs}${what ? `: ${what}` : ""}`;
}
