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

import { bandFor, photoRange, SWAPS_PER_STEP, type PlannedStep, type TopicFlags } from "./sessionShapes.ts";
import { isSoloGame } from "./activityBank.ts";

/**
 * Whether a step's big screen can show a photo: a designed slide or a
 * whiteboard. A vote, a quiz, a wheel, a word cloud and a video cannot, so a
 * photo planned for one would be searched for and never seen (9 Dec 2026: a
 * plan put two of its five photos on the opening vote and the closing quiz).
 * With no activity chosen yet, a step can if ANY of its menu can.
 */
export function canCarryPhoto(p: PlannedStep, activity?: string | null): boolean {
  if (p.id === "BREAK") return false;
  // Fixed steps: the aims, the talk and the key ideas are slides; the opening
  // and closing question, the quiz and the look back are not worth a photo.
  if (p.fixed) return ["L2", "E2", "E3"].includes(p.id);
  // Label the photo is a game drawn on its photo.
  const fits = (m: { id?: string; type: string; hostType?: string }) =>
    !m.hostType && (m.type === "designed_slide" || m.type === "whiteboard" || m.id === "label_photo");
  const item = activity ? p.menu?.find((m) => m.id === activity) : undefined;
  return item ? fits(item) : !!p.menu?.some(fits);
}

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
  const r = planRoot(raw) as any;
  const fixes: string[] = [];
  // deno-lint-ignore no-explicit-any
  const given = new Map<string, any>((Array.isArray(r.steps) ? r.steps : []).map((s: any) => [String(s?.step ?? ""), s]));
  const used = new Set<string>();
  const planned: PlanStep[] = steps.map((p) => {
    const g = given.get(p.id);
    let photo = text(g?.photo, 80);
    const base = { step: p.id, name: text(g?.name, 60) || p.label, what: text(g?.what, 240), ...(photo ? { photo } : {}) };
    if (!p.menu) return { ...base, activity: null };
    const ids = p.menu.map((m) => m.id);
    let activity = typeof g?.activity === "string" && ids.includes(g.activity) && !used.has(g.activity) ? g.activity : "";
    if (!activity) {
      activity = ids.find((id) => !used.has(id)) ?? ids[0];
      fixes.push(`${p.id}: activity "${g?.activity ?? "none"}" changed to ${activity}`);
    }
    used.add(activity);
    if (photo && !canCarryPhoto(p, activity)) {
      fixes.push(`${p.id}: photo "${photo}" dropped (${activity} cannot show a photo)`);
      delete (base as { photo?: string }).photo;
      photo = "";
    }
    return { ...base, activity };
  });
  // Rule 10: one solo game in every session. A plan that chose none gets the
  // one planSession put first on its game step.
  if (!planned.some((s) => isSoloGame(s.activity))) {
    const p = steps.find((x) => x.game && x.menu?.length);
    const s = p && planned.find((x) => x.step === p.id);
    if (p && s) {
      const g = p.menu![0].id;
      fixes.push(`${s.step}: activity ${s.activity} changed to ${g} (rule 10: one solo game in every session)`);
      used.delete(s.activity ?? "");
      s.activity = g;
      s.name = p.menu![0].name;
      s.what = `Each learner plays ${p.menu![0].name.toLowerCase()} on their own screen, from what the session has taught.`;
      used.add(g);
      if (s.photo && !canCarryPhoto(p, g)) delete s.photo;
    }
  }
  // A fixed step that cannot show a photo keeps none either.
  for (const s of planned) {
    const p = steps.find((x) => x.id === s.step)!;
    if (s.photo && p.fixed && !canCarryPhoto(p, null)) {
      fixes.push(`${s.step}: photo "${s.photo}" dropped (this step cannot show a photo)`);
      delete s.photo;
    }
  }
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

/**
 * The object that holds the plan's "steps", wherever the model put it: at the
 * top, or one or two levels down ({"plan": {...}}), as the faster model did
 * (9 Dec 2026). Fields it left at the top (title, case) are still read.
 */
function planRoot(raw: unknown): Record<string, unknown> {
  // deno-lint-ignore no-explicit-any
  const top = (raw && typeof raw === "object" ? raw : {}) as any;
  if (Array.isArray(top.steps)) return top;
  // deno-lint-ignore no-explicit-any
  const look = (o: any, depth: number): any => {
    if (!o || typeof o !== "object" || depth > 2) return null;
    if (Array.isArray(o.steps)) return o;
    for (const v of Object.values(o)) {
      const found = look(v, depth + 1);
      if (found) return found;
    }
    return null;
  };
  const inner = look(top, 0);
  return inner ? { ...top, ...inner } : top;
}

