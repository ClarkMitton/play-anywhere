// Create's plan (Clark, 8 Dec 2026: "label the slides, then make the swaps
// whilst the content of the slides then build").
//
// A short first call decides the session: the activity and a name for every
// step, the two swaps for each swap step, the case and its people, the ideas
// taught and the opening question. The clock is drawn from it at once; then
// the slides and the swaps are written at the same time from the same plan, so
// they fit together (same people, same ideas, no activity twice).
//
// Plain TypeScript, read by the lesson-agent function (Deno), the Create page
// and its tests.

import { SWAPS_PER_STEP, type PlannedStep } from "./sessionShapes.ts";

export type PlanStep = {
  step: string;
  /** The menu id chosen (null on a fixed step). */
  activity: string | null;
  name: string;
  /** One line: what happens in this step. */
  what: string;
  /** The activities to swap to, on a swap step. */
  swaps?: string[];
  /** A photo for this step's big screen: two to five plain words (rule 7 says how many by level). */
  photo?: string;
};

export type SessionPlan = {
  lesson: { title: string; description: string };
  /** The made-up people and the story that runs through the session. */
  case: string;
  /** The ideas E3 teaches, in its own words; every task uses only these. */
  key_ideas: string[];
  /** Asked at L3 with the answer hidden, and again at D3 with it. */
  opening_question: { question: string; options: string[]; answer: number | null };
  steps: PlanStep[];
};

const text = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");

/**
 * The plan as the model wrote it, made to fit the steps: every step present
 * and in order, each activity on its step's menu and used once, two different
 * swaps from the menu on every swap step that are not used elsewhere. What
 * had to be changed is listed.
 */
export function tidyPlan(raw: unknown, steps: PlannedStep[]): { plan: SessionPlan; fixes: string[] } {
  // deno-lint-ignore no-explicit-any
  const r = (raw ?? {}) as any;
  const fixes: string[] = [];
  // deno-lint-ignore no-explicit-any
  const given = new Map<string, any>((Array.isArray(r.steps) ? r.steps : []).map((s: any) => [String(s?.step ?? ""), s]));
  const used = new Set<string>();
  const planned: PlanStep[] = steps.map((p) => {
    const g = given.get(p.id);
    const photo = text(g?.photo, 80);
    const base = { step: p.id, name: text(g?.name, 60) || p.label, what: text(g?.what, 240), ...(photo ? { photo } : {}) };
    if (!p.menu) return { ...base, activity: null };
    const ids = p.menu.map((m) => m.id);
    let activity = typeof g?.activity === "string" && ids.includes(g.activity) && !used.has(g.activity) ? g.activity : "";
    if (!activity) {
      activity = ids.find((id) => !used.has(id)) ?? ids[0];
      fixes.push(`${p.id}: activity "${g?.activity ?? "none"}" changed to ${activity}`);
    }
    used.add(activity);
    return { ...base, activity };
  });
  // Swaps after every slot's activity is known, so none repeats another slot.
  for (const s of planned) {
    const p = steps.find((x) => x.id === s.step)!;
    if (!p.swap || !p.menu) continue;
    const ids = p.menu.map((m) => m.id);
    const fits = (id: string, taken: string[]) => ids.includes(id) && id !== s.activity && !used.has(id) && !taken.includes(id);
    const wanted: string[] = Array.isArray(given.get(s.step)?.swaps) ? given.get(s.step).swaps : [];
    const swaps: string[] = [];
    for (const id of wanted) if (swaps.length < SWAPS_PER_STEP && fits(String(id), swaps)) swaps.push(String(id));
    // Nothing else on the menu: a swap may repeat another slot's activity (with different content).
    for (const id of ids) if (swaps.length < SWAPS_PER_STEP && fits(id, swaps)) swaps.push(id);
    for (const id of ids) if (swaps.length < SWAPS_PER_STEP && id !== s.activity && !swaps.includes(id)) swaps.push(id);
    if (swaps.join() !== wanted.slice(0, SWAPS_PER_STEP).join()) fixes.push(`${s.step}: swaps set to ${swaps.join(", ")}`);
    s.swaps = swaps;
  }
  const q = r.opening_question ?? {};
  const options = (Array.isArray(q.options) ? q.options : []).map((o: unknown) => text(o, 80)).filter(Boolean).slice(0, 4);
  const answer = Number.isInteger(q.answer) && q.answer >= 0 && q.answer < options.length ? q.answer : null;
  return {
    plan: {
      lesson: { title: text(r.lesson?.title, 120), description: text(r.lesson?.description, 300) },
      case: text(r.case, 600),
      key_ideas: (Array.isArray(r.key_ideas) ? r.key_ideas : []).map((k: unknown) => text(k, 160)).filter(Boolean).slice(0, 5),
      opening_question: { question: text(q.question, 200), options, answer },
      steps: planned,
    },
    fixes,
  };
}

