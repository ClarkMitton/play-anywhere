import { test } from "node:test";
import assert from "node:assert/strict";
import {
  BANK,
  checkShapedSession,
  planSession,
  SHAPES,
  SWAPS_PER_STEP,
  TOPIC_TYPES,
  type PlannedStep,
  type ShapeId,
  type SessionLength,
  type TopicFlags,
} from "./shapedSession";

const CLIP = "https://www.youtube.com/watch?v=abcdefghijk&start=30&end=150";
const SHAPE_IDS = Object.keys(SHAPES) as ShapeId[];
const LENGTHS: SessionLength[] = [30, 45, 60, 90];
const INTERACTIVE = ["word_cloud", "padlet", "wheel_spinner", "quiz_buzzer", "whiteboard"];

const slide = (title: string, extra: Record<string, unknown> = {}) => ({
  type: "designed_slide",
  layout: "question",
  look: "clean",
  title,
  ...extra,
});

/** The screen a good model would write for an activity of this type. */
function screenFor(type: string, label: string): Record<string, unknown> {
  if (type === "word_cloud") return { type, prompt: label };
  if (type === "padlet") return { type, question: label };
  if (type === "whiteboard") return { type, title: label };
  if (type === "wheel_spinner") return { type, prompt: label, items: ["one", "two", "three"] };
  if (type === "quiz_buzzer")
    return { type, questions: ["q1", "q2", "q3", "q4", "q5"], answers: ["a1", "a2", "a3", "a4", "a5"] };
  return slide(label, { timer_secs: 180 });
}

const FIXED: Record<string, Record<string, unknown>> = {
  L2: { type: "designed_slide", layout: "steps", title: "By the end you can", points: ["Identify a", "Explain b", "Judge c"] },
  L3: { type: "voting", question: "Which is safest?", options: ["A", "B", "C"] },
  D3: { type: "multiple_choice", text: "Which is safest?", options: ["A", "B", "C"], correct: 1 },
  E4: {
    type: "question_round",
    questions: [
      { type: "true_or_false", text: "One?", correct_tf: true },
      { type: "multiple_choice", text: "Two?", options: ["x", "y"], correct: 0 },
      { type: "true_or_false", text: "Three?", correct_tf: false },
      { type: "multiple_choice", text: "Four?", options: ["x", "y"], correct: 1 },
      { type: "true_or_false", text: "Five?", correct_tf: true },
    ],
  },
};

type Slot = Record<string, unknown> & { step: string };

/** What a good model would write: menus respected, nothing repeated, two swaps each, printables listed. */
function goodSession(plan: PlannedStep[], flags: TopicFlags = {}) {
  const usedTypes = new Set<string>();
  const usedIds = new Set<string>();
  const printables: Record<string, unknown>[] = [];
  const slots: Slot[] = plan.map((p) => {
    const note = { teacher_says: "Say this.", watch_for: "At their seats. Technique: think, pair, share." };
    if (p.fixed) {
      const screen = FIXED[p.id] ?? slide(p.label, { timer_secs: 120 });
      return { step: p.id, name: p.label, lead_phase: p.phase, kind: p.fixed.kind, host: screen, screen1: screen, screen2: screen, ...note };
    }
    const menu = p.menu!;
    const pick =
      menu.find((m) => !usedIds.has(m.id) && !(INTERACTIVE.includes(m.type) && usedTypes.has(m.type))) ?? menu[0];
    usedIds.add(pick.id);
    if (INTERACTIVE.includes(pick.type)) usedTypes.add(pick.type);
    const screen = screenFor(pick.type, `${p.label}: ${pick.name}`);
    const host = pick.hostType === "youtube" ? { type: "youtube", url: CLIP } : screen;
    if (pick.printed)
      printables.push({ step: p.id, activity: pick.id, piece: pick.print, title: pick.name, per: "pair", items: Array.from({ length: 12 }, (_, i) => `💡 Item ${i + 1}`) });
    const slot: Slot = { step: p.id, activity: pick.id, name: pick.name, lead_phase: p.phase, kind: pick.kind, host, screen1: screen, screen2: screen, ...note };
    if (p.swap) {
      slot.alternatives = menu
        .filter((m) => m.id !== pick.id)
        .slice(0, SWAPS_PER_STEP)
        .map((m) => {
          const s = screenFor(m.type, `${p.label}: ${m.name} (swap)`);
          const h = m.hostType === "youtube" ? { type: "youtube", url: CLIP } : s;
          return { activity: m.id, name: m.name, kind: m.kind, host: h, screen1: s, screen2: s, teacher_says: "Say that.", watch_for: "Watch." };
        });
    }
    return slot;
  });
  return {
    lesson: { title: "Fire safety at work", description: "Test", level: "Level 1" },
    aims: ["Identify a", "Explain b", "Judge c"],
    teaching_notes: { rationale: "Because.", verify_before_teaching: [] },
    printables: flags.printed === false ? [] : printables,
    slots,
  };
}
const at = (s: { slots: Slot[] }, id: string) => s.slots.find((x) => x.step === id)!;

