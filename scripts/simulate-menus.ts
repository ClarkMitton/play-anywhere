// Pretend sessions with no AI (Clark, 9 Dec 2026): "could you do some 'pretend'
// ones, lots of different courses, levels and types of lesson, and rate them".
//
// What this can and cannot test. Create's choice of activities is code, not AI:
// planSession (sessionShapes.ts) gives every step a menu from the bank by mode,
// topic type, level, length and flags, and the AI picks from that menu. So this
// script runs the real planSession over many realistic courses, plays the AI by
// picking from each menu (seeded, from the top four, never the same activity
// twice in a session), and rates each pretend session against the rules that
// can be checked without writing any slides. It does NOT test what the model
// writes, nor whether its photos are found; the live shapes test does that.
//
//   bun scripts/simulate-menus.ts            prints the report
//   bun scripts/simulate-menus.ts --write    also writes docs/lessons/SIMULATION.md

import { writeFileSync } from "node:fs";
import { BANK, planSession, SHAPES, type PlannedStep, type ShapeId, type TopicFlags, type SessionLength } from "../src/lib/shapedSession";
import { bandOf, BAND_NAMES, isSoloGame } from "../supabase/functions/_shared/activityBank";
import { photoRange } from "../supabase/functions/_shared/sessionShapes";

const GAMES = new Set(["closest_number", "match_sort", "rank_order", "pairs_game", "anagram"]);
const EXAM = ["exam_question", "exam_questions"];
const CONVERSATION_WORK = ["role_play", "observed_practice", "ask_three", "dialogue_make"];

type Course = { name: string; level: string; length: SessionLength; flags: TopicFlags };
const c = (name: string, level: string, length: SessionLength, flags: TopicFlags): Course => ({ name, level, length, flags: { ...flags, level } });

const COURSES: Course[] = [
  c("Greetings and names (ESOL)", "ESOL Pre-Entry", 45, { topicType: "language", esol: true, lowReading: true, conversation: true, assessment: "practical" }),
  c("Washing hands", "Pre-Entry", 30, { topicType: "method", lowReading: true, safetyCritical: true, assessment: "practical" }),
  c("Ordering food in a café (ESOL)", "ESOL Entry 1", 60, { topicType: "language", esol: true, lowReading: true, conversation: true, assessment: "practical" }),
  c("Counting money", "Entry 1", 45, { topicType: "method", lowReading: true, nothingToArgue: true, assessment: "practical" }),
  c("Asking for a GP appointment (ESOL)", "ESOL Entry 2", 60, { topicType: "language", esol: true, lowReading: true, conversation: true, assessment: "practical" }),
  c("Making a complaint politely (ESOL)", "ESOL Level 1", 60, { topicType: "language", esol: true, conversation: true, assessment: "mixed" }),
  c("Adding and subtracting fractions", "Entry 2", 60, { topicType: "method", lowReading: true, nothingToArgue: true, assessment: "exam" }),
  c("Writing a CV", "Entry 3", 90, { topicType: "method", lowReading: true, assessment: "practical" }),
  c("Fire safety at work", "Entry 3", 45, { topicType: "knowledge", lowReading: true, safetyCritical: true, assessment: "practical" }),
  c("Food hygiene: cross-contamination", "Level 1", 60, { topicType: "knowledge", safetyCritical: true, assessment: "mixed" }),
  c("Mixing mortar ratios", "Level 1", 60, { topicType: "method", nothingToArgue: true, assessment: "practical" }),
  c("Percentages", "Level 1", 45, { topicType: "method", nothingToArgue: true, assessment: "exam" }),
  c("Online safety and passwords", "Level 1", 30, { topicType: "knowledge", assessment: "mixed" }),
  c("British values", "Level 1", 60, { topicType: "judgement", sensitive: true, opinion: true, assessment: "mixed" }),
  c("Dealing with a customer complaint", "Level 2", 60, { topicType: "judgement", conversation: true, assessment: "mixed" }),
  c("Hair colour consultation", "Level 2", 90, { topicType: "judgement", conversation: true, assessment: "practical" }),
  c("Safeguarding and Prevent", "Level 2", 60, { topicType: "judgement", sensitive: true, assessment: "mixed" }),
  c("Photosynthesis", "Level 2", 60, { topicType: "knowledge", assessment: "exam" }),
  c("Should social media be banned for under 16s?", "Level 2", 45, { topicType: "judgement", opinion: true, assessment: "mixed" }),
  c("Dignity in health and social care", "Level 2", 90, { topicType: "judgement", sensitive: true, assessment: "mixed" }),
  c("The marketing mix", "Level 3", 60, { topicType: "knowledge", assessment: "exam" }),
  c("Safe isolation of electrical circuits", "Level 3", 90, { topicType: "method", safetyCritical: true, assessment: "practical" }),
  c("Causes of the First World War", "Level 3", 60, { topicType: "knowledge", assessment: "exam" }),
];

