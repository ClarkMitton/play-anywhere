// The Create page's own logic, with no database import (tested in
// createSession.test.ts): which of the three activities each step uses, the
// session with those choices in place, and what to print for them.

import type { PlanStep, SessionPlan } from "../../supabase/functions/_shared/sessionPlan";
import {
  kindOf,
  planSession,
  type PlannedStep,
  type SessionLength,
  type TopicFlags,
} from "../../supabase/functions/_shared/sessionShapes";
import {
  checkShapedSession,
  slideIssues,
  tidyCreated,
  type CreateReply,
  type CreateRequest,
  type Printable,
  type ShapeCheck,
} from "./shapedSession";

/** Per step id, which of its choices is in the session: 0 the one the AI put there, 1 and 2 the swaps. */
export type Picks = Record<string, number>;

type Raw = { slots?: Record<string, unknown>[]; printables?: Printable[] } & Record<
  string,
  unknown
>;
type Choice = Record<string, unknown> & { activity?: string };

const SWAPPED = [
  "activity",
  "name",
  "kind",
  "host",
  "screen1",
  "screen2",
  "teacher_says",
  "watch_for",
  "bring",
  "own",
] as const;

/** A step's choices in order: what is in the slot, then its alternatives. */
export function choicesOf(slot: Record<string, unknown>): Choice[] {
  const alts = Array.isArray(slot.alternatives) ? (slot.alternatives as Choice[]) : [];
  const own: Record<string, unknown> = {};
  for (const k of SWAPPED) if (slot[k] !== undefined) own[k] = slot[k];
  return [own as Choice, ...alts.filter((a) => a && typeof a === "object" && a.host && a.screen1)];
}

/**
 * The session as the tutor has it: each step's chosen activity in the slot,
 * and the other two kept as its alternatives (so a later swap still works).
 */
export function withPicks(raw: unknown, picks: Picks): Raw {
  const d = JSON.parse(JSON.stringify(raw ?? {})) as Raw;
  d.slots = (d.slots ?? []).map((slot) => {
    const n = picks[String(slot.step)] ?? 0;
    const list = choicesOf(slot);
    if (!n || !list[n]) return slot;
    const chosen = list[n];
    const next: Record<string, unknown> = { ...slot };
    for (const k of SWAPPED) delete next[k];
    for (const k of SWAPPED) if (chosen[k] !== undefined) next[k] = chosen[k];
    next.alternatives = list.filter((_, i) => i !== n);
    return next;
  });
  return d;
}

/**
 * The screens of the activities in the session now (not the swaps), as the
 * very objects inside `data`, so finding their photos fills them in place.
 */
export function chosenScreens(data: unknown, picks: Picks): Record<string, unknown>[] {
  const d = (data ?? {}) as Raw;
  return (d.slots ?? []).flatMap((slot) => {
    const choice = choicesOf(slot)[picks[String(slot.step)] ?? 0] ?? choicesOf(slot)[0];
    return (["host", "screen1", "screen2"] as const)
      .map((k) => choice?.[k])
      .filter((c): c is Record<string, unknown> => !!c && typeof c === "object");
  });
}

/**
 * The session with the swaps written after it (lesson-agent "swaps") put in:
 * each step's alternatives, and the printed pieces for printed swaps that are
 * not listed yet. Photos already found on the session stay as they are.
 */
export function withSwaps(data: unknown, alternatives: Record<string, unknown[]>, printables: unknown[] = []): Raw {
  const d = JSON.parse(JSON.stringify(data ?? {})) as Raw;
  d.slots = (d.slots ?? []).map((slot) => {
    const fresh = alternatives[String(slot.step)];
    return Array.isArray(fresh) && fresh.length ? { ...slot, alternatives: fresh } : slot;
  });
  const listed = new Set((d.printables ?? []).map((p) => `${p.step}|${p.activity}`));
  const more = (printables as Printable[]).filter(
    (p) => p && typeof p === "object" && p.title && !listed.has(`${p.step}|${p.activity}`),
  );
  d.printables = [...(d.printables ?? []), ...more];
  return d;
}

