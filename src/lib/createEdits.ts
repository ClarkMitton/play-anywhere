// Changes a tutor makes to a Create session after it is built (Clark, 9 Dec
// 2026): use their own YouTube clip or Wordwall on a step, add a step with
// their own link, remove a step, and put in their own photo. Nothing here
// calls the AI. Every change keeps the clock at the length chosen: a step
// removed gives its minutes to its neighbours, a step added takes its minutes
// from the longest tasks.
//
// No database import, so the rules are tested (createEdits.test.ts).

import { youTubeId } from "./shapedSession";
import { choicesOf, type Picks } from "./createSession";
import type { CreateReply, PlannedStep, StepKind } from "./shapedSession";

type Slot = Record<string, unknown> & { step?: string };
type Data = { slots?: Slot[] } & Record<string, unknown>;

/** The bookends LEAD relies on: never removed or replaced (the opening and closing questions are a pair). */
export const PROTECTED_STEPS = ["L2", "L3", "D3", "D4"];
/** Steps whose minutes never change (the aims, the closing pair, a break). */
const FIXED_MINUTES = ["L2", "D3", "D4", "BREAK"];
const MIN_STEP = 2;

export type OwnLink =
  | { kind: "youtube"; url: string; id: string }
  | { kind: "edpuzzle"; url: string; id: string }
  | { kind: "wordwall"; url: string }
  | { kind: "page"; url: string };

/** An Edpuzzle video's id from a share link (edpuzzle.com/media/<id> or /embed/media/<id>); assignment links need a sign-in and do not embed. */
export function edpuzzleId(url: string): string | null {
  try {
    const u = new URL(url);
    if (!/(^|\.)edpuzzle\.com$/i.test(u.hostname)) return null;
    return /^\/(?:embed\/)?media\/([a-z0-9]+)/i.exec(u.pathname)?.[1] ?? null;
  } catch {
    return null;
  }
}