// A small seeded random so a run can be repeated.
function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

type Pick = { step: PlannedStep; id: string; name: string; kind: string; type: string; hostType?: string };

/** Play the AI: from each step's menu pick one of the top four, never the same activity twice. */
function pretend(plan: PlannedStep[], rand: () => number): Pick[] {
  const used = new Set<string>();
  const picks: Pick[] = plan.map((step) => {
    if (step.fixed) return { step, id: `fixed:${step.id}`, name: step.label, kind: step.fixed.kind, type: "fixed" };
    const menu = (step.menu ?? []).filter((m) => !used.has(m.id));
    const top = menu.slice(0, 4);
    const m = top[Math.floor(rand() * top.length)] ?? step.menu![0];
    used.add(m.id);
    return { step, id: m.id, name: m.name, kind: m.kind, type: m.type, hostType: m.hostType };
  });
  // Rule 10, as tidyPlan puts it right: no game chosen, the game step gets its game.
  if (!picks.some((p) => isSoloGame(p.id))) {
    const i = picks.findIndex((p) => p.step.game);
    if (i >= 0) {
      const g = picks[i].step.menu![0];
      picks[i] = { step: picks[i].step, id: g.id, name: g.name, kind: g.kind, type: g.type, hostType: g.hostType };
    }
  }
  return picks;
}

type Rating = { score: number; problems: string[]; games: string[]; video: boolean; awayPct: number; printed: number; designed: number; photoMin: number };