type PhotoFields = { image_url?: string; image_credit?: string; photo_missed?: boolean; labels?: unknown; label_at?: unknown };
const PHOTO_FIELDS = ["image_url", "image_credit", "photo_missed", "labels", "label_at"] as const;
/** A photo to label is kept apart from a slide's photo of the same words: only its own check placed the pins. */
const searchKey = (c: Record<string, unknown>) =>
  (c.type === "match_sort" && c.mode === "label" ? "label:" : "") + String(c.image_search ?? "").trim().toLowerCase();

/** What a photo run found, by search: the photo (or that none was found). */
export function photoResults(screens: Record<string, unknown>[]): Map<string, PhotoFields> {
  const out = new Map<string, PhotoFields>();
  for (const c of screens) {
    const k = searchKey(c);
    if (!k || (!c.image_url && !c.photo_missed)) continue;
    out.set(k, Object.fromEntries(PHOTO_FIELDS.filter((f) => c[f] !== undefined).map((f) => [f, c[f]])) as PhotoFields);
  }
  return out;
}

/**
 * The session with a photo run's results put on every screen that asked for
 * the same photo (in the slots and the swaps) and has none yet.
 */
export function withPhotos(data: unknown, found: Map<string, PhotoFields>): Raw {
  const d = JSON.parse(JSON.stringify(data ?? {})) as Raw;
  for (const slot of d.slots ?? [])
    for (const holder of [slot, ...(Array.isArray(slot.alternatives) ? (slot.alternatives as Record<string, unknown>[]) : [])])
      for (const k of ["host", "screen1", "screen2"]) {
        const c = holder[k] as Record<string, unknown> | undefined;
        if (!c || c.image_url) continue;
        const got = found.get(searchKey(c));
        if (got) Object.assign(c, got);
      }
  return d;
}

/**
 * The steps a Create request will have, worked out on the page the way the
 * lesson-agent function does (createSetup), so the empty clock can be drawn
 * the moment Build is pressed. The function's own plan replaces it.
 */
export function stepsFor(request: CreateRequest): PlannedStep[] {
  const level = request.input.level;
  const flags: TopicFlags = {
    sensitive: request.flags.sensitive,
    safetyCritical: request.flags.safety_critical,
    opinion: request.flags.opinion,
    nothingToArgue: request.flags.nothing_to_argue,
    conversation: request.flags.conversation === true,
    assessment: request.flags.assessment,
    printed: request.input.printed,
    lowReading: /pre-?entry|entry/i.test(level),
    esol: /esol/i.test(level),
    level,
    topicType: request.topic_type,
    noVideo: !request.clips?.length,
  };
  return planSession(request.shape, request.input.length as SessionLength, flags);
}

const plainSlide = (kicker: string, title: string, text: string) => ({
  type: "designed_slide",
  layout: "statement",
  look: "clean",
  kicker,
  title,
  text,
});

/** The empty clock: every step at its size, none planned yet (each slot `pending`). */
export function skeletonData(steps: PlannedStep[]): Raw {
  return {
    lesson: { title: "", description: "" },
    planned: true,
    printables: [],
    slots: steps.map((p) => ({
      step: p.id,
      name: p.label,
      lead_phase: p.phase,
      kind: (p.fixed && kindOf(p)) ?? "slide",
      host: plainSlide(p.label, p.label, ""),
      screen1: plainSlide(p.label, p.label, ""),
      screen2: plainSlide(p.label, p.label, ""),
      teacher_says: "",
      watch_for: "",
      pending: true,
    })),
  };
}

/**
 * One finished slide, as it arrives from the slides call, put into its step.
 * The slide is tidied on its own (a question written under "question", a
 * learner screen 2 made the same as 1) and keeps the plan's name, activity
 * and swaps-to-come; it is marked `written` so its card shows the real slide.
 * A slide for a step the page does not have is ignored.
 */