/**
 * Names for the case's people, picked afresh for every session. Left to
 * itself the model called someone Tariq in nearly every build (95 times in
 * the saved test builds, Clark 11 Dec 2026: "why is the name tariq used all
 * the time?"), so the plan is handed three names from a mixed list.
 */
export const CAST_NAMES = [
  "Amara", "Bilal", "Chloe", "Dariusz", "Ella", "Farhan", "Grace", "Hamza", "Imani", "Jack",
  "Kasia", "Leon", "Maryam", "Nathan", "Olu", "Poppy", "Rehana", "Sean", "Tia", "Usman",
  "Vanessa", "Wiktor", "Yasmin", "Zain", "Aaliyah", "Ben", "Courtney", "Danyal", "Ebony", "Faisal",
  "Hannah", "Ifeoma", "Jamal", "Kyle", "Leah", "Mohsin", "Niamh", "Owen", "Precious", "Ruby",
  "Saima", "Tyler", "Ayesha", "Mateusz", "Kemi", "Liam", "Nadia", "Reece", "Sana", "Kofi",
];

export function pickCast(count = 3, random: () => number = Math.random): string[] {
  const pool = [...CAST_NAMES];
  const out: string[] = [];
  while (out.length < count && pool.length) out.push(pool.splice(Math.floor(random() * pool.length), 1)[0]);
  return out;
}

/** What the plan call is asked for, after the usual brief. */
export function planRequest(steps: PlannedStep[], flags: TopicFlags = {}, cast: string[] = pickCast()): string {
  const swapIds = steps.filter((s) => s.swap).map((s) => s.id);
  const carriers = steps.filter((p) => canCarryPhoto(p, null)).map((p) => p.id);
  const game = steps.find((s) => s.game);
  const range = photoRange(flags.level || flags.lowReading ? bandFor(flags) : "l1", carriers.length);
  return `PLAN THE SESSION FIRST. Do not write any slides yet: decide, for the steps above, everything the
writers of the slides and of the swaps must agree on. Choose activities from each step's menu exactly
as the rules say (the best fit for this subject and level; never the same activity in two steps).
Return ONLY this JSON:
{
  "lesson": {"title": "...", "description": "one or two sentences a tutor reads when picking it"},
  "case": "the made-up people (names) and the story in the SETTING that runs through the session, two or three sentences; name the people ${cast.join(", ")} (as many as the story needs), never Tariq",
  "key_ideas": ["the two to four ideas E3 teaches, in the words the slides will use"],
  "opening_question": {"question": "the L3 question, asked again at D3", "options": ["2 to 4 options, the wrong ones from the MISTAKES"], "answer": 0},
  "steps": [
    {"step": "L1", "activity": "menu id (null on a FIXED step)", "name": "short label", "what": "one line: what happens and what learners do",
     "photo": "two to five plain words for a real photo, on the steps that carry one (leave it out on the others)"${swapIds.length ? `,
     "swaps": ["two more menu ids, on ${swapIds.join(", ")} only"]` : ""}}
  ]
}
One entry per step, in order. For an opinion topic "answer" is null.${game ? `
SOLO GAME (rule 10): at least one step is a game each learner plays alone on their own screen (${steps.flatMap((s) => s.menu ?? []).filter((m) => isSoloGame(m.id)).map((m) => m.id).filter((id, i, a) => a.indexOf(id) === i).join(", ")}). If no other step is one, ${game.id} is ${game.menu![0].id}.` : ""}
PHOTOS: only these steps can show a photo: ${carriers.join(", ")}. Give "photo" to ${range.min} to ${range.max} of
them, always L2 (the setting) and every activity whose task is on the photo; never to any other step (a
vote, a quiz, a wheel, a word cloud and a video cannot show one). Two to four words naming ONE person at
work, place or thing a stock library is sure to have, the thing itself last ("hairdresser and client
at mirror", "warehouse fire exit"); never a feeling or a moment ("unhappy client") and never a staged
situation or a mistake being made ("boxes blocking fire exit"): ask for the ordinary thing ("fire exit
door") and let the slide's words say what is wrong.`;
}

