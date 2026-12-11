import { test } from "node:test";
import assert from "node:assert/strict";
import { canCarryPhoto, completeItems, completeSteps, planForWriters, pickCast, planRequest, storyFrom, tidyPlan } from "../../supabase/functions/_shared/sessionPlan";
import { planSession, SWAPS_PER_STEP } from "../../supabase/functions/_shared/sessionShapes";
import { planToData, withPlanPhotos } from "./createSession";
import { checkShapedSession } from "./shapedSession";

const flags = { topicType: "method" as const, printed: true, noVideo: true, level: "Level 1" };
const steps = planSession("race", 60, flags);

/** What a good plan call returns: the first menu item, the next two as swaps. */
function goodPlan() {
  const used = new Set<string>();
  return {
    lesson: { title: "Mixing mortar", description: "The 4 to 1 mix." },
    case: "Dev and Amira mix mortar on a brickwork site.",
    key_ideas: ["Four buckets of sand to one of cement", "Level buckets, not heaped"],
    opening_question: { question: "What is a 4 to 1 mix?", options: ["4 sand to 1 cement", "4 cement to 1 sand"], answer: 0 },
    steps: steps.map((p) => {
      if (!p.menu) return { step: p.id, activity: null, name: p.label, what: `Do ${p.label}` };
      const activity = p.menu.find((m) => !used.has(m.id))!.id;
      used.add(activity);
      return { step: p.id, activity, name: p.label, what: `Do ${activity}` };
    }),
  };
}

test("a good plan is kept as it is, with two swaps on every swap step", () => {
  const raw = goodPlan();
  const { plan } = tidyPlan(raw, steps);
  assert.deepEqual(plan.steps.map((s) => s.step), steps.map((s) => s.id));
  assert.deepEqual(plan.steps.map((s) => s.activity), raw.steps.map((s) => s.activity));
  const slotIds = new Set(plan.steps.map((s) => s.activity).filter(Boolean));
  for (const s of plan.steps.filter((x) => steps.find((p) => p.id === x.step)?.swap)) {
    assert.equal(s.swaps?.length, SWAPS_PER_STEP, s.step);
    assert.ok(!s.swaps!.includes(String(s.activity)), `${s.step} swaps to itself`);
    assert.equal(new Set(s.swaps).size, SWAPS_PER_STEP, `${s.step} repeats a swap`);
    for (const id of s.swaps!) assert.ok(steps.find((p) => p.id === s.step)!.menu!.some((m) => m.id === id), `${id} not on ${s.step}'s menu`);
    assert.ok(s.swaps!.every((id) => !slotIds.has(id)), `${s.step} swaps to an activity used in another step`);
  }
  assert.equal(plan.opening_question.answer, 0);
});

test("a plan with a missing step, an invented activity and a repeat is put right", () => {
  const raw = goodPlan();
  raw.steps = raw.steps.filter((s) => s.step !== "E2");
  const a1 = raw.steps.find((s) => s.step === "A1")!;
  a1.activity = "invented_thing";
  const a2 = raw.steps.find((s) => s.step === "A2")!;
  a2.activity = raw.steps.find((s) => s.step === "L1")!.activity;
  const { plan, fixes } = tidyPlan(raw, steps);
  assert.ok(plan.steps.find((s) => s.step === "E2"), "E2 is back");
  assert.ok(steps.find((p) => p.id === "A1")!.menu!.some((m) => m.id === plan.steps.find((s) => s.step === "A1")!.activity));
  const ids = plan.steps.map((s) => s.activity).filter(Boolean);
  assert.equal(new Set(ids).size, ids.length, "an activity is used twice");
  assert.ok(fixes.some((f) => f.startsWith("A1: activity \"invented_thing\"")));
});

test("the clock is drawn from the plan before any slide is written, and passes validation", () => {
  const { plan } = tidyPlan(goodPlan(), steps);
  const data = planToData(plan, steps);
  assert.equal(data.slots!.length, steps.length);
  assert.equal((data.slots![0].host as { title?: string }).title, plan.steps[0].name);
  const r = checkShapedSession(data, steps, { videos: [], flags });
  assert.ok(r.draft, "the planned clock does not validate");
  assert.match(planForWriters(plan), /KEY IDEAS TAUGHT AT E3/);
});

test("planned steps are picked out as they finish arriving, braces in their words and all", () => {
  const text = JSON.stringify({ lesson: { title: "T" }, steps: [
    { step: "L1", activity: "closest_guess", name: "Guess", what: "Guess the {number} of \"germs\"", swaps: ["a", "b"] },
    { step: "L2", activity: null, name: "Aims", what: "Read them" },
    { step: "A1", activity: "sort_piles", name: "Sort", what: "Sort cards" },
  ] }, null, 1);
  const seen: string[] = [];
  let written = "";
  let end = 0;
  for (let i = 0; i < text.length; i += 7) {
    written += text.slice(i, i + 7);
    const got = completeSteps(written, end);
    seen.push(...got.steps.map((s) => s.step));
    end = got.end;
  }
  assert.deepEqual(seen, ["L1", "L2", "A1"]);
  assert.equal(completeSteps(text).steps[0].what, 'Guess the {number} of "germs"');
});