export function withWrittenSlot(data: unknown, slot: Record<string, unknown>, plan?: SessionPlan | null): Raw {
  const d = JSON.parse(JSON.stringify(data ?? {})) as Raw;
  d.slots = (d.slots ?? []).map((existing) => {
    if (existing.step !== slot.step) return existing;
    const tidy = (tidyCreated({ slots: [slot] }).data.slots?.[0] ?? slot) as Record<string, unknown>;
    const planned = plan?.steps.find((x) => x.step === slot.step);
    // A step the plan gave a photo to asks for it, the same as at the end.
    const host = tidy.host as Record<string, unknown> | undefined;
    if (planned?.photo && host && (host.type === "designed_slide" || host.type === "whiteboard") && !host.image_url && !String(host.image_search ?? "").trim())
      host.image_search = planned.photo;
    // Label the photo: the planned photo on all three screens, searched for now its labels are known.
    if (planned?.photo && host?.type === "match_sort" && host.mode === "label")
      for (const k of ["host", "screen1", "screen2"] as const) {
        const c = tidy[k] as Record<string, unknown> | undefined;
        if (c && !c.image_url && !String(c.image_search ?? "").trim()) c.image_search = planned.photo;
      }
    // A photo already found (or searched for and missed) while the slides were being
    // written stays when the real slide arrives, if it asks for the same photo.
    const before = existing.host as Record<string, unknown> | undefined;
    const now = tidy.host as Record<string, unknown> | undefined;
    if (before && now && searchKey(before) && searchKey(before) === searchKey(now)) {
      for (const f of PHOTO_FIELDS) if (before[f] !== undefined && now[f] === undefined) now[f] = before[f];
    }
    const { failed: _failed, retrying: _retrying, ...kept } = existing;
    return { ...kept, ...tidy, name: existing.name ?? tidy.name, pending: false, written: true };
  });
  return d;
}

/**
 * What a batch of slides sends besides the slides, put into the session: the
 * tutor notes (from the batch with the first step), the printed pieces for
 * its steps (replacing any a resend wrote before), and the fixed session
 * fields the page already knows (the aims, the level). A session built from
 * batches has the same shape as one written in a single reply.
 */
export function withBatchFields(
  data: unknown,
  fields: Record<string, unknown>,
  ids: string[],
  known: { aims: string[]; level: string; title?: string },
): Raw {
  const d = JSON.parse(JSON.stringify(data ?? {})) as Raw;
  const lesson = (d.lesson ?? {}) as Record<string, unknown>;
  d.lesson = { ...lesson, title: lesson.title || known.title || "", level: known.level };
  d.aims = known.aims;
  const notes = fields.teaching_notes;
  if (notes && typeof notes === "object" && !d.teaching_notes) d.teaching_notes = notes as Record<string, unknown>;
  const mine = (Array.isArray(fields.printables) ? fields.printables : []) as Printable[];
  const wanted = new Set(ids.map(String));
  d.printables = [
    ...(d.printables ?? []).filter((p) => !(p && wanted.has(String(p.step)) && mine.some((m) => m?.step === p.step && m?.activity === p.activity))),
    ...mine.filter((p) => p && typeof p === "object" && p.title && wanted.has(String(p.step))),
  ];
  return d;
}

/** A step whose batch gave up: its card says so and offers Try again (cleared with `retryingSlot`). */
export function failSlot(data: unknown, id: string): Raw {
  const d = JSON.parse(JSON.stringify(data ?? {})) as Raw;
  d.slots = (d.slots ?? []).map((s) => {
    if (s.step !== id) return s;
    const { retrying: _retrying, ...rest } = s;
    return { ...rest, failed: true, pending: true };
  });
  return d;
}

