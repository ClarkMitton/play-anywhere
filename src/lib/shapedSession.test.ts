import { test } from "node:test";
import assert from "node:assert/strict";
import { photoRange } from "../../supabase/functions/_shared/sessionShapes";
import {
  BANK,
  checkShapedSession,
  planSession,
  SHAPES,
  SWAPS_PER_STEP,
  TOPIC_TYPES,
  tidyCreated,
  type PlannedStep,
  type ShapeId,
  type SessionLength,
  type TopicFlags,
} from "./shapedSession";

const CLIP = "https://www.youtube.com/watch?v=abcdefghijk&start=30&end=150";
const SHAPE_IDS = Object.keys(SHAPES) as ShapeId[];
const LENGTHS: SessionLength[] = [30, 45, 60, 90];
const INTERACTIVE = ["word_cloud", "padlet", "wheel_spinner", "quiz_buzzer", "whiteboard", "match_sort", "rank_order", "closest_number", "pairs_game", "anagram"];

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
    return { type, questions: Array.from({ length: 12 }, (_, i) => `q${i + 1}`), answers: Array.from({ length: 12 }, (_, i) => `a${i + 1}`) };
  if (type === "match_sort")
    return { type, mode: "match", title: label, pairs: Array.from({ length: 6 }, (_, i) => ({ left: { text: `term ${i + 1}` }, right: { text: `meaning ${i + 1}` } })) };
  if (type === "rank_order") return { type, title: label, items: ["first", "second", "third", "fourth", "fifth"].map((text) => ({ text })) };
  if (type === "closest_number") return { type, title: label, question: "How many?", answer: 42, unit: "minutes" };
  if (type === "pairs_game") return { type, title: label, pairs: Array.from({ length: 6 }, (_, i) => ({ a: { text: `word ${i + 1}` }, b: { text: `meaning ${i + 1}` } })) };
  if (type === "anagram") return { type, title: label, words: ["kettle", "fridge", "probe", "gloves", "apron"].map((word) => ({ word, clue1: `a ${word}` })) };
  return slide(label, { timer_secs: 180 });
}

/** The learner side of a designed slide: its own job (rule 6). */
const ownJob = (c: Record<string, unknown>) =>
  c.type === "designed_slide" ? { ...c, text: "Tell your partner what you would do.", timer_secs: undefined } : c;

