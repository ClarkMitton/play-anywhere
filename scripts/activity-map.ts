// Writes docs/lessons/ACTIVITY-MAP.md from the activity bank, so the map staff
// read is always what Create actually offers.
//
//   bun scripts/activity-map.ts
//
// The level data (which band is offered what, and how) lives on each activity
// in supabase/functions/_shared/activityBank.ts ("at", "jobsAt", "seen").

import { writeFileSync } from "node:fs";
import { BANK, BAND_NAMES, BANDS, type Activity, type Band, type Job } from "../supabase/functions/_shared/activityBank.ts";
import { planSession, SHAPES, type ShapeId } from "../supabase/functions/_shared/sessionShapes.ts";

const JOB_NAMES: Record<Job, string> = {
  starter: "Starter",
  input: "The way in",
  main: "Main task",
  second: "Second task",
  hard: "The hard case",
  make: "Make it",
  check: "Check it",
};
const SECTIONS: [string, Job[]][] = [
  ["Starters (Launch)", ["starter"]],
  ["The way in (Establish)", ["input"]],
  ["Main and second tasks (Apply)", ["main", "second"]],
  ["The hard case (Apply)", ["hard"]],
  ["Make it (Demonstrate)", ["make"]],
  ["Check it (Demonstrate)", ["check"]],
];
const LEVEL_FOR: Record<Band, string> = { pre: "Pre-Entry", e1: "Entry 1", e23: "Entry 3", l1: "Level 1", l23: "Level 3" };

const cell = (a: Activity, b: Band) => {
  const v = a.at?.[b];
  if (v === false) return "—";
  const moved = a.jobsAt?.[b] ? ` *(also: ${a.jobsAt[b]!.filter((j) => !a.jobs.includes(j)).map((j) => JOB_NAMES[j].toLowerCase()).join(", ")})*` : "";
  return (typeof v === "string" ? v[0].toUpperCase() + v.slice(1) : "As written") + moved;
};

// How often each activity is one of the choices a session is built from, per band.
const offered = new Map<string, Set<Band>>();
for (const band of BANDS)
  for (const shape of Object.keys(SHAPES) as ShapeId[])
    for (const length of [30, 45, 60, 90] as const)
      for (const topicType of ["method", "language", "judgement", "knowledge"] as const)
        for (const printed of [true, false])
          for (const noVideo of [true, false]) {
            const plan = planSession(shape, length, { topicType, printed, noVideo, level: LEVEL_FOR[band] });
            for (const s of plan.filter((x) => x.menu))
              s.menu!.slice(0, s.swap ? 3 : 1).forEach((m) => (offered.get(m.id) ?? offered.set(m.id, new Set()).get(m.id)!).add(band));
          }

const out: string[] = [];
out.push(
  "# The activity map: every activity, by learner level",
  "",
  "Written by `bun scripts/activity-map.ts` from the activity bank. Do not edit by hand: change the",
  "activity in `supabase/functions/_shared/activityBank.ts` and run it again.",
  "",
  "## How to read it",
  "",
  "- **As written** means the activity is offered to that level exactly as the bank describes it.",
  "- **Words in a cell** are how it is done with those learners. Create gives the AI those words.",
  "- **—** means Create does not offer it to that level.",
  "- **Seen in a real lesson** says where it has been used in a lesson built for a real class",
  "  (`WWW.md`). A blank means it has not been used in one yet.",
  "",
  "## How sure is this?",
  "",
  "Three kinds of evidence, in order of strength:",
  "",
  "1. **The written rules** from real lessons (`WAYS-OF-WORKING.md` and the lesson-agent checklist):",
  "   Pre-Entry, nobody has to read to take part and every screen is a picture or one to three words;",
  "   Entry 1 to 3, lines of six words at most, three options at most, cards of two short sentences at",
  "   most; drawing counts as writing. Every Entry and Pre-Entry cell follows these.",
  "2. **What was built for real classes**: 30 lessons in `WWW.md` and 64 in the library (22 with a level).",
  "   The last column comes from these.",
  "3. **What happened in the room**: only ONE lesson has feedback from the tutor after teaching",
  "   (Hair, Skin and pH, Level 1). So \"seen\" means built and reviewed, not proven with learners.",
  "",
  "Nothing in the lessons says an activity was childish or too easy for a higher level, so nothing is",
  "taken away from Level 2 and 3 except three speaking games only ever used at Entry.",
  "",
);
for (const [title, jobs] of SECTIONS) {
  // Each activity sits once, under the first moment it is used at.
  const rows = BANK.filter((a) => jobs.includes(a.jobs[0]));
  if (!rows.length) continue;
  out.push(`## ${title}`, "", `| Activity | ${BANDS.map((b) => BAND_NAMES[b]).join(" | ")} | Seen in a real lesson |`, `|---|${BANDS.map(() => "---").join("|")}|---|`);
  for (const a of rows) {
    const also = a.jobs.length > 1 ? `<br>*also: ${a.jobs.slice(1).map((j) => JOB_NAMES[j].toLowerCase()).join(", ")}*` : "";
    const paper = a.print ? "<br>*printed*" : "";
    out.push(`| **${a.name}**${also}${paper} | ${BANDS.map((b) => cell(a, b)).join(" | ")} | ${a.seen ?? ""} |`);
  }
  out.push("");
}

const count = (b: Band) => BANK.filter((a) => a.at?.[b] !== false).length;
out.push(
  "## How many activities each level can be given",
  "",
  `| ${BANDS.map((b) => BAND_NAMES[b]).join(" | ")} |`,
  `|${BANDS.map(() => "---").join("|")}|`,
  `| ${BANDS.map((b) => `${count(b)} of ${BANK.length}`).join(" | ")} |`,
  "",
  "## Activities that are never one of the first choices",
  "",
  "A session is built from the first three activities on each step's list (one, on the single-choice",
  "steps). These are on lists but never in those places, at any level, so they are only used when the",
  "AI decides they fit the topic better:",
  "",
  ...BANK.filter((a) => !offered.has(a.id)).map((a) => `- ${a.name}`),
  "",
  "## What the app has that Create does not use",
  "",
  "| In the app | Why Create leaves it out |",
  "|---|---|",
  "| Picture slides (one picture per word or item) | 33 to 39% of the steps in real Pre-Entry and Entry lessons. Create cannot make a set of teaching pictures; it finds at most six stock photos. |",
  "| Wordwall games (matching, group sort, unjumble) and other embedded pages | 8 to 14% of the steps in real Pre-Entry and Entry lessons. They are made by hand on another site, so the AI cannot make one. |",
  "| Spot the hazard, spot the difference | The circles are placed on the photo by hand. |",
  "| Rotation timer (tables as stations) | Room only; it does not run on tablets. |",
  "| Team quiz (Questions & Answers) | Not in the bank yet. |",
  "",
  "## Planned and not built",
  "",
  "The audit (\"DLP V2 Activity Types\", `docs/create-handover.md` section 10) lists five new activities:",
  "closest answer wins, drag and drop matching and categorising, ranking and sorting, a pairs game, and",
  "anagrams. None is built. Until they are, Create does matching, sorting and ranking on paper only,",
  "and a session with nothing printed has no hands-on matching at all.",
  "",
);
writeFileSync("docs/lessons/ACTIVITY-MAP.md", out.join("\n"));
console.log(`docs/lessons/ACTIVITY-MAP.md: ${BANK.length} activities`);