/** Try again pressed: the step is being written once more (its card says so). */
export function retryingSlot(data: unknown, id: string): Raw {
  const d = JSON.parse(JSON.stringify(data ?? {})) as Raw;
  d.slots = (d.slots ?? []).map((s) => {
    if (s.step !== id) return s;
    const { failed: _failed, ...rest } = s;
    return { ...rest, retrying: true };
  });
  return d;
}

/** The ids of steps that did not write, in clock order. */
export function failedSteps(data: unknown): string[] {
  return (((data ?? {}) as Raw).slots ?? []).filter((s) => s.failed).map((s) => String(s.step));
}

/** Steps whose slide is not in yet because they failed or are being written again: the session cannot be saved. */
export function unfinishedSteps(data: unknown): string[] {
  return (((data ?? {}) as Raw).slots ?? []).filter((s) => s.failed || s.retrying).map((s) => String(s.step));
}

/** One step of the plan, as it arrives, put into the clock. */
export function withPlannedStep(data: unknown, steps: PlannedStep[], s: PlanStep): Raw {
  const d = JSON.parse(JSON.stringify(data ?? {})) as Raw;
  const p = steps.find((x) => x.id === s.step);
  d.slots = (d.slots ?? []).map((slot) => {
    if (slot.step !== s.step) return slot;
    const activity = s.activity && p?.menu?.some((m) => m.id === s.activity) ? s.activity : undefined;
    const slide = plainSlide(p?.label ?? "", s.name || p?.label || "", s.what);
    return {
      ...slot,
      activity,
      name: s.name || slot.name,
      kind: (p && kindOf(p, activity)) ?? slot.kind,
      host: slide,
      screen1: slide,
      screen2: slide,
      teacher_says: s.what,
      // Planned, but its slice stays thin until its real slide is written.
      pending: true,
      planned: true,
    };
  });
  return d;
}

/** Hold these steps back (thin and grey on the clock) until each is released. */
export function holdSlots(data: unknown, ids: string[]): Raw {
  const d = JSON.parse(JSON.stringify(data ?? {})) as Raw;
  d.slots = (d.slots ?? []).map((s) => (ids.includes(String(s.step)) ? { ...s, pending: true, planned: true } : s));
  return d;
}

/** One held step shows its real slide: its slice grows into place. */
export function releaseSlot(data: unknown, id: string): Raw {
  const d = JSON.parse(JSON.stringify(data ?? {})) as Raw;
  d.slots = (d.slots ?? []).map((s) => (s.step === id ? { ...s, pending: false, written: true } : s));
  return d;
}

/**
 * The plan's photos, made sure of: a step the plan gave a photo whose
 * big-screen slide came back without one asks for it (tidyCreated then makes a
 * short list slide a split, so it can show). The writer of the slides
 * sometimes leaves photos out (Clark, 9 Dec 2026: two asked for, one found).
 */
export function withPlanPhotos(data: unknown, plan: SessionPlan): Raw {
  const d = JSON.parse(JSON.stringify(data ?? {})) as Raw;
  for (const s of plan.steps) {
    if (!s.photo) continue;
    const slot = (d.slots ?? []).find((x) => x.step === s.step);
    const host = slot?.host as Record<string, unknown> | undefined;
    // Label the photo: the same photo on all three screens.
    if (host?.type === "match_sort" && host.mode === "label") {
      for (const k of ["host", "screen1", "screen2"] as const) {
        const c = slot?.[k] as Record<string, unknown> | undefined;
        if (c && !c.image_url && !String(c.image_search ?? "").trim()) c.image_search = s.photo;
      }
      continue;
    }
    if (!host || (host.type !== "designed_slide" && host.type !== "whiteboard")) continue;
    if (host.image_url || String(host.image_search ?? "").trim()) continue;
    host.image_search = s.photo;
  }
  return d;
}

/**
 * The clock drawn from a plan before any slide is written: each step's
 * activity, name and one line of what happens, on a plain slide. Marked
 * `planned`, so the page says the slides are on their way.
 */