test("the plan's photos reach the slides even when the writer leaves them out", () => {
  const raw = goodPlan();
  (raw.steps.find((s) => s.step === "L2") as Record<string, unknown>).photo = "bricklayer mixing mortar";
  const { plan } = tidyPlan(raw, steps);
  assert.equal(plan.steps.find((s) => s.step === "L2")!.photo, "bricklayer mixing mortar");
  const data = planToData(plan, steps);
  const filled = withPlanPhotos(data, plan);
  assert.equal((filled.slots!.find((s) => s.step === "L2")!.host as { image_search?: string }).image_search, "bricklayer mixing mortar");
  assert.match(planForWriters(plan), /\[photo: bricklayer mixing mortar\]/);
});

test("a plan wrapped one level down is still read, as the faster model writes it", () => {
  const raw = goodPlan();
  const { plan, fixes } = tidyPlan({ plan: raw }, steps);
  assert.equal(plan.case, raw.case);
  assert.deepEqual(plan.key_ideas, raw.key_ideas);
  assert.deepEqual(plan.steps.map((s) => s.activity), raw.steps.map((s) => s.activity));
  assert.ok(!fixes.some((f) => f.includes('activity "none"')), fixes.join("\n"));
});

test("step-like objects written before the steps list are not sent to the clock", () => {
  const text = JSON.stringify({
    choices: [
      { step: "A1", activity: "role_play", name: "", what: "" },
      { step: "A1", activity: "diamond_nine", name: "", what: "" },
    ],
    steps: [{ step: "L1", activity: "odd_one_out", name: "Odd one out", what: "Pick one" }],
  });
  assert.deepEqual(completeSteps(text).steps.map((s) => s.step), ["L1"]);
});

test("slides are picked out of a session as each one is finished, without their swaps", () => {
  const session = {
    lesson: { title: "T" },
    printables: [{ step: "A1", title: "x", items: ["a"] }],
    slots: [
      { step: "L1", name: "Odd", host: { type: "designed_slide", title: "Which {one}?" }, screen1: { type: "designed_slide", title: "Which?" }, alternatives: [{ activity: "real_case" }] },
      { step: "L2", name: "Aims", host: { type: "designed_slide", title: "Aims" }, screen1: { type: "designed_slide", title: "Aims" } },
    ],
  };
  const text = JSON.stringify(session);
  const seen: string[] = [];
  let from = 0;
  let written = "";
  for (let i = 0; i < text.length; i += 11) {
    written += text.slice(i, i + 11);
    const got = completeItems(written, "slots", from);
    from = got.end;
    seen.push(...(got.items as { step: string }[]).map((s) => s.step));
  }
  assert.deepEqual(seen, ["L1", "L2"]);
});

test("a photo planned for a vote, a quiz or a step that cannot show one is dropped, and the AI is told which steps can", () => {
  const raw = goodPlan();
  for (const id of ["L3", "E4", "D3", "L2", "E3"]) (raw.steps.find((s) => s.step === id) as Record<string, unknown>).photo = `photo for ${id}`;
  const { plan, fixes } = tidyPlan(raw, steps);
  const photoOf = (id: string) => plan.steps.find((s) => s.step === id)!.photo;
  assert.equal(photoOf("L2"), "photo for L2");
  assert.equal(photoOf("E3"), "photo for E3");
  for (const id of ["L3", "E4", "D3"]) assert.equal(photoOf(id), undefined, `${id} cannot show a photo`);
  assert.ok(fixes.some((f) => f.startsWith("L3: photo")), fixes.join("\n"));
  const carriers = steps.filter((p) => canCarryPhoto(p, null)).map((p) => p.id);
  assert.ok(carriers.includes("L2") && carriers.includes("E3"));
  assert.ok(!carriers.some((id) => ["L3", "E4", "D3", "BREAK"].includes(id)));
  const ask = planRequest(steps, flags);
  assert.match(ask, new RegExp(`only these steps can show a photo: ${carriers.join(", ")}`));
  assert.match(ask, /Give "photo" to \d+ to \d+ of/);
  // A wheel, a word cloud or a video cannot; a slide can.
  const l1 = steps.find((p) => p.id === "L1")!;
  assert.equal(canCarryPhoto(l1, "closest_guess"), false, "a word cloud starter");
  assert.equal(canCarryPhoto(l1, "picture_puzzle"), true);
});

