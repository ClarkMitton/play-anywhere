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
export function pickCovers(slots: CoverSlot[]): Record<string, ContentDef> {
  const sorted = [...slots].sort((a, b) => a.order_index - b.order_index);
  const out: Record<string, ContentDef> = {};
  for (const s of sorted) {
    const c = s.host_content;
    if (!c || !c.type || c.type === "waiting") continue;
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