function rate(course: Course, shape: ShapeId, plan: PlannedStep[], picks: Pick[]): Rating {
  const problems: string[] = [];
  let score = 10;
  const flags = course.flags;
  const band = bandOf(course.level);
  const total = plan.reduce((n, p) => n + p.mins, 0);
  const ids = picks.map((p) => p.id).filter((i) => !i.startsWith("fixed:"));
  const minus = (n: number, why: string) => { score -= n; problems.push(why); };

  const dupes = ids.filter((id, i) => ids.indexOf(id) !== i);
  if (dupes.length) minus(2, `repeats ${[...new Set(dupes)].join(", ")}`);
  if (new Set(ids).size < Math.min(8, ids.length)) minus(1, "few different activities");

  const away = picks.reduce((n, p) => n + (p.kind === "talk" || p.kind === "paper" ? p.step.mins : 0), 0);
  const awayPct = total ? Math.round((away / total) * 100) : 0;
  if (awayPct < 30) minus(2, `only ${awayPct}% talk or paper`);

  const video = picks.some((p) => p.kind === "video" || p.hostType === "youtube");
  if (!video) minus(1, "no video step although a clip was found");

  const exam = picks.some((p) => EXAM.includes(p.id));
  if (flags.assessment === "practical" && exam) minus(3, "exam-style questions on a practical course");
  if (flags.assessment === "exam" && (band === "l1" || band === "l23") && !exam) minus(1, "no exam-style practice on an examined course");

  if (flags.conversation) {
    const a1 = picks.find((p) => p.step.id === "A1");
    const talks = picks.filter((p) => CONVERSATION_WORK.includes(p.id)).length;
    if (!a1 || !CONVERSATION_WORK.includes(a1.id)) minus(2, "conversation skill but A1 is not practising the conversation");
    else if (talks < 2) minus(1, "conversation skill with only one speaking activity");
  }

  const games = picks.filter((p) => GAMES.has(p.type)).map((p) => p.id);
  if (games.length > 3) minus(1, `${games.length} solo games (too many)`);

  const printedCount = picks.filter((p) => BANK.find((b) => b.id === p.id)?.print && flags.printed !== false).length;
  if (printedCount === 0 && flags.printed !== false) minus(1, "nothing printed although printing is on");
  if (printedCount > 6) minus(1, `${printedCount} printed pieces (too many to prepare)`);

  // Photos: how many big-screen slides can carry one, against what the level asks.
  const designed = picks.filter((p) => (p.hostType ?? p.type) === "designed_slide" || (p.hostType ?? p.type) === "whiteboard" || p.step.fixed?.what?.includes("designed_slide")).length;
  const photoMin = photoRange(band, designed).min;
  if (photoMin > designed) minus(2, `needs ${photoMin} photos but only ${designed} slides can carry one`);
  else if (photoMin > Math.ceil(designed * 0.85)) problems.push(`note: ${photoMin} photos asked of ${designed} slides (nearly every one)`);

  if (shape === "race" && !picks.some((p) => BANK.find((b) => b.id === p.id)?.lean.race === 2 || /race|buzzer|quiz|team/i.test(p.name))) minus(1, "Head to head with nothing competitive");

  return { score: Math.max(0, score), problems, games, video, awayPct, printed: printedCount, designed, photoMin };
}

const SHAPE_IDS = Object.keys(SHAPES) as ShapeId[];
const RUNS = 25;
const lines: string[] = [];
const out = (s = "") => lines.push(s);

let all = 0;
let scoreSum = 0;
const freq = new Map<string, number>();
const problemTally = new Map<string, number>();
const gameSessions: Record<string, { n: number; withGame: number }> = {};
const byShape: Record<string, number[]> = {};
const byBand: Record<string, number[]> = {};
const worst: { label: string; score: number; problems: string[] }[] = [];
const tableRows: string[] = [];

for (const course of COURSES) {
  for (const shape of SHAPE_IDS) {
    const plan = planSession(shape, course.length, course.flags);
    const scores: number[] = [];
    let withGame = 0;
    let video = 0;
    let away = 0;
    let rep: Rating | null = null;
    for (let i = 0; i < RUNS; i++) {
      const picks = pretend(plan, rng(i * 7919 + course.name.length * 31 + SHAPE_IDS.indexOf(shape)));
      const r = rate(course, shape, plan, picks);
      scores.push(r.score);
      if (r.games.length) withGame++;
      if (r.video) video++;
      away += r.awayPct;
      rep = rep ?? r;
      for (const p of r.problems.filter((x) => !x.startsWith("note:"))) problemTally.set(p.replace(/\d+/g, "N"), (problemTally.get(p.replace(/\d+/g, "N")) ?? 0) + 1);
      for (const pk of picks) if (!pk.id.startsWith("fixed:")) freq.set(pk.id, (freq.get(pk.id) ?? 0) + 1);
      all++;
      scoreSum += r.score;
      (byShape[shape] ??= []).push(r.score);
      (byBand[BAND_NAMES[bandOf(course.level)]] ??= []).push(r.score);
      if (r.score <= 6) worst.push({ label: `${course.name} · ${SHAPES[shape].name}`, score: r.score, problems: r.problems });
    }
    const mean = scores.reduce((a, b) => a + b, 0) / RUNS;
    const key = BAND_NAMES[bandOf(course.level)];
    gameSessions[key] ??= { n: 0, withGame: 0 };
    gameSessions[key].n += RUNS;
    gameSessions[key].withGame += withGame;
    tableRows.push(
      `| ${course.name} | ${course.level} | ${course.length} | ${SHAPES[shape].name} | ${mean.toFixed(1)} | ${Math.round((withGame / RUNS) * 100)}% | ${Math.round((video / RUNS) * 100)}% | ${Math.round(away / RUNS)}% | ${rep!.designed} / ${rep!.photoMin} |`,
    );
  }
}