test("every shape, length and topic type adds up, in LEAD order, with three choices on every swap step", () => {
  const order = ["Launch", "Establish", "Apply", "Demonstrate"];
  for (const shape of SHAPE_IDS)
    for (const length of LENGTHS)
      for (const topicType of TOPIC_TYPES)
        for (const printed of [true, false]) {
          const label = `${shape} ${length} ${topicType} printed=${printed}`;
          const plan = planSession(shape, length, { topicType, printed });
          assert.equal(plan.reduce((n, s) => n + s.mins, 0), length, label);
          assert.ok(plan.every((s) => s.mins >= 2), `${label}: a step under 2 minutes`);
          const ranks = plan.map((s) => order.indexOf(s.phase));
          assert.deepEqual(ranks, [...ranks].sort((a, b) => a - b), `${label}: phases go backwards`);
          for (const s of plan.filter((x) => x.swap))
            assert.ok((s.menu?.length ?? 0) >= 1 + SWAPS_PER_STEP, `${label}: ${s.id} has fewer than three to choose from`);
          for (const id of ["L1", "A1", "D1"])
            assert.ok(plan.find((s) => s.id === id)?.swap, `${label}: ${id} is not a swap step`);
          for (const s of plan.filter((x) => !x.fixed)) assert.ok(s.menu?.length, `${label}: ${s.id} has no menu`);
        }
});

test("lengths keep and drop the right steps", () => {
  const ids = (l: SessionLength) =>
    planSession("talk", l)
      .map((s) => s.id)
      .join(" ");
  assert.equal(ids(60), "L1 L2 L3 E1 E2 E3 E4 A1 A2 A3 D1 D2 D3 D4");
  assert.equal(ids(45), "L1 L2 L3 E1 E2 E3 A1 A3 D1 D2 D3 D4");
  assert.equal(ids(30), "L1 L2 L3 E1 E2 E3 A1 D1 D2 D3 D4");
  assert.equal(ids(90), "L1 L2 L3 E1 E2 E3 E4 BREAK A1 A2 A3 A4 D1 D2 D3 D4");
  assert.deepEqual(
    planSession("talk", 60)
      .filter((s) => s.optional)
      .map((s) => s.id),
    ["E4", "A2"],
  );
});

test("the menus change with the topic and the shape, so subjects stop getting the same session", () => {
  const first = (shape: ShapeId, topicType: TopicFlags["topicType"], step: string, extra: TopicFlags = {}) =>
    planSession(shape, 60, { topicType, ...extra }).find((s) => s.id === step)!.menu![0].id;
  assert.notEqual(first("make", "method", "A1"), first("make", "judgement", "A1"));
  assert.equal(first("talk", "language", "E1", { noVideo: true }), "model_dialogue");
  assert.equal(first("make", "method", "E1", { noVideo: true }), "worked_example");
  assert.equal(first("race", "knowledge", "A3"), "team_huddle");
  assert.notEqual(first("talk", "judgement", "A3"), "team_huddle");
});

test("no clip, no printing and nothing to argue each change the menus", () => {
  const noClip = planSession("make", 60, { noVideo: true }).find((s) => s.id === "E1")!;
  assert.ok(!noClip.menu!.some((m) => m.id === "watch_with_task"));
  assert.equal(planSession("make", 60, {}).find((s) => s.id === "E1")!.menu![0].id, "watch_with_task");
  for (const s of planSession("talk", 60, { topicType: "judgement", printed: false }).filter((x) => x.menu)) {
    for (const m of s.menu!) {
      const a = BANK.find((b) => b.id === m.id)!;
      assert.ok(!a.print || a.paperless, `${m.id} needs printing but is offered with nothing printed`);
      assert.equal(m.printed, false);
      if (a.print) assert.match(m.what, /NOTHING IS PRINTED/);
    }
  }
  const facts = planSession("talk", 60, { topicType: "judgement", nothingToArgue: true }).find((s) => s.id === "A3")!;
  assert.equal(facts.menu![0].id, "spot_the_mistake");
  assert.ok(!facts.menu!.some((m) => m.id === "take_a_side"));
});

