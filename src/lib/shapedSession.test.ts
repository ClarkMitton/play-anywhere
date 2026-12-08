import { test } from "node:test";
import assert from "node:assert/strict";
import {
  checkShapedSession,
  planSession,
  SHAPES,
  type PlannedStep,
  type ShapeId,
  type SessionLength,
} from "./shapedSession";

const CLIP = "https://www.youtube.com/watch?v=abcdefghijk&start=30&end=150";
const SHAPE_IDS = Object.keys(SHAPES) as ShapeId[];
const LENGTHS: SessionLength[] = [30, 45, 60, 90];

const slide = (title: string, extra: Record<string, unknown> = {}) => ({
  type: "designed_slide",
  layout: "question",
  look: "clean",
  title,
  ...extra,
});

/** What a good model would write for one form of a step. */
function contentFor(step: PlannedStep, which: "default" | "alt") {
  const kind = which === "default" ? step.default.kind : step.alt!.kind;
  const tag = which === "alt" ? " (swap)" : "";
  if (which === "default") {
    if (step.id === "L2")
      return {
        kind,
        screen: {
          type: "designed_slide",
          layout: "steps",
          title: "By the end you can",
          points: ["Identify a", "Explain b", "Judge c"],
        },
      };
    if (step.id === "L3")
      return {
        kind,
        screen: { type: "voting", question: "Which is safest?", options: ["A", "B", "C"] },
      };
    if (step.id === "D3")
      return {
        kind,
        screen: {
          type: "multiple_choice",
          text: "Which is safest?",
          options: ["A", "B", "C"],
          correct: 1,
        },
      };
    if (step.id === "E4")
      return {
        kind,
        screen: {
          type: "question_round",
          questions: [
            { type: "true_or_false", text: "Is it?", correct_tf: true },
            { type: "multiple_choice", text: "Which?", options: ["x", "y"], correct: 0 },
            { type: "true_or_false", text: "Is it really?", correct_tf: false },
            { type: "multiple_choice", text: "Which one?", options: ["x", "y"], correct: 1 },
            { type: "true_or_false", text: "Is it now?", correct_tf: true },
          ],
        },
      };
  }
  if (kind === "talk" || kind === "paper")
    return { kind, screen: slide(`${step.label}${tag}`, { timer_secs: 180 }) };
  if (kind === "check")
    return {
      kind,
      screen: {
        type: "question_round",
        questions: [1, 2, 3, 4, 5].map((n) => ({ type: "true_or_false", text: `Check${tag} ${n}`, correct_tf: n % 2 === 0 })),
      },
    };
  // Activities: a different app activity per step, so nothing repeats.
  const pick: Record<string, Record<string, unknown>> = {
    L1: { type: "word_cloud", prompt: `Guess${tag}` },
    A1: { type: "quiz_buzzer", questions: ["q1", "q2", "q3", "q4", "q5"], answers: ["a1", "a2", "a3", "a4", "a5"] },
    A2: { type: "wheel_spinner", prompt: "Spin", items: ["one", "two"] },
    A4: { type: "padlet", question: "Post it" },
    D1: { type: "whiteboard", title: "Draw it" },
  };
  const altPick: Record<string, Record<string, unknown>> = {
    L1: { type: "word_cloud", prompt: "One word" },
    A1: { type: "whiteboard", title: "Draw the ladder" },
    A2: { type: "padlet", question: "Post your top card" },
    A4: { type: "padlet", question: "What would you do?" },
    D1: { type: "padlet", question: "Write it here" },
  };
  return {
    kind,
    screen: (which === "alt" ? altPick : pick)[step.id] ?? slide(`${step.label}${tag}`),
  };
}

function goodSession(plan: PlannedStep[], opts: { video?: boolean } = {}) {
  return {
    lesson: { title: "Fire safety at work", description: "Test", level: "Level 1" },
    aims: ["Identify a", "Explain b", "Judge c"],
    teaching_notes: { rationale: "Because.", verify_before_teaching: [] },
    printables: [],
    slots: plan.map((p) => {
      const d = contentFor(p, "default");
      const host =
        p.id === "E1" && opts.video !== false ? { type: "youtube", url: CLIP } : d.screen;
      const slot: Record<string, unknown> = {
        step: p.id,
        name: p.label,
        lead_phase: p.phase,
        kind: d.kind,
        host,
        screen1: d.screen,
        screen2: d.screen,
        teacher_says: "Say this.",
        watch_for: "At their seats. Technique: think, pair, share.",
      };
      if (p.swap) {
        const a = contentFor(p, "alt");
        slot.alternative = {
          name: `${p.label} swap`,
          kind: a.kind,
          host: a.screen,
          screen1: a.screen,
          screen2: a.screen,
          teacher_says: "Say that.",
          watch_for: "Watch.",
        };
      }
      return slot;
    }),
  };
}