/** What a pasted link is: a YouTube clip, an Edpuzzle video, a Wordwall, another web page, or nothing usable. */
export function readLink(raw: string): OwnLink | null {
  const url = raw.trim();
  if (!/^https:\/\/[^\s]+$/i.test(url)) return null;
  const id = youTubeId(url);
  if (id) return { kind: "youtube", url, id };
  const ed = edpuzzleId(url);
  if (ed) return { kind: "edpuzzle", url, id: ed };
  if (/^https:\/\/(www\.)?wordwall\.net\//i.test(url)) return { kind: "wordwall", url };
  return { kind: "page", url };
}

/** "1:20" or "80" as seconds; empty or unreadable is undefined. */
export function readTime(raw: string): number | undefined {
  const t = raw.trim();
  if (!t) return undefined;
  const m = /^(?:(\d+):)?(\d{1,2}):(\d{2})$|^(\d+)$/.exec(t);
  if (!m) return undefined;
  if (m[4] !== undefined) return Number(m[4]);
  return Number(m[1] ?? 0) * 3600 + Number(m[2]) * 60 + Number(m[3]);
}

/**
 * The tutor's link as a step: a YouTube clip plays on the big screen with a
 * "watch for" job on the learner screens; an Edpuzzle video is a video step that
 * each learner watches and answers on their own screen (its questions are theirs),
 * with the task and a timer on the big screen; a Wordwall (or another page) plays
 * on the learner screens, with the task and a timer on the big screen in the
 * brand kit (a Wordwall never goes on the big screen).
 */
export function ownChoice(
  link: OwnLink,
  opts: { title?: string; prompt?: string; start?: number; end?: number; minutes: number },
): Slot {
  const title = opts.title?.trim();
  if (link.kind === "youtube") {
    const params = [opts.start ? `start=${opts.start}` : "", opts.end ? `end=${opts.end}` : ""].filter(Boolean);
    const url = `https://www.youtube.com/watch?v=${link.id}${params.length ? `&${params.join("&")}` : ""}`;
    const learner = {
      type: "designed_slide",
      layout: "question",
      kicker: "Watch for",
      title: title || "Watch carefully",
      text: opts.prompt?.trim() || "Watch, then tell your partner one thing you learned.",
    };
    return {
      activity: "own_video",
      name: title || "Your video",
      kind: "video",
      own: true,
      host: { type: "youtube", url },
      screen1: learner,
      screen2: learner,
      teacher_says: `Play your clip${opts.start || opts.end ? " (it starts and stops where you set it)" : ""}. Then ask two or three pairs what they noticed.`,
      watch_for: "Your own clip: watch it through before the class, so you know where it starts and stops and that it suits the level.",
    };
  }
  if (link.kind === "edpuzzle") {
    const embed = { type: "embed", url: `https://edpuzzle.com/embed/media/${link.id}`, ...(title ? { description: title } : {}) };
    return {
      activity: "own_edpuzzle",
      name: title || "Your Edpuzzle",
      kind: "video",
      own: true,
      host: {
        type: "designed_slide",
        layout: "statement",
        kicker: "Edpuzzle",
        title: title || "Watch and answer on your screen",
        text: opts.prompt?.trim() || "Watch the video and answer its questions.",
        timer_secs: Math.max(1, opts.minutes) * 60,
      },
      screen1: embed,
      screen2: embed,
      teacher_says: "Learners watch the video and answer its questions on their own screens until the timer ends. Walk round, then ask what surprised them.",
      watch_for: "Your own Edpuzzle: open it before the class, check it plays on the screens and that its questions suit the level.",
    };
  }
  const embed = { type: "embed", url: link.url, ...(title ? { description: title } : {}) };
  return {
    activity: link.kind === "wordwall" ? "own_wordwall" : "own_page",
    name: title || (link.kind === "wordwall" ? "Your Wordwall" : "Your activity"),
    kind: "activity",
    own: true,
    host: {
      type: "designed_slide",
      layout: "statement",
      kicker: link.kind === "wordwall" ? "Wordwall" : "On your screens",
      title: title || "Play it on your screens",
      text: opts.prompt?.trim() || "Work with your partner.",
      timer_secs: Math.max(1, opts.minutes) * 60,
    },
    screen1: embed,
    screen2: embed,
    teacher_says: "Learners play it on their screens until the timer ends. Walk round and listen to the pairs.",
    watch_for: `Your own ${link.kind === "wordwall" ? "Wordwall" : "page"}: open it before the class and check it suits the level and loads on the screens.`,
  };
}

const copy = <T>(v: T): T => JSON.parse(JSON.stringify(v));

/**
 * The step uses the tutor's own link. What was in the step (and its two
 * swaps) is kept as its swaps, so the AI's version can be swapped back in.
 */
export function ownOnStep(reply: CreateReply, picks: Picks, step: string, choice: Slot): { reply: CreateReply; picks: Picks } | null {
  if (PROTECTED_STEPS.includes(step)) return null;
  const data = copy(reply.data) as Data;
  const slot = data.slots?.find((s) => s.step === step);
  if (!slot) return null;
  const list = choicesOf(slot);
  const current = list[picks[step] ?? 0] ?? list[0];
  const others = list.filter((c) => c !== current && !c.own);
  const keep = current.own ? [] : [current];
  // Everything the step had is replaced, not merged: a "bring" list for the
  // AI's demo must not stay on the tutor's own video (found live, 9 Dec 2026).
  for (const k of ["activity", "name", "kind", "host", "screen1", "screen2", "teacher_says", "watch_for", "bring", "own"]) delete slot[k];
  for (const k of Object.keys(choice)) slot[k] = choice[k];
  slot.alternatives = [...keep, ...others].slice(0, 3);
  // A photo search for the old slide no longer applies.
  return { reply: { ...reply, data }, picks: { ...picks, [step]: 0 } };
}

/** The steps whose minutes can grow or shrink, longest first. */
function flexible(plan: PlannedStep[]): PlannedStep[] {
  return plan.filter((p) => !FIXED_MINUTES.includes(p.id)).sort((a, b) => b.mins - a.mins);
}

/** Take this many minutes from the longest steps, a minute at a time, never below the least a step needs. */
function takeMinutes(plan: PlannedStep[], minutes: number, except: string): number {
  let taken = 0;
  while (taken < minutes) {
    const longest = flexible(plan).find((p) => p.id !== except && p.mins > MIN_STEP);
    if (!longest) break;
    longest.mins--;
    taken++;
  }
  return taken;
}

/**
 * Each big-screen timer set to its step's minutes, after minutes have moved
 * (a step added or taken out): a 9 minute task cut to 5 must not still show 9.
 */
export function syncTimers(data: Data, plan: PlannedStep[]): Data {
  for (const slot of data.slots ?? []) {
    const mins = plan.find((p) => p.id === slot.step)?.mins;
    if (!mins) continue;
    for (const holder of [slot, ...(Array.isArray(slot.alternatives) ? (slot.alternatives as Slot[]) : [])]) {
      const host = holder.host as Record<string, unknown> | undefined;
      if (host && typeof host.timer_secs === "number") host.timer_secs = mins * 60;
    }
  }
  return data;
}

/** A new step's id: T1, T2… (the tutor's own), never used before in this session. */
function newId(plan: PlannedStep[]): string {
  for (let n = 1; ; n++) if (!plan.some((p) => p.id === `T${n}`)) return `T${n}`;
}

/**
 * A step of the tutor's own after another one, in the same part of LEAD. Its
 * minutes come from the longest tasks, so the session keeps its length. With
 * no room left (every task at its least), the step is not added.
 */
export function addOwnStep(reply: CreateReply, after: string, choice: Slot, minutes: number): { reply: CreateReply; id: string } | null {
  const plan = copy(reply.plan);
  const at = plan.findIndex((p) => p.id === after);
  if (at < 0) return null;
  const id = newId(plan);
  const want = Math.max(MIN_STEP, Math.round(minutes));
  const got = takeMinutes(plan, want, id);
  if (got < MIN_STEP) return null;
  const before = plan[at];
  plan.splice(at + 1, 0, {
    id,
    phase: before.phase,
    label: String(choice.name ?? "Your step"),
    mins: got,
    swap: false,
    optional: false,
    fixed: { kind: ((choice.kind as StepKind) || "activity"), what: "The tutor's own step." },
  });
  const data = copy(reply.data) as Data;
  const slots = data.slots ?? [];
  const index = slots.findIndex((s) => s.step === after);
  slots.splice(index + 1, 0, { step: id, lead_phase: before.phase, ...copy(choice) });
  data.slots = slots;
  return { reply: { ...reply, data: syncTimers(data, plan), plan }, id };
}

/**
 * Take a step out. Its minutes go to the next step in the same part of LEAD
 * (or the one before it), so the session keeps its length. The bookends are
 * never removed.
 */
export function removeStep(reply: CreateReply, step: string): CreateReply | null {
  if (PROTECTED_STEPS.includes(step)) return null;
  const plan = copy(reply.plan);
  const at = plan.findIndex((p) => p.id === step);
  if (at < 0) return null;
  const gone = plan[at];
  plan.splice(at, 1);
  // Its minutes go a minute at a time to the shortest steps in the same part
  // of LEAD (or of the session), so no one step balloons.
  const same = plan.filter((p) => p.phase === gone.phase && !FIXED_MINUTES.includes(p.id));
  const pool = same.length ? same : plan.filter((p) => !FIXED_MINUTES.includes(p.id));
  if (!pool.length) return null;
  for (let m = 0; m < gone.mins; m++) pool.reduce((a, b) => (b.mins < a.mins ? b : a)).mins++;
  const data = copy(reply.data) as Data;
  data.slots = (data.slots ?? []).filter((s) => s.step !== step);
  // A printed piece for the step goes with it.
  if (Array.isArray(data.printables)) data.printables = (data.printables as { step?: string }[]).filter((p) => p.step !== step);
  return { ...reply, data: syncTimers(data, plan), plan };
}

/**
 * The tutor's own photo on a step's big screen, in place of the one found (or
 * where none was). A list or statement slide of four points or fewer becomes a
 * split so it can show a photo; a slide that cannot show one says so.
 */
export function withOwnPhoto(reply: CreateReply, picks: Picks, step: string, url: string): { reply: CreateReply } | { error: string } {
  const data = copy(reply.data) as Data;
  const slot = data.slots?.find((s) => s.step === step);
  if (!slot) return { error: "That step is not in the session." };
  const choice = choicesOf(slot)[picks[step] ?? 0] ?? choicesOf(slot)[0];
  const host = choice?.host as Record<string, unknown> | undefined;
  if (!host || (host.type !== "designed_slide" && host.type !== "whiteboard"))
    return { error: "This step's big screen is an activity, not a slide, so it cannot show a photo." };
  if (host.type === "designed_slide") {
    const layout = String(host.layout ?? "");
    const points = Array.isArray(host.points) ? host.points.length : 0;
    if (!["cover", "split", "question"].includes(layout)) {
      if ((layout === "steps" || layout === "statement") && points <= 4) host.layout = "split";
      else return { error: "This slide's layout has no room for a photo. Swap the step, or put the photo on another one." };
    }
  }
  host.image_url = url;
  for (const k of ["image_search", "photo_missed", "image_credit"]) delete host[k];
  host.own_photo = true;
  return { reply: { ...reply, data } };
}