/** What the plan call is asked for, after the usual brief. */
export function planRequest(steps: PlannedStep[]): string {
  const swapIds = steps.filter((s) => s.swap).map((s) => s.id);
  return `PLAN THE SESSION FIRST. Do not write any slides yet: decide, for the steps above, everything the
writers of the slides and of the swaps must agree on. Choose activities from each step's menu exactly
as the rules say (the best fit for this subject and level; never the same activity in two steps).
Return ONLY this JSON:
{
  "lesson": {"title": "...", "description": "one or two sentences a tutor reads when picking it"},
  "case": "the made-up people (names) and the story in the SETTING that runs through the session, two or three sentences",
  "key_ideas": ["the two to four ideas E3 teaches, in the words the slides will use"],
  "opening_question": {"question": "the L3 question, asked again at D3", "options": ["2 to 4 options, the wrong ones from the MISTAKES"], "answer": 0},
  "steps": [
    {"step": "L1", "activity": "menu id (null on a FIXED step)", "name": "short label", "what": "one line: what happens and what learners do",
     "photo": "two to five plain words for a real photo, on the steps that carry one (leave it out on the others)"${swapIds.length ? `,
     "swaps": ["two more menu ids, on ${swapIds.join(", ")} only"]` : ""}}
  ]
}
One entry per step, in order. For an opinion topic "answer" is null.
PHOTOS: give "photo" to as many steps as rule 7 asks for these learners, always L2 (the setting) and every
activity whose task is on the photo, on steps whose slide can show one. Name the people, place or thing
("hairdresser and client at mirror"), never a feeling or a moment ("unhappy client").`;
}

/** The plan, for the writers of the slides and of the swaps: they follow it exactly. */
export function planForWriters(plan: SessionPlan): string {
  const q = plan.opening_question;
  return `THE PLAN (already decided; follow it exactly. Use these activities, names, people and ideas;
change nothing in it):
TITLE: ${plan.lesson.title}
CASE AND PEOPLE: ${plan.case}
KEY IDEAS TAUGHT AT E3 (every task uses only these): ${plan.key_ideas.map((k) => `\n- ${k}`).join("")}
OPENING QUESTION (L3, and D3 with its answer): ${q.question} Options: ${q.options.join(" / ")}${q.answer === null ? "" : ` (answer: ${q.options[q.answer]})`}
STEPS:
${plan.steps.map((s) => `${s.step}: ${s.activity ?? "FIXED"} "${s.name}": ${s.what}${s.swaps?.length ? ` [swaps: ${s.swaps.join(", ")}]` : ""}${s.photo ? ` [photo: ${s.photo}]` : ""}`).join("\n")}
A step with [photo: ...] has exactly that image_search on its big-screen slide, in a split, question or
cover layout (a whiteboard keeps its own).`;
}

/**
 * The plan's steps that are complete so far in a reply still being written,
 * from `from` on: each {"step": ...} object whose closing brace has arrived
 * (braces inside quoted text are skipped over). `end` is where the next look
 * should start. Used to fill the clock in step by step.
 */
export function completeSteps(text: string, from = 0): { steps: PlanStep[]; end: number } {
  const steps: PlanStep[] = [];
  let end = from;
  const start = /\{\s*"step"\s*:/g;
  start.lastIndex = from;
  for (let m = start.exec(text); m; m = start.exec(text)) {
    let depth = 0;
    let inString = false;
    let close = -1;
    for (let i = m.index; i < text.length; i++) {
      const ch = text[i];
      if (inString) {
        if (ch === "\\") i++;
        else if (ch === '"') inString = false;
      } else if (ch === '"') inString = true;
      else if (ch === "{") depth++;
      else if (ch === "}" && --depth === 0) {
        close = i;
        break;
      }
    }
    if (close < 0) break; // Not finished yet.
    try {
      // deno-lint-ignore no-explicit-any
      const one = JSON.parse(text.slice(m.index, close + 1)) as any;
      if (typeof one?.step === "string")
        steps.push({ step: one.step, activity: typeof one.activity === "string" ? one.activity : null, name: String(one.name ?? ""), what: String(one.what ?? "") });
    } catch {
      // Not a step after all: skip it.
    }
    end = close + 1;
    start.lastIndex = end;
  }
  return { steps, end };
}