test("every shape and length adds up to its minutes, in LEAD order", () => {
  const order = ["Launch", "Establish", "Apply", "Demonstrate"];
  for (const shape of SHAPE_IDS) {
    for (const length of LENGTHS) {
      const plan = planSession(shape, length);
      assert.equal(
        plan.reduce((n, s) => n + s.mins, 0),
        length,
        `${shape} ${length}`,
      );
      assert.ok(
        plan.every((s) => s.mins >= 2),
        `${shape} ${length}: a step under 2 minutes`,
      );
      const ranks = plan.map((s) => order.indexOf(s.phase));
      assert.deepEqual(
        ranks,
        [...ranks].sort((a, b) => a - b),
        `${shape} ${length}: phases go backwards`,
      );
      assert.ok(
        plan.every((s) => !s.swap || s.alt),
        `${shape} ${length}: a swap step with no alternative`,
      );
    }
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
  // At 60, the steps a 45 drops are marked optional, so the page can shorten it later.
  assert.deepEqual(
    planSession("talk", 60)
      .filter((s) => s.optional)
      .map((s) => s.id),
    ["E4", "A2"],
  );
  assert.equal(planSession("talk", 45).filter((s) => s.optional).length, 0);
});

test("a step that cannot be filled changes form, and the order holds", () => {
  const noClip = planSession("make", 60, { noVideo: true });
  assert.equal(noClip.find((s) => s.id === "E1")!.default.kind, "slide");
  assert.match(noClip.find((s) => s.id === "E1")!.default.what, /Never write a YouTube link/);
  const opinion = planSession("talk", 60, { opinion: true });
  assert.match(opinion.find((s) => s.id === "D3")!.default.what, /voting/);
  const facts = planSession("talk", 60, { nothingToArgue: true });
  const a3 = facts.find((s) => s.id === "A3")!;
  assert.match(a3.default.what, /Spot the mistake/);
  assert.ok(a3.alt, "the debate is kept as the swap");
  assert.deepEqual(
    noClip.map((s) => s.id),
    planSession("make", 60).map((s) => s.id),
  );
});

test("a correct session passes, in every shape", () => {
  for (const shape of SHAPE_IDS) {
    const plan = planSession(shape, 60);
    const r = checkShapedSession(goodSession(plan), plan, { videos: [CLIP] });
    assert.deepEqual(r.problems, [], `${shape}: ${r.problems.join("; ")}`);
    assert.ok(r.draft, `${shape}: did not validate`);
    assert.equal(r.stats.swapsReady, r.stats.swaps);
    assert.equal(r.draft!.session.slots.length, plan.length);
  }
});

test("steps out of order are caught", () => {
  const plan = planSession("race", 60);
  const s = goodSession(plan);
  [s.slots[3], s.slots[4]] = [s.slots[4], s.slots[3]];
  assert.ok(
    checkShapedSession(s, plan, { videos: [CLIP] }).problems.some((p) => p.startsWith("steps are")),
  );
});

test("an invented clip is caught, and so is a clip when there were none", () => {
  const plan = planSession("race", 60);
  const invented = checkShapedSession(goodSession(plan), plan, {
    videos: ["https://youtu.be/zzzzzzzzzzz"],
  });
  assert.ok(invented.problems.some((p) => p.includes("did not find")));
  const noClip = planSession("race", 60, { noVideo: true });
  const r = checkShapedSession(goodSession(noClip), noClip, {
    videos: [],
    flags: { noVideo: true },
  });
  assert.ok(r.problems.some((p) => p.includes("did not find")));
  assert.deepEqual(
    checkShapedSession(goodSession(noClip, { video: false }), noClip, {
      videos: [],
      flags: { noVideo: true },
    }).problems,
    [],
  );
});

test("an activity used twice, a missing swap and a revealed answer are caught", () => {
  const plan = planSession("talk", 60);
  const s = goodSession(plan);
  for (const id of ["A1", "A3"]) {
    const x = s.slots.find((y) => y.step === id)!;
    x.screen1 = x.screen2 = x.host = { type: "word_cloud", prompt: `Again ${id}` };
  }
  const a2 = s.slots.find((x) => x.step === "A2")!;
  delete a2.alternative;
  const e4 = s.slots.find((x) => x.step === "E4")!;
  e4.host = slide("The answers are A and B");
  const problems = checkShapedSession(s, plan, { videos: [CLIP] }).problems.join("\n");
  assert.match(problems, /word cloud is used 2 times/);
  assert.match(problems, /A2: the swap is missing/);
  assert.match(
    problems,
    /E4: learners answer a question_round but the big screen shows a designed_slide/,
  );
});

test("the opening question must come back with its answer", () => {
  const plan = planSession("make", 60);
  const s = goodSession(plan);
  const d3 = s.slots.find((x) => x.step === "D3")!;
  d3.screen1 =
    d3.screen2 =
    d3.host =
      { type: "multiple_choice", text: "Which is safest?", options: ["A", "B", "C"] };
  assert.ok(
    checkShapedSession(s, plan, { videos: [CLIP] }).problems.includes(
      "D3 should be one multiple choice question with its answer set",
    ),
  );
});

test("low reading level catches long titles and four options", () => {
  const plan = planSession("talk", 45);
  const s = goodSession(plan);
  const l3 = s.slots.find((x) => x.step === "L3")!;
  l3.screen1 =
    l3.screen2 =
    l3.host =
      { type: "voting", question: "Which?", options: ["A", "B", "C", "D"] };
  const e3 = s.slots.find((x) => x.step === "E3")!;
  e3.screen1 =
    e3.screen2 =
    e3.host =
      slide("These are the three most important ideas you need today");
  const problems = checkShapedSession(s, plan, {
    videos: [CLIP],
    flags: { lowReading: true },
  }).problems.join("\n");
  assert.match(problems, /more than three options/);
  assert.match(problems, /too long for the level/);
});

test("a quiz with fewer than 5 questions is caught", () => {
  const plan = planSession("talk", 60);
  const s = goodSession(plan);
  const e4 = s.slots.find((x) => x.step === "E4")!;
  const short = { type: "question_round", questions: [{ type: "true_or_false", text: "Only one?", correct_tf: true }] };
  e4.host = e4.screen1 = e4.screen2 = short;
  const problems = checkShapedSession(s, plan, { videos: [CLIP] }).problems;
  assert.ok(problems.includes("E4: a quiz needs at least 5 questions (has 1)"), problems.join("\n"));
  assert.equal(problems.filter((p) => p.includes("at least 5 questions")).length, 1);
});

test("the closing question may be a one-question round, and is not held to the quiz rules", () => {
  const plan = planSession("make", 60);
  const s = goodSession(plan);
  const d3 = s.slots.find((x) => x.step === "D3")!;
  d3.screen1 = d3.screen2 = d3.host = {
    type: "question_round",
    questions: [{ type: "multiple_choice", text: "Which is safest?", options: ["A", "B", "C"], correct: 1 }],
  };
  const r = checkShapedSession(s, plan, { videos: [CLIP] });
  assert.deepEqual(r.problems, []);
});

test("small slips are tidied, not failed: a question under the wrong name, screen 2 out of step", () => {
  const plan = planSession("race", 60);
  const s = goodSession(plan);
  const d3 = s.slots.find((x) => x.step === "D3")!;
  const q = { type: "multiple_choice", question: "Which is safest?", options: ["A", "B", "C"], correct: 1 };
  d3.screen1 = d3.screen2 = d3.host = q;
  const e2 = s.slots.find((x) => x.step === "E2")!;
  e2.screen2 = slide("Something else");
  const r = checkShapedSession(s, plan, { videos: [CLIP] });
  assert.deepEqual(r.problems, []);
  assert.ok(r.notes.some((n) => n.includes('moved to "text"')));
  assert.ok(r.notes.some((n) => n.includes("E2: screen2 made the same")));
  assert.ok(r.draft);
});
