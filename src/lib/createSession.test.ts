import { test } from "node:test";
import assert from "node:assert/strict";
import { checkWithPicks, choicesOf, chosenScreens, isOfferedSwap, levelText, photoResults, planToData, printablesFor, withBrokenSlidesPlain, withOfferedSwaps, withOneSwap, withPhotos, withPicks, withSwaps, withWrittenSlot } from "./createSession";
import { tidyPlan } from "../../supabase/functions/_shared/sessionPlan";
import { planSession } from "../../supabase/functions/_shared/sessionShapes";

const slot = (step: string, activity: string, alts: string[]) => ({
  step,
  activity,
  name: activity,
  kind: "paper",
  host: { type: "designed_slide", title: activity },
  screen1: { type: "designed_slide", title: activity },
  screen2: { type: "designed_slide", title: activity },
  teacher_says: `say ${activity}`,
  watch_for: "w",
  alternatives: alts.map((a) => ({
    activity: a,
    name: a,
    kind: "talk",
    host: { type: "designed_slide", title: a },
    screen1: { type: "designed_slide", title: a },
    screen2: { type: "designed_slide", title: a },
    teacher_says: `say ${a}`,
    watch_for: "w",
  })),
});

const raw = {
  slots: [
    slot("L1", "picture_puzzle", ["one_word", "odd_one_out"]),
    slot("A1", "diamond_nine", ["case_file", "sort_piles"]),
  ],
  printables: [
    { step: "A1", activity: "diamond_nine", title: "Nine cards", items: ["a", "b"] },
    { step: "A1", activity: "case_file", title: "Exhibits", items: ["a", "b"] },
  ],
};

test("a step has its own activity and two swaps, in order", () => {
  assert.deepEqual(
    choicesOf(raw.slots[1]).map((c) => c.activity),
    ["diamond_nine", "case_file", "sort_piles"],
  );
});

test("a pick puts the swap in the slot and keeps the other two as its swaps", () => {
  const d = withPicks(raw, { A1: 2 });
  const a1 = d.slots!.find((s) => s.step === "A1")!;
  assert.equal(a1.activity, "sort_piles");
  assert.equal(a1.teacher_says, "say sort_piles");
  assert.deepEqual(
    (a1.alternatives as { activity: string }[]).map((a) => a.activity),
    ["diamond_nine", "case_file"],
  );
  assert.equal(d.slots!.find((s) => s.step === "L1")!.activity, "picture_puzzle");
  assert.equal(raw.slots[1].activity, "diamond_nine", "the original is not changed");
});

test("printed resources follow the choice", () => {
  assert.deepEqual(
    printablesFor(raw, {}).map((p) => p.title),
    ["Nine cards"],
  );
  assert.deepEqual(
    printablesFor(raw, { A1: 1 }).map((p) => p.title),
    ["Exhibits"],
  );
  assert.deepEqual(printablesFor(raw, { A1: 2 }), []);
});

test("ESOL is added at Pre-Entry, Entry and Level 1 only", () => {
  assert.equal(levelText("Entry 2", true), "ESOL Entry 2");
  assert.equal(levelText("Pre-Entry", true), "ESOL Pre-Entry");
  assert.equal(levelText("Level 1", true), "ESOL Level 1");
  assert.equal(levelText("Level 2", true), "Level 2");
  assert.equal(levelText("Entry 1", false), "Entry 1");
});

test("the screens to find photos for are the chosen activities' own, so filling them fills the session", () => {
  const data = JSON.parse(JSON.stringify(raw));
  data.slots[1].host.image_search = "nine cards on a table";
  data.slots[1].alternatives[0].host.image_search = "a case file";
  const first = chosenScreens(data, {});
  assert.equal(first.filter((c) => c.image_search).length, 1);
  first.find((c) => c.image_search)!.image_url = "https://example.test/a.jpg";
  assert.equal(data.slots[1].host.image_url, "https://example.test/a.jpg");
  // After a swap, the swapped-in activity's photo is the one wanted.
  const swapped = chosenScreens(data, { A1: 1 });
  assert.deepEqual(
    swapped.filter((c) => c.image_search).map((c) => c.image_search),
    ["a case file"],
  );
});