test("rule 10: every shape, length, topic and level plans one solo game, suited to the level", async () => {
  const { isSoloGame, gameRank, bandOf, TOPIC_TYPES } = await import("../../supabase/functions/_shared/activityBank");
  for (const level of ["Pre-Entry", "Entry 1", "Entry 3", "Level 1", "Level 3"])
    for (const topicType of TOPIC_TYPES)
      for (const shape of ["race", "talk", "make"] as const)
        for (const length of [45, 60, 90] as const) {
          const steps = planSession(shape, length, { level, topicType, printed: true });
          const g = steps.filter((s) => s.game);
          assert.equal(g.length, 1, `${level} ${topicType} ${shape} ${length}`);
          assert.ok(isSoloGame(g[0].menu![0].id));
          assert.ok(gameRank(g[0].menu![0].id, bandOf(level)) < 99, `${level}: ${g[0].menu![0].id} is not ranked for the level`);
        }
  // Lower levels get fill in the blanks or labels before anything else where they fit.
  const e1 = planSession("talk", 60, { level: "Entry 1", topicType: "method", printed: true }).find((s) => s.game)!;
  assert.ok(["fill_gaps", "label_photo"].includes(e1.menu![0].id), e1.menu![0].id);
});

test("rule 10: a plan that chose no solo game gets the game step's game", () => {
  const steps = planSession("talk", 60, { level: "Entry 1", topicType: "method", printed: true });
  const game = steps.find((s) => s.game)!;
  // The model picks the first thing that is not a game everywhere.
  const raw = { steps: steps.map((s) => ({ step: s.id, activity: s.menu?.find((m) => !["match_sort", "rank_order", "pairs_game", "anagram"].includes(m.type))?.id ?? null, name: s.label, what: "x" })) };
  const { plan, fixes } = tidyPlan(raw, steps);
  assert.equal(plan.steps.find((s) => s.step === game.id)!.activity, game.menu![0].id);
  assert.ok(fixes.some((f) => f.includes("rule 10")));
});

test("label the photo can carry the plan's photo, on all three screens", () => {
  const steps = planSession("talk", 60, { level: "Pre-Entry", topicType: "knowledge", printed: true });
  // Paused on Create's menus for now (activityBank PAUSED); the wiring is kept and tested.
  const step = steps.find((s) => s.id === "A1")!;
  assert.ok(!steps.some((s) => s.menu?.some((m) => m.id === "label_photo")));
  assert.ok(canCarryPhoto({ ...step, menu: [{ id: "label_photo", name: "Label the photo", kind: "activity", type: "match_sort", what: "", printed: false }] }, "label_photo"));
  const label = { type: "match_sort", mode: "label", labels: [{ text: "a" }, { text: "b" }, { text: "c" }] };
  const data = { slots: [{ step: step.id, host: { ...label }, screen1: { ...label }, screen2: { ...label } }] };
  const plan = { lesson: { title: "", description: "" }, case: "", key_ideas: [], opening_question: { question: "", options: [], answer: null }, steps: [{ step: step.id, activity: "label_photo", name: "x", what: "x", photo: "car engine" }] };
  const out = withPlanPhotos(data, plan) as { slots: Record<string, Record<string, unknown>>[] };
  for (const k of ["host", "screen1", "screen2"]) assert.equal(out.slots[0][k].image_search, "car engine");
  // The clock's placeholder does not search for it before the labels exist.
  const placeholder = planToData(plan, steps) as { slots: { host: Record<string, unknown> }[] };
  assert.equal(placeholder.slots[0].host.image_search, undefined);
});

test("storyFrom: the plan's story as soon as its steps start, and nothing before", () => {
  const head = '{"lesson":{"title":"Fire safety","description":"x"},"case":"Sam at the depot","key_ideas":["a","b"],"opening_question":{"question":"Who checks the exits?","options":["Everyone","The manager"],"answer":0},';
  assert.equal(storyFrom(head), null);
  const story = storyFrom(`${head}\n  "steps": [ {"step":"L1"`);
  assert.equal((story?.opening_question as { question: string }).question, "Who checks the exits?");
  assert.equal(story?.case, "Sam at the depot");
  assert.equal(storyFrom('{"lesson":{"title":"x"},"steps":['), null);
});

test("planForWriters lists only the decided steps of an early plan", () => {
  const plan = {
    lesson: { title: "T", description: "" }, case: "c", key_ideas: ["k"],
    opening_question: { question: "Q?", options: ["a", "b"], answer: 0 },
    steps: [
      { step: "L1", activity: "x", name: "Starter", what: "w" },
      { step: "L2", activity: null, name: "Aims", what: "w" },
    ],
  } as never;
  const early = planForWriters(plan, new Set(["L2"]));
  assert.ok(early.includes("still being planned"));
  assert.ok(!early.includes("L1: x"));
  assert.ok(planForWriters(plan).includes("L1: x"));
});

test("pickCast gives three different names, never Tariq, and the plan asks for them", () => {
  const cast = pickCast(3, () => 0.5);
  assert.equal(new Set(cast).size, 3);
  assert.ok(!cast.includes("Tariq"));
  assert.ok(planRequest(steps, flags, ["Amara", "Leon", "Kasia"]).includes("Amara, Leon, Kasia"));
});