/** The plan, for the writers of the slides and of the swaps: they follow it exactly. */
export function planForWriters(plan: SessionPlan, decided?: ReadonlySet<string>): string {
  const q = plan.opening_question;
  // An early plan (the bookends start before the steps are planned): only
  // the steps already decided are listed.
  const listed = decided ? plan.steps.filter((s) => decided.has(s.step)) : plan.steps;
  return `THE PLAN (already decided; follow it exactly. Use these activities, names, people and ideas;
change nothing in it):
TITLE: ${plan.lesson.title}
CASE AND PEOPLE: ${plan.case}
KEY IDEAS TAUGHT AT E3 (every task uses only these): ${plan.key_ideas.map((k) => `\n- ${k}`).join("")}
OPENING QUESTION (L3, and D3 with its answer): ${q.question} Options: ${q.options.join(" / ")}${q.answer === null ? "" : ` (answer: ${q.options[q.answer]})`}
STEPS:${decided ? " (the other steps are still being planned; they are not yours to write)" : ""}
${listed.map((s) => `${s.step}: ${s.activity ?? "FIXED"} "${s.name}": ${s.what}${s.swaps?.length ? ` [swaps: ${s.swaps.join(", ")}]` : ""}${s.photo ? ` [photo: ${s.photo}]` : ""}`).join("\n")}
A step with [photo: ...] has exactly that image_search on its big-screen slide, in a split, question or
cover layout (a whiteboard keeps its own; label_photo puts it on all three screens).`;
}

/**
 * The plan's story (title, case, key ideas, opening question) as soon as it is
 * written, before its steps: everything before "steps" in a reply still being
 * written, closed and read. Null until "steps" has started, or when it cannot
 * be read (the bookends then wait for the whole plan, as before).
 */
export function storyFrom(text: string): Record<string, unknown> | null {
  const at = /"steps"\s*:\s*\[/.exec(text);
  if (!at) return null;
  const head = text.slice(0, at.index).replace(/[\s,]+$/, "");
  const open = head.indexOf("{");
  if (open < 0) return null;
  try {
    // deno-lint-ignore no-explicit-any
    const got = JSON.parse(`${head.slice(open)}}`) as any;
    const q = got?.opening_question;
    if (!q || typeof q.question !== "string" || !Array.isArray(q.options) || !q.options.length) return null;
    return got;
  } catch {
    return null;
  }
}

/**
 * The items of a JSON list that are complete so far in a reply still being
 * written: the list under `key` ("steps" in a plan, "slots" in a session),
 * each item whose closing brace has arrived (braces inside quoted text are
 * skipped over). Only items of that list count: a model may write
 * step-like objects before it (9 Dec 2026: six nameless swap choices filled
 * the clock with empty slices before any real step arrived). `end` is where
 * the next look should start; pass it back as `from`.
 */
export function completeItems(text: string, key: string, from = 0): { items: unknown[]; end: number } {
  const items: unknown[] = [];
  const list = new RegExp(`"${key}"\\s*:\\s*\\[`).exec(text);
  if (!list) return { items, end: from };
  let i = Math.max(from, list.index + list[0].length);
  let end = i;
  for (;;) {
    while (i < text.length && /[\s,]/.test(text[i])) i++;
    if (i >= text.length || text[i] !== "{") break; // The list ended, or the next item has not started.
    let depth = 0;
    let inString = false;
    let close = -1;
    for (let j = i; j < text.length; j++) {
      const ch = text[j];
      if (inString) {
        if (ch === "\\") j++;
        else if (ch === '"') inString = false;
      } else if (ch === '"') inString = true;
      else if (ch === "{") depth++;
      else if (ch === "}" && --depth === 0) {
        close = j;
        break;
      }
    }
    if (close < 0) break; // Not finished yet.
    try {
      items.push(JSON.parse(text.slice(i, close + 1)));
    } catch {
      // Not readable on its own: it comes with the whole reply.
    }
    i = end = close + 1;
  }
  return { items, end };
}

/** The plan's steps complete so far (completeItems on "steps"), each with a name or a line. */
export function completeSteps(text: string, from = 0): { steps: PlanStep[]; end: number } {
  const got = completeItems(text, "steps", from);
  const steps: PlanStep[] = [];
  // deno-lint-ignore no-explicit-any
  for (const one of got.items as any[]) {
    if (typeof one?.step === "string" && (String(one.name ?? "").trim() || String(one.what ?? "").trim()))
      steps.push({ step: one.step, activity: typeof one.activity === "string" ? one.activity : null, name: String(one.name ?? ""), what: String(one.what ?? "") });
  }
  return { steps, end: got.end };
}