test("swaps written after the session go into their steps, with their printed pieces, keeping photos already found", () => {
  const data = JSON.parse(JSON.stringify(raw));
  data.slots[1].alternatives = [];
  data.slots[1].host.image_url = "https://example.test/found.jpg";
  const merged = withSwaps(
    data,
    { A1: [{ activity: "sort_piles", name: "Sort", host: { type: "designed_slide", title: "s" }, screen1: { type: "designed_slide", title: "s" } }] },
    [
      { step: "A1", activity: "sort_piles", title: "Sort cards", items: ["a"] },
      { step: "A1", activity: "diamond_nine", title: "Listed already", items: ["b"] },
    ],
  );
  assert.equal((merged.slots![1].alternatives as unknown[]).length, 1);
  assert.equal((merged.slots![1].host as { image_url?: string }).image_url, "https://example.test/found.jpg");
  assert.deepEqual(merged.printables!.map((p) => p.title), ["Nine cards", "Exhibits", "Sort cards"]);
});

test("a photo found while the swaps arrived lands on every screen that asked for it", () => {
  const data = JSON.parse(JSON.stringify(raw));
  data.slots[1].host.image_search = "Anglo-Saxon brooch";
  data.slots[1].alternatives[0].host.image_search = "anglo-saxon brooch";
  const searched = JSON.parse(JSON.stringify(data));
  searched.slots[1].host.image_url = "https://example.test/brooch.jpg";
  const found = photoResults(chosenScreens(searched, {}));
  const merged = withPhotos(withSwaps(data, {}), found);
  assert.equal((merged.slots![1].host as { image_url?: string }).image_url, "https://example.test/brooch.jpg");
  assert.equal((merged.slots![1].alternatives as { host: { image_url?: string } }[])[0].host.image_url, "https://example.test/brooch.jpg");
});

test("a written slide turns its planned step into the real slide, keeping the plan's name", () => {
  const steps = planSession("talk", 60, { topicType: "judgement", printed: true, noVideo: true, level: "Level 2" });
  const { plan } = tidyPlan(
    { steps: steps.map((p) => ({ step: p.id, activity: p.menu?.[0].id ?? null, name: `Name ${p.id}`, what: `Line ${p.id}`, ...(p.id === "L2" ? { photo: "hair salon interior" } : {}) })) },
    steps,
  );
  let data = planToData(plan, steps) as unknown;
  const slot = {
    step: "L2",
    name: "Written name",
    host: { type: "designed_slide", layout: "split", title: "By the end you can", points: ["a", "b", "c"] },
    screen1: { type: "designed_slide", layout: "question", title: "Which is hardest?", text: "Tell your partner." },
    screen2: { type: "designed_slide", layout: "question", title: "Different", text: "x" },
    teacher_says: "Read the aims.",
    watch_for: "Who hesitates.",
  };
  data = withWrittenSlot(data, slot, plan);
  const got = (data as { slots: Record<string, unknown>[] }).slots.find((s) => s.step === "L2")!;
  assert.equal(got.written, true);
  assert.equal(got.pending, false);
  assert.equal((got.host as { title: string }).title, "By the end you can");
  assert.equal((got.host as { image_search: string }).image_search, "hair salon interior");
  assert.deepEqual(got.screen2, got.screen1, "learner screen 2 is made the same as 1");
  // The other steps are untouched, and a slide for a step that is not there is ignored.
  const other = (data as { slots: Record<string, unknown>[] }).slots.find((s) => s.step === "L1")!;
  assert.equal(other.written, undefined);
  assert.equal(((withWrittenSlot(data, { step: "ZZ", host: {} }, plan) as { slots: unknown[] }).slots).length, steps.length);
});