export function planToData(plan: SessionPlan, steps: PlannedStep[]): Raw {
  return {
    lesson: { title: plan.lesson.title, description: plan.lesson.description },
    planned: true,
    printables: [],
    slots: plan.steps.map((s) => {
      const p = steps.find((x) => x.id === s.step);
      const slide = { type: "designed_slide", layout: "statement", look: "clean", kicker: p?.label ?? "", title: s.name, text: s.what };
      // The big screen asks for the planned photo now, so the card says "Finding a
      // photo…" and the search runs while the slides are still being written.
      // Not for label the photo: its search waits for the labels, so the check can place them.
      const host = s.photo && s.activity !== "label_photo" ? { ...slide, image_search: s.photo } : slide;
      return {
        step: s.step,
        activity: s.activity ?? undefined,
        name: s.name,
        lead_phase: p?.phase,
        kind: (p && kindOf(p, s.activity ?? undefined)) ?? "slide",
        host,
        screen1: slide,
        screen2: slide,
        teacher_says: s.what,
        watch_for: "",
        // Every slice stays thin until its real slide is written (withWrittenSlot).
        pending: true,
        planned: true,
      };
    }),
  };
}

/** The printed resources for the activities in the session now (not the ones swapped out). */
export function printablesFor(raw: unknown, picks: Picks): Printable[] {
  const d = withPicks(raw, picks);
  const all = Array.isArray(d.printables) ? d.printables : [];
  return (d.slots ?? []).flatMap((slot) => {
    const p = all.find((x) => x.step === slot.step && x.activity === slot.activity);
    return p ? [p] : [];
  });
}

/** Check the session with the tutor's choices in place. */
export function checkWithPicks(reply: CreateReply, picks: Picks, topic?: string, mistakes?: string[]): ShapeCheck {
  return checkShapedSession(withPicks(reply.data, picks), reply.plan, {
    videos: reply.videos.map((v) => v.url),
    flags: reply.flags,
    topic,
    mistakes,
  });
}

/** The levels on the Create page. ESOL applies at Pre-Entry and Entry. */
export const CREATE_LEVELS = [
  "Pre-Entry",
  "Entry 1",
  "Entry 2",
  "Entry 3",
  "Level 1",
  "Level 2",
  "Level 3",
] as const;
export type CreateLevel = (typeof CREATE_LEVELS)[number];
/** Levels where ESOL can be ticked. Level 1 added 11 Dec 2026 (Clark: "we have level 1 esol here too"). */
export const ESOL_LEVELS: CreateLevel[] = ["Pre-Entry", "Entry 1", "Entry 2", "Entry 3", "Level 1"];

/** What the AI is told the level is: "ESOL Entry 2", or "Level 1". */
export function levelText(level: CreateLevel, esol: boolean): string {
  return esol && ESOL_LEVELS.includes(level) ? `ESOL ${level}` : level;
}

/** "ESOL Entry 2" or "Level 2" back into a level and the ESOL tick; anything else gives `fallback`. */
export function splitLevel(text: string | undefined, fallback: { level: CreateLevel; esol: boolean }): { level: CreateLevel; esol: boolean } {
  const esol = /^ESOL /.test(text ?? "");
  const level = (text ?? "").replace(/^ESOL /, "") as CreateLevel;
  return CREATE_LEVELS.includes(level) ? { level, esol: esol && ESOL_LEVELS.includes(level) } : fallback;
}

/** The lessons table's level for a Create level. */
export function lessonLevel(level: CreateLevel): string {
  return level;
}

/**
 * Swaps written only when picked (9 Dec 2026): writing every swap up front was
 * over a third of a build's cost, and most are never looked at. Each swap step
 * gets the plan's two swaps as offers, `pending_swap`, a plain slide naming
 * the activity, until the tutor picks one and it is written (withOneSwap).
 * The checker counts an offer as a swap the step has; nothing saves one.
 */