test("a correct session passes, in every shape and topic type", () => {
  for (const shape of SHAPE_IDS)
    for (const topicType of TOPIC_TYPES) {
      const flags = { topicType, printed: true };
      const plan = planSession(shape, 60, flags);
      const r = checkShapedSession(goodSession(plan, flags), plan, { videos: [CLIP], flags });
      assert.deepEqual(r.problems, [], `${shape} ${topicType}: ${r.problems.join("; ")}`);
      assert.ok(r.draft, `${shape} ${topicType}: did not validate`);
      assert.equal(r.stats.swapsReady, r.stats.swaps * SWAPS_PER_STEP);
      for (const m of r.meta.filter((x) => plan.find((p) => p.id === x.step)?.swap)) assert.equal(m.alts.length, SWAPS_PER_STEP);
    }
});

test("an activity not on the menu, or not done as it says, is caught", () => {
  const plan = planSession("talk", 60, { topicType: "judgement" });
  const s = goodSession(plan);
  at(s, "A1").activity = "invented_thing";
  const a3 = at(s, "A3");
  a3.host = a3.screen1 = a3.screen2 = { type: "word_cloud", prompt: "Hm" };
  const problems = checkShapedSession(s, plan, { videos: [CLIP] }).problems.join("\n");
  assert.match(problems, /A1: activity "invented_thing" is not on this step's menu/);
  assert.match(problems, /A3: \w+ should show a designed_slide on the learner screens, not word_cloud/);
});

test("missing or repeated swaps are caught", () => {
  const plan = planSession("make", 60, { topicType: "judgement" });
  const s = goodSession(plan);
  const a1 = at(s, "A1") as Slot & { alternatives: unknown[] };
  a1.alternatives = a1.alternatives.slice(0, 1);
  const d1 = at(s, "D1") as Slot & { alternatives: { activity: string }[] };
  d1.alternatives[0].activity = String(d1.activity);
  const problems = checkShapedSession(s, plan, { videos: [CLIP] }).problems.join("\n");
  assert.match(problems, /A1: 1 of 2 swaps ready/);
  assert.match(problems, /D1: the swaps repeat an activity/);
});

test("the same activity in two slots is caught", () => {
  const plan = planSession("talk", 90, { topicType: "judgement" });
  const s = goodSession(plan);
  const a2 = at(s, "A2");
  Object.assign(at(s, "A4"), { activity: a2.activity, host: a2.host, screen1: a2.screen1, screen2: a2.screen2 });
  assert.ok(checkShapedSession(s, plan, { videos: [CLIP] }).problems.some((p) => p.includes(`${a2.activity} is used in 2 slots`)));
});

test("printed resources: listed when printing, none when not", () => {
  const flags = { topicType: "judgement" as const, printed: true };
  const plan = planSession("make", 60, flags);
  const s = goodSession(plan, flags);
  assert.ok(s.printables.length, "the sample session uses a printed activity");
  const gone = (s.printables[0] as { step: string }).step;
  s.printables = s.printables.filter((p) => (p as { step: string }).step !== gone);
  assert.ok(checkShapedSession(s, plan, { videos: [CLIP], flags }).problems.some((p) => p.includes("has no printed resource listed")));

  const off = { topicType: "judgement" as const, printed: false };
  const plan2 = planSession("make", 60, off);
  const s2 = goodSession(plan2, off);
  s2.printables = [{ title: "Cards" }];
  assert.ok(checkShapedSession(s2, plan2, { videos: [CLIP], flags: off }).problems.some((p) => p.includes("nothing is printed")));
});

test("an invented clip is caught, and so is a clip when there were none", () => {
  const plan = planSession("race", 60);
  const invented = checkShapedSession(goodSession(plan), plan, { videos: ["https://youtu.be/zzzzzzzzzzz"] });
  assert.ok(invented.problems.some((p) => p.includes("did not find")));
  const noClip = planSession("race", 60, { noVideo: true });
  const s = goodSession(noClip);
  at(s, "E1").host = { type: "youtube", url: CLIP };
  assert.ok(checkShapedSession(s, noClip, { videos: [], flags: { noVideo: true } }).problems.some((p) => p.includes("did not find")));
});

test("a revealed answer is caught", () => {
  const plan = planSession("talk", 60);
  const s = goodSession(plan);
  at(s, "E4").host = slide("The answers are A and B");
  assert.ok(
    checkShapedSession(s, plan, { videos: [CLIP] }).problems.some((p) =>
      p.includes("E4: learners answer a question_round but the big screen shows a designed_slide"),
    ),
  );
});

test("a quiz with fewer than 5 questions is caught", () => {
  const plan = planSession("talk", 60);
  const s = goodSession(plan);
  const e4 = at(s, "E4");
  e4.host = e4.screen1 = e4.screen2 = { type: "question_round", questions: [{ type: "true_or_false", text: "Only one?", correct_tf: true }] };
  const problems = checkShapedSession(s, plan, { videos: [CLIP] }).problems;
  assert.ok(problems.includes("E4: a quiz needs at least 5 questions (has 1)"), problems.join("\n"));
  assert.equal(problems.filter((p) => p.includes("at least 5 questions")).length, 1);
});

test("the closing question: one question with its answer, as a round or on its own, not held to the quiz rules", () => {
  const plan = planSession("make", 60);
  const s = goodSession(plan);
  const d3 = at(s, "D3");
  d3.screen1 = d3.screen2 = d3.host = {
    type: "question_round",
    questions: [{ type: "multiple_choice", text: "Which is safest?", options: ["A", "B", "C"], correct: 1 }],
  };
  assert.deepEqual(checkShapedSession(s, plan, { videos: [CLIP] }).problems, []);
  d3.screen1 = d3.screen2 = d3.host = { type: "multiple_choice", text: "Which is safest?", options: ["A", "B", "C"] };
  assert.ok(
    checkShapedSession(s, plan, { videos: [CLIP] }).problems.includes("D3 should be one multiple choice question with its answer set"),
  );
});

test("small slips are tidied, not failed", () => {
  const plan = planSession("race", 60);
  const s = goodSession(plan);
  const d3 = at(s, "D3");
  d3.screen1 = d3.screen2 = d3.host = {
    type: "question_round",
    questions: [
      { type: "multiple_choice", text: "Something else?", options: ["x", "y"], correct: 0 },
      { type: "multiple_choice", question: "Which is safest?", options: ["A", "B", "C"], correct: 1 },
    ],
  };
  at(s, "E2").screen2 = slide("Something else");
  const r = checkShapedSession(s, plan, { videos: [CLIP] });
  assert.deepEqual(r.problems, []);
  assert.ok(r.notes.some((n) => n.includes("kept the one closing question (it had 2)")));
  assert.ok(r.notes.some((n) => n.includes('moved to "text"')));
  assert.ok(r.notes.some((n) => n.includes("E2: screen2 made the same")));
});

test("low reading level catches long titles and four options", () => {
  const plan = planSession("talk", 45);
  const s = goodSession(plan);
  const l3 = at(s, "L3");
  l3.screen1 = l3.screen2 = l3.host = { type: "voting", question: "Which?", options: ["A", "B", "C", "D"] };
  const e3 = at(s, "E3");
  e3.screen1 = e3.screen2 = e3.host = slide("These are the three most important ideas you need today");
  const problems = checkShapedSession(s, plan, { videos: [CLIP], flags: { lowReading: true } }).problems.join("\n");
  assert.match(problems, /more than three options/);
  assert.match(problems, /too long for the level/);
});

test("the bank: every activity is complete and every job has enough to choose from", () => {
  const ids = new Set<string>();
  for (const a of BANK) {
    assert.ok(!ids.has(a.id), `${a.id} twice`);
    ids.add(a.id);
    assert.ok(a.what.length > 40, `${a.id}: says too little`);
    assert.ok(a.topics.length, `${a.id}: suits no topic`);
  }
  for (const job of ["starter", "main", "second", "hard", "make"])
    assert.ok(BANK.filter((a) => a.jobs.includes(job as never)).length >= 5, `${job}: fewer than five activities`);
});

test("the second task offers different choices from the main task, and Head to head keeps its games on judgement topics", () => {
  for (const shape of SHAPE_IDS)
    for (const topicType of TOPIC_TYPES) {
      const plan = planSession(shape, 60, { topicType });
      const three = (id: string) => plan.find((s) => s.id === id)!.menu!.slice(0, 3).map((m) => m.id);
      const shared = three("A1").filter((id) => three("A2").includes(id));
      assert.equal(shared.length, 0, `${shape} ${topicType}: A1 and A2 both offer ${shared.join(", ")}`);
    }
  const race = planSession("race", 60, { topicType: "judgement" });
  const games = ["buzzer_round", "card_match_race", "spot_the_fakes", "team_whiteboard"];
  const offered = race.filter((s) => s.id === "A1" || s.id === "A2").flatMap((s) => s.menu!.slice(0, 3).map((m) => m.id));
  assert.ok(offered.filter((id) => games.includes(id)).length >= 3, offered.join(", "));
  for (const topicType of TOPIC_TYPES)
    assert.ok(planSession("make", 60, { topicType, noVideo: true }).find((s) => s.id === "E1")!.menu!.length >= 2, topicType);
});