test("the planned photo is asked for from the start, and a photo found meanwhile survives the real slide", () => {
  const steps = planSession("talk", 60, { topicType: "judgement", printed: true, noVideo: true, level: "Entry 2" });
  const { plan } = tidyPlan(
    { steps: steps.map((p) => ({ step: p.id, activity: p.menu?.[0].id ?? null, name: `Name ${p.id}`, what: `Line ${p.id}`, ...(p.id === "E1" ? { photo: "student alone with phone" } : {}) })) },
    steps,
  );
  let data = planToData(plan, steps) as unknown;
  const e1 = () => ((data as { slots: Record<string, unknown>[] }).slots.find((s) => s.step === "E1")!.host as Record<string, unknown>);
  assert.equal(e1().image_search, "student alone with phone", "the card can say a photo is coming");
  // The search finds it while the slides are written.
  e1().image_url = "https://example.test/found.jpg";
  data = withWrittenSlot(
    data,
    { step: "E1", host: { type: "designed_slide", layout: "split", title: "Sam", points: ["a"], image_search: "student alone with phone" }, screen1: { type: "designed_slide", layout: "question", title: "q" }, teacher_says: "x", watch_for: "y" },
    plan,
  );
  assert.equal(e1().image_url, "https://example.test/found.jpg");
});

test("swaps are offered from the plan and written one at a time when picked", () => {
  const steps = planSession("talk", 60, { topicType: "judgement" });
  const { plan } = tidyPlan(
    { steps: steps.map((p) => ({ step: p.id, activity: p.menu?.[0].id ?? null, name: `Name ${p.id}`, what: `Line ${p.id}`, swaps: p.menu?.slice(1, 3).map((m) => m.id) })) },
    steps,
  );
  const swapStep = steps.find((p) => p.swap)!;
  const named = plan.steps.find((s) => s.step === swapStep.id)!.swaps!;
  assert.equal(named.length, 2);
  let data = withOfferedSwaps(planToData(plan, steps), plan, steps) as unknown;
  const at = () => (data as { slots: Record<string, unknown>[] }).slots.find((s) => s.step === swapStep.id)!;
  // Both offers show as choices, neither written yet.
  const offers = choicesOf(at()).slice(1);
  assert.equal(offers.length, 2);
  assert.ok(offers.every((c) => isOfferedSwap(c)));
  assert.deepEqual(offers.map((c) => c.activity), named);
  // A written slide keeps its offers.
  data = withWrittenSlot(data, { step: swapStep.id, host: { type: "designed_slide", title: "Real" }, screen1: { type: "designed_slide", title: "R" }, screen2: { type: "designed_slide", title: "R" } }, plan);
  assert.equal(choicesOf(at()).length, 3);
  // Picked: marked as writing, then the written one takes its place.
  data = withOneSwap(data, swapStep.id, named[1], null, [], true);
  assert.equal(choicesOf(at())[2].swap_writing, true);
  const alt = { name: "Written swap", kind: "paper", host: { type: "designed_slide", title: "S" }, screen1: { type: "designed_slide", title: "S1" }, screen2: { type: "designed_slide", title: "S1" }, teacher_says: "t" };
  data = withOneSwap(data, swapStep.id, named[1], alt, [{ step: swapStep.id, activity: named[1], title: "Cards", items: ["a"] }, { step: "OTHER", activity: "x", title: "No" }]);
  const after = choicesOf(at());
  assert.equal(isOfferedSwap(after[1]), true);
  assert.equal(isOfferedSwap(after[2]), false);
  assert.equal(after[2].name, "Written swap");
  assert.equal(after[2].activity, named[1]);
  const printed = (data as { printables: { title: string }[] }).printables.map((p) => p.title);
  assert.deepEqual(printed, ["Cards"]);
  // Failed: the offer stays to be picked again.
  data = withOneSwap(data, swapStep.id, named[0], null, [], false);
  assert.equal(isOfferedSwap(choicesOf(at())[1]), true);
  assert.equal(choicesOf(at())[1].swap_writing, false);
});

test("a saved sample with its swaps only offered passes the swap check and saves no offer", async () => {
  const all = (await import("../dev/createSamples.json")).default as unknown as Record<string, { data: { slots: Record<string, unknown>[] }; plan?: unknown }>;
  const steps = planSession("talk", 60, { topicType: "judgement", noVideo: true, safetyCritical: true, printed: true });
  const data = JSON.parse(JSON.stringify(all.talk.data)) as { slots: Record<string, unknown>[] };
  for (const s of data.slots) {
    if (!Array.isArray(s.alternatives)) continue;
    s.alternatives = (s.alternatives as Record<string, unknown>[]).map((a) => ({ ...a, pending_swap: true }));
  }
  const reply = { data, plan: steps, flags: { topicType: "judgement" as const, noVideo: true, safetyCritical: true, printed: true }, videos: [] };
  const check = checkWithPicks(reply, {});
  assert.ok(!check.problems.some((p) => /swaps ready/.test(p)), check.problems.join("; "));
  assert.ok(check.meta.every((m) => m.alts.length === 0));
});