const avg = (xs: number[]) => (xs.reduce((a, b) => a + b, 0) / xs.length).toFixed(1);

out("# Pretend sessions (no AI)");
out();
out(`Run ${new Date().toISOString().slice(0, 10)} by scripts/simulate-menus.ts: ${COURSES.length} courses × ${SHAPE_IDS.length} modes × ${RUNS} pretend AI picks = ${all} sessions.`);
out();
out("**What this tests:** the real menus Create gives the AI (planSession over the activity bank), by mode, level, topic type, length and flags, with a pretend AI picking from each menu. **What it does not test:** what the model writes on the slides, whether its photos are found, or whether it picks well. The live shapes test does those.");
out();
out(`Overall mean rating: **${(scoreSum / all).toFixed(2)} / 10**.`);
out();
out("## By mode and level");
out();
out("| Mode | Mean |");
out("|---|---|");
for (const s of SHAPE_IDS) out(`| ${SHAPES[s].name} | ${avg(byShape[s])} |`);
out();
out("| Level | Mean | Sessions with a solo game |");
out("|---|---|---|");
for (const b of Object.keys(byBand)) out(`| ${b} | ${avg(byBand[b])} | ${Math.round((gameSessions[b].withGame / gameSessions[b].n) * 100)}% |`);
out();
out("## Most common problems");
out();
for (const [p, n] of [...problemTally.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10)) out(`- ${p}: ${n} of ${all} sessions (${Math.round((n / all) * 100)}%)`);
out();
out("## Which activities get picked");
out();
const used = BANK.map((b) => ({ id: b.id, name: b.name, n: freq.get(b.id) ?? 0 }));
const never = used.filter((u) => u.n === 0);
out(`${used.length - never.length} of ${used.length} bank activities were picked at least once.`);
out();
out(`Most picked: ${[...used].sort((a, b) => b.n - a.n).slice(0, 8).map((u) => `${u.name} (${u.n})`).join(", ")}.`);
out();
out(`Never picked in any session (${never.length}): ${never.map((u) => u.name).join(", ") || "none"}.`);
out();
const gamesIds = ["closest_guess", "match_up", "sort_screen", "sort_first", "order_steps", "rank_priorities", "word_pairs", "unscramble", "match_check", "key_word_check"];
out(`The ten solo-game activities: ${gamesIds.map((g) => `${BANK.find((b) => b.id === g)?.name} (${freq.get(g) ?? 0})`).join(", ")}.`);
out();
out("## Every course and mode");
out();
out("Games = share of the 25 pretend sessions with at least one solo game. Video = share with a video step (a clip was assumed found). Away = mean share of the time on talk or paper (the rule wants at least 30%). Slides / photos = big-screen slides that can carry a photo, against the photos the level asks for (rule 7).");
out();
out("| Course | Level | Min | Mode | Rating | Games | Video | Away | Slides / photos |");
out("|---|---|---|---|---|---|---|---|---|");
for (const r of tableRows) out(r);
out();
out("## The weakest pretend sessions (6 or less)");
out();
const seen = new Set<string>();
for (const w of worst.sort((a, b) => a.score - b.score)) {
  if (seen.has(w.label) || seen.size >= 15) continue;
  seen.add(w.label);
  out(`- ${w.label}: ${w.score}/10, ${w.problems.join("; ")}`);
}
if (!seen.size) out("None.");

const text = lines.join("\n");
console.log(text);
if (process.argv.includes("--write")) writeFileSync("docs/lessons/SIMULATION.md", text + "\n");