export function withOfferedSwaps(data: unknown, plan: SessionPlan, steps: PlannedStep[]): Raw {
  const d = JSON.parse(JSON.stringify(data ?? {})) as Raw;
  d.slots = (d.slots ?? []).map((slot) => {
    const p = steps.find((x) => x.id === slot.step);
    const named = plan.steps.find((x) => x.step === slot.step)?.swaps ?? [];
    const real = (Array.isArray(slot.alternatives) ? (slot.alternatives as Record<string, unknown>[]) : []).filter((a) => !a?.pending_swap);
    if (!p?.swap || real.length || !named.length) return slot;
    return {
      ...slot,
      alternatives: named.map((activity) => {
        const item = p.menu?.find((m) => m.id === activity);
        const name = item?.name ?? activity;
        const slide = plainSlide(p.label, name, "Pick it and it is written for this session in a few seconds.");
        return { activity, name, kind: kindOf(p, activity) ?? "slide", host: slide, screen1: slide, screen2: slide, teacher_says: "", watch_for: "", pending_swap: true };
      }),
    };
  });
  return d;
}

/** True when this choice is a swap the plan offers that has not been written yet. */
export const isOfferedSwap = (c: Record<string, unknown> | undefined) => !!c?.pending_swap;

/**
 * One picked swap, written: it takes its offer's place (same position, so the
 * tutor's pick still points at it), with its printed piece if it has one.
 * `alt` null: the writing failed, and the offer stays to be picked again.
 */
export function withOneSwap(data: unknown, step: string, activity: string, alt: Record<string, unknown> | null, printables: unknown[] = [], writing = false): Raw {
  const d = JSON.parse(JSON.stringify(data ?? {})) as Raw;
  d.slots = (d.slots ?? []).map((slot) => {
    if (slot.step !== step || !Array.isArray(slot.alternatives)) return slot;
    const alternatives = (slot.alternatives as Record<string, unknown>[]).map((a) => {
      if (!a?.pending_swap || a.activity !== activity) return a;
      if (alt && alt.host && alt.screen1) return { ...alt, activity };
      return { ...a, swap_writing: writing };
    });
    return { ...slot, alternatives };
  });
  if (alt) {
    const listed = new Set((d.printables ?? []).map((p) => `${p.step}|${p.activity}`));
    const more = (printables as Printable[]).filter((p) => p && typeof p === "object" && p.title && p.step === step && !listed.has(`${p.step}|${p.activity}`));
    d.printables = [...(d.printables ?? []), ...more];
  }
  return d;
}

/**
 * The last net, for a session that arrived whole (no plan, so no step can be
 * asked for again): a slide the screens could not show becomes a plain slide
 * with the step's name and what the tutor says, and a broken swap is dropped,
 * so the session always opens. Returns the steps it had to change.
 */
export function withBrokenSlidesPlain(data: unknown, steps: PlannedStep[]): { data: Raw; fixed: string[] } {
  const d = JSON.parse(JSON.stringify(data ?? {})) as Raw;
  const fixed: string[] = [];
  d.slots = (d.slots ?? []).map((slot) => {
    const next = { ...slot } as Record<string, unknown>;
    if (Array.isArray(next.alternatives))
      next.alternatives = (next.alternatives as Record<string, unknown>[]).filter((a) => a?.pending_swap || !slideIssues({ ...a, step: slot.step }, steps).length);
    if (!slideIssues(next, steps).length) return next;
    const p = steps.find((x) => x.id === slot.step);
    const slide = plainSlide(p?.label ?? "", String(slot.name ?? p?.label ?? ""), String(slot.teacher_says ?? "").slice(0, 200));
    fixed.push(String(slot.step));
    return { ...next, host: slide, screen1: slide, screen2: slide, kind: "slide" };
  });
  return { data: d, fixed };
}