test("one broken slide is caught on its own, and every good sample slide passes", async () => {
  const { slideIssues } = await import("./shapedSession");
  const all = (await import("../dev/createSamples.json")).default as unknown as Record<string, { data: { slots: Record<string, unknown>[] } }>;
  for (const shape of ["race", "talk", "make"] as const) {
    const steps = planSession(shape, 60, { topicType: "judgement", noVideo: true, safetyCritical: true, printed: true });
    for (const s of all[shape].data.slots) {
      assert.deepEqual(slideIssues(s, steps), [], `${shape} ${String(s.step)}`);
      for (const a of (s.alternatives as Record<string, unknown>[] | undefined) ?? []) assert.deepEqual(slideIssues({ ...a, step: s.step }, steps), [], `${shape} ${String(s.step)} swap`);
    }
  }
  const steps = planSession("talk", 60, { topicType: "judgement" });
  const good = all.talk.data.slots[5];
  assert.ok(slideIssues({ ...good, screen1: { type: "made_up" } }, steps).length);
  assert.ok(slideIssues({ ...good, host: { type: "voting", question: "Q" } }, steps).length);
  assert.ok(slideIssues({ ...good, host: { type: "match_sort", mode: "match", pairs: [] } }, steps).length);
  assert.ok(slideIssues({ step: "E3" }, steps).length);
});

test("a whole session with a broken slide and a broken swap still opens", async () => {
  const all = (await import("../dev/createSamples.json")).default as unknown as Record<string, { data: { slots: Record<string, unknown>[] } }>;
  const steps = planSession("talk", 60, { topicType: "judgement", noVideo: true, safetyCritical: true, printed: true });
  const data = JSON.parse(JSON.stringify(all.talk.data)) as { slots: Record<string, unknown>[] };
  data.slots[5].host = { type: "voting", question: "Q" };
  const swapStep = data.slots.find((s) => Array.isArray(s.alternatives) && (s.alternatives as unknown[]).length)!;
  (swapStep.alternatives as Record<string, unknown>[])[0].screen1 = { type: "made_up" };
  const reply = { data, plan: steps, flags: { topicType: "judgement" as const, noVideo: true, printed: true }, videos: [] };
  assert.equal(checkWithPicks(reply, {}).draft, null);
  const safe = withBrokenSlidesPlain(data, steps);
  assert.deepEqual(safe.fixed, [String(data.slots[5].step)]);
  assert.ok(checkWithPicks({ ...reply, data: safe.data }, {}).draft);
});

test("ESOL Level 1 gets its own wording, Entry ESOL keeps the picture-per-word wording", async () => {
  const { flagsForPrompt: flagLines } = await import("../../supabase/functions/_shared/sessionShapes");
  const l1 = flagLines({ esol: true, level: "ESOL Level 1" } as never, "race");
  const e2 = flagLines({ esol: true, level: "ESOL Entry 2" } as never, "race");
  assert.ok(l1.includes("ESOL LEVEL 1"));
  assert.ok(!l1.includes("Every new word has a picture"));
  assert.ok(e2.includes("Every new word has a picture"));
});

test("splitLevel turns the outline's level for a deck back into a level and the ESOL tick", async () => {
  const { splitLevel } = await import("./createSession");
  const fb = { level: "Level 1" as const, esol: false };
  assert.deepEqual(splitLevel("ESOL Entry 2", fb), { level: "Entry 2", esol: true });
  assert.deepEqual(splitLevel("Level 3", fb), { level: "Level 3", esol: false });
  assert.deepEqual(splitLevel("ESOL Level 3", fb), { level: "Level 3", esol: false });
  assert.deepEqual(splitLevel("Year 9", fb), fb);
  assert.deepEqual(splitLevel(undefined, fb), fb);
});