const FIXED: Record<string, Record<string, unknown>> = {
  L2: {
    type: "designed_slide",
    layout: "split",
    title: "By the end you can",
    points: ["Identify a", "Explain b", "Judge c"],
    image_search: "chef at a busy UK café kitchen",
  },
  E2: slide("Talk about it", { timer_secs: 120, image_search: "chef checking a fridge thermometer" }),
  E3: slide("The key ideas", { timer_secs: 120, image_search: "colour coded chopping boards" }),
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
      // A copy: tests change these, and FIXED is shared by every test.
      const screen = structuredClone(FIXED[p.id] ?? slide(p.label, { timer_secs: 120 }));
      const learnerSide = p.id === "BREAK" ? screen : ownJob(screen);
      return { step: p.id, name: p.label, lead_phase: p.phase, kind: p.fixed.kind, host: screen, screen1: learnerSide, screen2: learnerSide, ...note };
    }
    const menu = p.menu!;
    const pick =
      menu.find((m) => !usedIds.has(m.id) && !(INTERACTIVE.includes(m.type) && usedTypes.has(m.type))) ?? menu[0];
    usedIds.add(pick.id);
    if (INTERACTIVE.includes(pick.type)) usedTypes.add(pick.type);
    const screen = screenFor(pick.type, `${p.label}: ${pick.name}`);
    // A picture activity comes with its photo, as a good model writes it.
    if (["picture_puzzle", "mystery_object", "photo_markup", "real_case"].includes(pick.id)) screen.image_search = `photo for ${pick.name}`;
    const host = pick.hostType === "youtube" ? { type: "youtube", url: CLIP } : screen;
    if (pick.printed)
      printables.push({ step: p.id, activity: pick.id, piece: pick.print, title: pick.name, per: "pair", items: Array.from({ length: 12 }, (_, i) => `💡 Item ${i + 1}`) });
    const learnerSide = ownJob(screen);
    const slot: Slot = { step: p.id, activity: pick.id, name: pick.name, lead_phase: p.phase, kind: pick.kind, host, screen1: learnerSide, screen2: learnerSide, ...note };
    if (p.id === "E1") slot.bring = "a real chopping board";
    if (p.swap) {
      slot.alternatives = menu
        .filter((m) => m.id !== pick.id)
        .slice(0, SWAPS_PER_STEP)
        .map((m) => {
          const s = screenFor(m.type, `${p.label}: ${m.name} (swap)`);
          const h = m.hostType === "youtube" ? { type: "youtube", url: CLIP } : s;
          return { activity: m.id, name: m.name, kind: m.kind, host: h, screen1: ownJob(s), screen2: ownJob(s), teacher_says: "Say that.", watch_for: "Watch." };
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

test("the closing question keeps the opening options in the same order, for before and after", () => {
  const plan = planSession("make", 60);
  const s = goodSession(plan);
  const d3 = at(s, "D3");
  // Same options, another order: put back in L3's order, the answer moving with them ("B" stays right).
  d3.screen1 = d3.screen2 = d3.host = {
    type: "question_round",
    questions: [{ type: "multiple_choice", text: "Which is safest?", options: ["C", "B", "A"], correct: 1 }],
  };
  const r = checkShapedSession(s, plan, { videos: [CLIP] });
  assert.deepEqual(r.problems, []);
  assert.ok(r.notes.some((n) => n.includes("options put in the same order as L3")));
  const tidied = tidyCreated(s).data as { slots: Slot[] };
  const q = (at(tidied, "D3").screen1 as { questions: { options: string[]; correct: number }[] }).questions[0];
  assert.deepEqual(q.options, ["A", "B", "C"]);
  assert.equal(q.correct, 1);
  // Different options cannot be compared.
  at(s, "D3").screen1 = at(s, "D3").screen2 = at(s, "D3").host = {
    type: "question_round",
    questions: [{ type: "multiple_choice", text: "Which is safest?", options: ["A", "B", "D"], correct: 1 }],
  };
  assert.ok(checkShapedSession(s, plan, { videos: [CLIP] }).problems.some((p) => p.startsWith("D3 should have exactly the same options as L3")));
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

test("the eight rules: photos, showing it first, enough practice, own jobs and matching counts", () => {
  const flags = { topicType: "method" as const, printed: true, noVideo: true };
  const plan = planSession("race", 60, flags);
  const good = () => goodSession(plan, flags);

  // Rule 7: the aims slide needs the setting's photo, and three to six in all.
  const s = good();
  delete (at(s, "L2").host as Record<string, unknown>).image_search;
  delete (at(s, "E3").host as Record<string, unknown>).image_search;
  let problems = checkShapedSession(s, plan, { videos: [], flags }).problems;
  assert.ok(problems.includes("L2: no photo of the real setting on the aims slide (rules 1 and 7)"), problems.join("\n"));
  assert.ok(problems.some((p) => p.startsWith("only 1 photo on the big screen")), problems.join("\n"));

  // Rule 7: a photo on a learner screen outside a look-closely activity, or on a
  // layout that cannot show it, is tidied away rather than failed.
  const t = good();
  const e1 = at(t, "E1");
  e1.screen1 = { ...(e1.screen1 as object), layout: "question", image_search: "a chopping board" };
  (at(t, "E2").host as Record<string, unknown>).layout = "steps";
  const tidied = checkShapedSession(t, plan, { videos: [], flags });
  assert.ok(tidied.notes.some((n) => n.includes("E1: photo kept to the big screen")), tidied.notes.join("\n"));
  assert.ok(tidied.notes.some((n) => n.includes("E2 host: steps slide made a split, so its photo shows")), tidied.notes.join("\n"));

  // Rule 2: nothing real before the key ideas.
  const u = good();
  delete at(u, "E1").bring;
  for (const id of ["E2", "E3"]) delete (at(u, id).host as Record<string, unknown>).image_search;
  assert.equal(at(u, "L1").activity, "closest_guess");
  assert.equal(at(u, "E1").activity, "worked_example");
  const shownProblems = checkShapedSession(u, plan, { videos: [], flags }).problems;
  assert.ok(shownProblems.some((p) => p.startsWith("nothing real is shown before E3")), shownProblems.join("\n"));

  // Rule 3: a 6 minute quiz with 5 questions is too little practice.
  const v = good();
  const a2 = at(v, "A2");
  a2.host = a2.screen1 = a2.screen2 = { type: "quiz_buzzer", questions: ["1", "2", "3", "4", "5"], answers: ["1", "2", "3", "4", "5"] };
  const mins = plan.find((p) => p.id === "A2")!.mins;
  assert.ok(
    checkShapedSession(v, plan, { videos: [], flags }).problems.some((p) => p.startsWith(`A2: 5 practice items for ${mins} minutes`)),
  );

  // Rule 6: the aims copied onto the learner screens.
  const w = good();
  at(w, "L2").screen1 = at(w, "L2").screen2 = at(w, "L2").host;
  assert.ok(
    checkShapedSession(w, plan, { videos: [], flags }).problems.includes(
      "L2: the learner screens only repeat the big screen, with nothing to do (rule 6)",
    ),
  );

  // ...but a repeated slide that asks a question is a job on any screen.
  const w2 = good();
  at(w2, "E3").screen1 = at(w2, "E3").screen2 = at(w2, "E3").host = slide("Which one is missed most?", { image_search: "colour coded chopping boards" });
  assert.ok(!checkShapedSession(w2, plan, { videos: [], flags }).problems.some((p) => p.includes("rule 6")));

  // Rule 8: "out of 5" with four criteria, and "line 3" with no numbered lines.
  const x = good();
  at(x, "D2").host = slide("Score the other team out of 5", { layout: "steps", points: ["a", "b", "c", "d"] });
  at(x, "A3").teacher_says = "Ask what went wrong in line 3.";
  at(x, "A3").host = slide("Spot it", { layout: "compare" });
  problems = checkShapedSession(x, plan, { videos: [], flags }).problems;
  // The count is now put right by tidyCreated, so it is a repair, not a problem.
  assert.ok(!problems.some((x) => x.includes('says "out of 5"')), problems.join("\n"));
  assert.ok(problems.includes("A3: refers to line 3 but the big screen does not show numbered lines (rule 8)"), problems.join("\n"));
});

test("the menus follow the learners' level: nothing they cannot read, and ways of working written for them", () => {
  const menu = (level: string, shape: ShapeId, topicType: TopicFlags["topicType"], step: string, length: SessionLength = 60) =>
    planSession(shape, length, { topicType, level, printed: true, noVideo: true }).find((s) => s.id === step)!.menu!;
  const ids = (m: { id: string }[]) => m.map((x) => x.id);
  // Pre-Entry is never offered exam questions, case studies or research.
  for (const shape of SHAPE_IDS)
    for (const topicType of TOPIC_TYPES)
      for (const step of ["L1", "E1", "A1", "D1", "D2"]) {
        const offered = ids(menu("Pre-Entry", shape, topicType, step, 30));
        assert.ok(offered.length, `Pre-Entry ${shape} ${topicType} ${step}: nothing to choose`);
        for (const no of ["exam_question", "exam_questions", "mark_scheme", "case_study_sheet", "guided_research", "structured_reading", "diamond_nine"])
          assert.ok(!offered.includes(no), `Pre-Entry is offered ${no} at ${step}`);
      }
  // ESOL Entry 1 leads with speaking, and its activities say how to run them at that level.
  const esol = menu("ESOL Entry 1", "talk", "language", "A1");
  assert.ok(ids(esol).slice(0, 3).some((id) => ["ask_three", "spin_and_say"].includes(id)), ids(esol).join(", "));
  assert.match(esol.find((m) => m.id === "role_play")!.what, /WITH ENTRY 1 LEARNERS: no secret/);
  // The same activity is there for Level 3, as written.
  const l3 = menu("Level 3", "talk", "judgement", "A1");
  assert.ok(ids(l3).includes("diamond_nine"));
  assert.doesNotMatch(l3.find((m) => m.id === "diamond_nine")!.what, /WITH .* LEARNERS/);
  // Every band has three choices for the starter, the main task and the thing made.
  for (const level of ["Pre-Entry", "Entry 1", "Entry 3", "Level 1", "Level 3"])
    for (const shape of SHAPE_IDS)
      for (const topicType of TOPIC_TYPES)
        for (const step of ["L1", "A1", "D1"])
          assert.ok(menu(level, shape, topicType, step).length >= 3, `${level} ${shape} ${topicType} ${step}: fewer than three`);
});

test("photos by level: Pre-Entry wants a photo on nearly every slide, Level 3 three to six", () => {
  const check = (level: string) => {
    const flags = { topicType: "method" as const, printed: true, noVideo: true, level };
    const plan = planSession("make", 60, flags);
    return checkShapedSession(goodSession(plan, flags), plan, { videos: [], flags }).problems;
  };
  // The sample session has three or four photos: enough for Level 3, not for Pre-Entry or Entry 1.
  assert.ok(!check("Level 3").some((p) => p.includes("rule 7")), check("Level 3").join("\n"));
  assert.ok(check("Pre-Entry").some((p) => /^only \d photos on the big screen; for these learners, at least \d+/.test(p)), check("Pre-Entry").join("\n"));
  assert.ok(check("Entry 1").some((p) => /^only \d photos/.test(p)));
  assert.deepEqual(photoRange("pre", 10), { min: 8, max: 12 });
  assert.deepEqual(photoRange("e23", 10), { min: 4, max: 8 });
  assert.deepEqual(photoRange("l23", 10), { min: 3, max: 6 });
});

test("exam work only for examined courses, the conversation first for a conversation skill", () => {
  const menu = (flags: TopicFlags, step: string) =>
    planSession("talk", 60, { topicType: "judgement", printed: true, noVideo: true, level: "Level 2", ...flags })
      .find((s) => s.id === step)!
      .menu!.map((m) => m.id);
  for (const step of ["D1"]) {
    assert.ok(!menu({ assessment: "practical" }, step).some((id) => id.startsWith("exam_question")), "exam work offered to a practical course");
    assert.ok(menu({ assessment: "exam" }, step).includes("exam_questions"));
  }
  assert.equal(menu({ assessment: "practical", conversation: true }, "A1")[0], "role_play");
  assert.equal(menu({ assessment: "practical", conversation: true }, "D1")[0], "observed_practice");
});

test("too many marks for the minutes, and a picture activity with no photo, are caught", () => {
  const flags = { topicType: "judgement" as const, printed: true, noVideo: true, level: "Level 2" };
  const plan = planSession("talk", 60, flags);
  const s = goodSession(plan, flags);
  const d1 = at(s, "D1");
  const mins = plan.find((p) => p.id === "D1")!.mins;
  (s.printables as Record<string, unknown>[]).push({
    step: "D1",
    activity: d1.activity,
    piece: "worksheet",
    title: "Exam questions",
    per: "learner",
    items: Array.from({ length: 8 }, (_, i) => `Question ${i + 1} (3 marks)`),
  });
  const l1 = at(s, "L1");
  l1.activity = "picture_puzzle";
  l1.host = l1.screen1 = l1.screen2 = slide("What's going on here?", { image_search: "client unhappy", photo_missed: true });
  const problems = checkShapedSession(s, plan, { videos: [], flags }).problems;
  assert.ok(problems.includes(`D1: 24 marks for ${mins} minutes; about a mark a minute, so ${mins} at most (rule 3)`), problems.join("\n"));
  assert.ok(problems.some((p) => p.startsWith("L1: What's going on here? needs its photo")), problems.join("\n"));
});

test("rules 8 and 9: the topic is named, nothing local is made up, no times or labels in the words, the check tests what was shown", () => {
  const flags = { topicType: "judgement" as const, printed: true, noVideo: true };
  const plan = planSession("talk", 60, flags);
  const good = () => goodSession(plan, flags);
  const check = (s: unknown, topic?: string) => checkShapedSession(s, plan, { videos: [], flags, topic }).problems;
  const has = (ps: string[], bit: string) => assert.ok(ps.some((p) => p.includes(bit)), `${bit}\n---\n${ps.join("\n")}`);
  const hasNot = (ps: string[], bit: string) => assert.ok(!ps.some((p) => p.includes(bit)), `${bit}\n---\n${ps.join("\n")}`);

  // The topic's own name: by stem ("Preventing" finds "Prevent") or by initials ("GP").
  const s = good();
  (at(s, "L2").host as Record<string, unknown>).title = "By the end you can spot the signs";
  (at(s, "E3").host as Record<string, unknown>).title = "Three things to remember";
  has(check(s, "Prevent duty"), "is not named");
  (at(s, "E3").host as Record<string, unknown>).title = "What preventing harm means";
  hasNot(check(s, "Prevent duty"), "is not named");
  (at(s, "E3").host as Record<string, unknown>).title = "Ringing the GP";
  hasNot(check(s, "Phoning the GP"), "is not named");

  // Nothing local made up; a time that is the step's own length; a label; a placeholder.
  const t = good();
  const a1 = at(t, "A1");
  const mins = plan.find((p) => p.id === "A1")!.mins;
  a1.teacher_says = `Send them to Room B12. You have ${mins} minutes.`;
  (a1.screen1 as Record<string, unknown>).text = "Card 1: You are the receptionist.";
  (at(t, "E1").host as Record<string, unknown>).text = "Insert name here";
  const ps = check(t);
  has(ps, 'A1: "Room B12" is a made-up local detail');
// The step's length in the words is now taken out by tidyCreated, so it no longer needs flagging.
  hasNot(ps, "the words say how long the step lasts");
  has(ps, 'A1: "Card 1: You are the receptionist." starts with a label');
  has(ps, 'E1: "Insert name here" is a note or placeholder');
  // A shorter time inside a step is an instruction, not the step's length.
  const u = good();
  at(u, "A1").teacher_says = "Talk for one minute, then swap.";
  hasNot(check(u), "how long the step lasts");

  // Rule 9: E2 asks about what E1 and E3 showed.
  const v = good();
  (at(v, "E1").host as Record<string, unknown>).text = "Sam leaves raw chicken above the salad in the fridge.";
  (at(v, "E3").host as Record<string, unknown>).points = ["Raw meat goes below cooked food", "Separate chopping boards"];
  at(v, "E2").screen1 = {
    type: "question_round",
    questions: [
      { question: "Which planet is largest?", options: ["Jupiter", "Mars"], answer: 0 },
      { question: "Who painted the ceiling?", options: ["Michelangelo", "Turner"], answer: 0 },
      { question: "Where does raw chicken go in the fridge?", options: ["Bottom", "Top"], answer: 0 },
    ],
  };
  has(check(v), "E2: 2 of 3 check questions ask about things E1 and E3 never showed");
});

test("observed practice prints its case cards", () => {
  const item = planSession("make", 60, { topicType: "judgement", printed: true, conversation: true })
    .flatMap((p) => p.menu ?? [])
    .find((m) => m.id === "observed_practice");
  assert.ok(item, "observed practice is on a menu");
  assert.equal(item!.printed, true);
  assert.equal(item!.print, "role cards");
});

test("rule 4: a wrong option that uses words the session never uses is flagged, a real mistake is not", () => {
  const flags = { topicType: "knowledge" as const, printed: true, noVideo: true };
  const plan = planSession("talk", 60, flags);
  const s = goodSession(plan, flags);
  const e4 = at(s, "E4");
  const round = (options: string[]) => ({
    type: "question_round",
    questions: [
      { type: "multiple_choice", text: "What is the main hazard of a walking frame with worn rubber feet?", options, correct: 0 },
      { type: "multiple_choice", text: "Why is prolonged bed rest risky?", options: ["Muscles weaken and balance gets worse", "It cannot happen in a care home", "Residents will refuse to drink their prescribed fluids"], correct: 0 },
    ],
  });
  e4.screen1 = round(["It slips on smooth floors", "It becomes too heavy to lift", "It makes loud scraping noises that confuse staff"]);
  const check = (mistakes?: string[]) => checkShapedSession(s, plan, { videos: [], flags, mistakes }).problems.filter((p) => p.includes("(rule 4)"));
  const got = check();
  assert.ok(got.some((p) => p.includes("loud scraping noises")), got.join("\n"));
  assert.ok(got.some((p) => p.includes("refuse to drink")), got.join("\n"));
  assert.ok(!got.some((p) => p.includes("too heavy")), "a plausible wrong option is not flagged: " + got.join("\n"));
  // A real misconception that the outline named is never flagged.
  assert.ok(!check(["people think residents refuse fluids when they rest"]).some((p) => p.includes("refuse to drink")));
});

// ── The solo thinking games (src/lib/games.ts) ──

const GAME_IDS = ["closest_guess", "match_up", "sort_screen", "sort_first", "order_steps", "rank_priorities", "word_pairs", "unscramble", "match_check", "key_word_check"];

test("the solo games are in the bank, as their own types, with the numbers each level can carry", () => {
  const types: Record<string, string> = {
    closest_guess: "closest_number", match_up: "match_sort", sort_screen: "match_sort", sort_first: "match_sort", match_check: "match_sort",
    order_steps: "rank_order", rank_priorities: "rank_order", word_pairs: "pairs_game", unscramble: "anagram", key_word_check: "anagram",
  };
  for (const id of GAME_IDS) {
    const a = BANK.find((b) => b.id === id)!;
    assert.ok(a, `${id} is not in the bank`);
    assert.equal(a.type, types[id], id);
    assert.ok(!a.print && !a.paperless, `${id}: a screen game is not printed`);
    assert.match(a.what, /all three screens/, id);
  }
  // Pictures and emoji for the youngest, reading for the oldest.
  assert.notEqual(BANK.find((b) => b.id === "word_pairs")!.at?.pre, false);
  assert.equal(BANK.find((b) => b.id === "word_pairs")!.at?.l23, false);
  assert.equal(BANK.find((b) => b.id === "unscramble")!.at?.pre, false);
  assert.equal(BANK.find((b) => b.id === "rank_priorities")!.at?.e1, false);
});

test("every mode offers the solo games, on Apply, a starter and the ending, for the right learners", () => {
  const offered = (shape: ShapeId, topicType: TopicFlags["topicType"], level: string) =>
    new Set(
      planSession(shape, 90, { topicType, level, printed: true, noVideo: true })
        .flatMap((s) => s.menu ?? [])
        .map((m) => m.id)
        .filter((id) => GAME_IDS.includes(id)),
    );
  for (const shape of SHAPE_IDS) {
    for (const level of ["Pre-Entry", "Entry 1", "Entry 2", "Level 1", "Level 2"]) {
      const seen = new Set<string>();
      for (const topicType of TOPIC_TYPES) for (const id of offered(shape, topicType, level)) seen.add(id);
      assert.ok(seen.size >= 1, `${shape} ${level}: no solo game on any menu`);
    }
    const all = new Set<string>();
    for (const level of ["Entry 1", "Entry 2", "Level 1", "Level 2"]) for (const t of TOPIC_TYPES) offered(shape, t, level).forEach((id) => all.add(id));
    assert.ok(all.size >= 4, `${shape}: only ${[...all].join(", ")}`);
  }
  // Pre-Entry gets pairs with pictures, never anagrams or priorities.
  const pre = new Set<string>();
  for (const shape of SHAPE_IDS) for (const t of TOPIC_TYPES) offered(shape, t, "Pre-Entry").forEach((id) => pre.add(id));
  assert.ok(!pre.has("unscramble") && !pre.has("rank_priorities") && !pre.has("sort_first"), [...pre].join(", "));
});

test("a session with solo games passes; a broken game, a different big screen or a repeat is caught", () => {
  const flags = { topicType: "knowledge" as const, printed: true, level: "Entry 2" };
  const plan = planSession("race", 60, flags);
  const make = () => {
    const s = goodSession(plan, flags);
    // A2 is this plan's solo game step (rule 10), so the game goes there.
    const a1 = at(s, "A2");
    const game = { type: "match_sort", mode: "match", title: "Match", pairs: Array.from({ length: 6 }, (_, i) => ({ left: { text: `l${i}` }, right: { text: `r${i}` } })) };
    a1.activity = "match_up";
    a1.host = a1.screen1 = a1.screen2 = game;
    return { s, game };
  };
  const ok = checkShapedSession(make().s, plan, { videos: [CLIP], flags });
  assert.ok(!ok.problems.some((p) => /match sort|match_sort/.test(p)), ok.problems.join("\n"));

  // Too few pairs.
  const thin = make();
  thin.game.pairs.length = 2;
  assert.ok(checkShapedSession(thin.s, plan, { videos: [CLIP], flags }).problems.some((p) => /A2.*match sort/.test(p)));

  // Two pairs that start with the same card.
  const twin = make();
  twin.game.pairs[1].left.text = "l0";
  assert.ok(checkShapedSession(twin.s, plan, { videos: [CLIP], flags }).problems.some((p) => /same card/.test(p)));

  // A closest number with its answer in words.
  const words = make();
  const closest = { type: "closest_number", question: "How many?", answer: "forty" };
  at(words.s, "L1").host = at(words.s, "L1").screen1 = at(words.s, "L1").screen2 = closest;
  assert.ok(checkShapedSession(words.s, plan, { videos: [CLIP], flags }).problems.some((p) => /L1.*closest number/.test(p)));

  // A big screen that shows something else is made the same, and card pictures the AI invented are taken out.
  const odd = make();
  at(odd.s, "A2").host = slide("Match them up");
  (odd.game.pairs[0].left as Record<string, unknown>).image = "https://example.com/made-up.png";
  const r = checkShapedSession(odd.s, plan, { videos: [CLIP], flags });
  assert.ok(r.notes.some((n) => n.includes("A2: big screen made the same game")), r.notes.join("\n"));
  assert.ok(r.notes.some((n) => n.includes("card picture addresses taken out")), r.notes.join("\n"));
  assert.ok(!r.problems.some((p) => /A2.*(big screen|match sort)/.test(p)), r.problems.join("\n"));

  // The same kind of game twice is one app activity too many; a match and a sort are different tasks.
  const twice = make();
  const d1 = at(twice.s, "D1");
  d1.activity = "match_check";
  d1.host = d1.screen1 = d1.screen2 = twice.game;
  const twiceProblems = checkShapedSession(twice.s, plan, { videos: [CLIP], flags }).problems;
  assert.ok(twiceProblems.some((p) => /drag and drop \(match\) is used 2 times/.test(p)), twiceProblems.join("\n"));
  d1.host = d1.screen1 = d1.screen2 = { type: "match_sort", mode: "sort", groups: [
    { name: "A", items: [{ text: "a1" }, { text: "a2" }, { text: "a3" }] },
    { name: "B", items: [{ text: "b1" }, { text: "b2" }, { text: "b3" }] },
  ] };
  assert.ok(!checkShapedSession(twice.s, plan, { videos: [CLIP], flags }).problems.some((p) => /is used 2 times/.test(p)));
});

test("tidyCreated makes \"out of N\" match the points listed", () => {
  const { data, fixes } = tidyCreated({
    slots: [{ step: "D2", host: { type: "designed_slide", title: "Score out of 7", points: ["a", "b", "c", "d"] }, screen1: {}, screen2: {} }],
  });
  assert.equal((data.slots as { host: { title: string } }[])[0].host.title, "Score out of 4");
  assert.ok(fixes.some((f) => f.includes("out of")));
});

test("withoutStepLength takes the step's length out but keeps short instructions", async () => {
  const { withoutStepLength } = await import("./shapedSession");
  assert.equal(withoutStepLength("You have 9 minutes to sort the cards."), "Sort the cards.");
  assert.equal(withoutStepLength("Work in pairs for 8 minutes."), "Work in pairs.");
  assert.equal(withoutStepLength("Talk for one minute, then swap."), "Talk for one minute, then swap.");
  assert.equal(withoutStepLength("Work in the next five minutes, then stop."), "Work then stop.");
});

test("tidyCreated removes the step's length from the words", () => {
  const { data, fixes } = tidyCreated({
    slots: [{ step: "A1", host: { type: "designed_slide", title: "Sort", text: "You have 9 minutes to sort the cards." }, screen1: {}, screen2: {} }],
  });
  assert.equal((data.slots as { host: { text: string } }[])[0].host.text, "Sort the cards.");
  assert.ok(fixes.some((f) => f.includes("length")));
});

test("tidyCreated puts an imported deck's picture in by its id, never a made-up address", async () => {
  const { setDeckPictures } = await import("./shapedSession");
  setDeckPictures({ "deck:3": "https://x.supabase.co/storage/v1/object/public/lesson-media/lessons/a/3.jpg" });
  const { data } = tidyCreated({
    slots: [
      { step: "E1", host: { type: "designed_slide", layout: "split", title: "A", image_search: "deck:3" }, screen1: {}, screen2: {} },
      { step: "E2", host: { type: "designed_slide", layout: "split", title: "B", image_search: "deck:9" }, screen1: {}, screen2: {} },
    ],
  });
  const hosts = (data.slots as { host: Record<string, unknown> }[]).map((s) => s.host);
  assert.equal(hosts[0].image_url, "https://x.supabase.co/storage/v1/object/public/lesson-media/lessons/a/3.jpg");
  assert.equal(hosts[0].image_search, undefined);
  assert.equal(hosts[1].image_url, undefined);
  assert.equal(hosts[1].image_search, undefined);
  setDeckPictures({});
});
