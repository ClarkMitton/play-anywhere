import { test } from "node:test";
import assert from "node:assert/strict";
import { groupSteps, splitBatches, revealable, writeSlides, type BatchCall } from "./slideBatches";
import { failedSteps, failSlot, retryingSlot, skeletonData, unfinishedSteps, withBatchFields, withWrittenSlot } from "./createSession";
import { includesFirst, keepOnly, onlyIds, onlyInstruction, partialIssues } from "../../supabase/functions/_shared/partialSlots";
import { planSession } from "../../supabase/functions/_shared/sessionShapes";

const ids = (n: number) => Array.from({ length: n }, (_, i) => `S${i + 1}`);
const slot = (step: string) => ({
  step,
  name: step,
  host: { type: "designed_slide", title: step },
  screen1: { type: "designed_slide", title: step },
  screen2: { type: "designed_slide", title: step },
  teacher_says: "x",
  watch_for: "y",
});

test("batches: a small first one, then about three, in clock order, none lost", () => {
  const all = ids(14);
  const b = splitBatches(all);
  assert.deepEqual(b[0], ["S1", "S2"]);
  assert.ok(b.slice(1).every((x) => x.length >= 2 && x.length <= 4));
  assert.deepEqual(b.flat(), all);
  assert.deepEqual(splitBatches(ids(1)), [["S1"]]);
  assert.deepEqual(splitBatches([]), []);
  assert.deepEqual(splitBatches(ids(6)).flat(), ids(6));
});

test("a slide is held until every earlier step is shown", () => {
  const order = ids(5);
  const shown = new Set<string>();
  // S3 and S2 are written, S1 is not: nothing may show.
  assert.deepEqual(revealable(order, shown, new Set(["S3", "S2"])), []);
  // S1 arrives: S1, S2, S3 go in clock order and S4 waits.
  assert.deepEqual(revealable(order, shown, new Set(["S1", "S2", "S3"])), ["S1", "S2", "S3"]);
  shown.add("S1");
  assert.deepEqual(revealable(order, shown, new Set(["S1", "S2", "S3", "S5"])), ["S2", "S3"]);
  // A step given up on does not hold the rest back.
  assert.deepEqual(revealable(order, new Set(["S1", "S2"]), new Set(["S3", "S5"])), ["S3"]);
});

test("every batch is asked at once, at most four in flight", async () => {
  let flying = 0;
  let most = 0;
  const call: BatchCall = async (want, on) => {
    flying++;
    most = Math.max(most, flying);
    await new Promise((r) => setTimeout(r, 5));
    for (const id of want) on(slot(id));
    flying--;
    return { ok: true, slots: want.map(slot), fields: {} };
  };
  const got: string[] = [];
  const { failed } = await writeSlides({ ids: ids(14), call, onSlot: (s) => got.push(String(s.step)) });
  assert.deepEqual(failed, []);
  assert.equal(got.length, 14);
  assert.equal(new Set(got).size, 14);
  assert.ok(most <= 4 && most > 1, `in flight ${most}`);
});

test("a stuck batch is asked again for only the steps it did not deliver, and the rest is not restarted", async () => {
  const asked: string[][] = [];
  const call: BatchCall = async (want, on) => {
    asked.push(want);
    if (want.join() === "S3,S4,S5" && asked.filter((a) => a.join() === "S3,S4,S5").length === 1) {
      on(slot("S3")); // one slide came, then the call went quiet and was stopped
      return { ok: false, error: "The slides stopped coming." };
    }
    for (const id of want) on(slot(id));
    return { ok: true, slots: want.map(slot), fields: {} };
  };
  const got: string[] = [];
  const { failed } = await writeSlides({ ids: ids(8), call, onSlot: (s) => got.push(String(s.step)) });
  assert.deepEqual(failed, []);
  assert.deepEqual(asked.filter((a) => a.includes("S1") || a.includes("S2")), [["S1", "S2"]], "the first batch was asked once");
  assert.deepEqual(asked.filter((a) => a.includes("S4")), [["S3", "S4", "S5"], ["S4", "S5"]]);
  assert.equal(got.filter((x) => x === "S3").length, 1, "a slide is handed over once");
});

test("a batch that always fails is reported by step; the others finish", async () => {
  const call: BatchCall = async (want, on) => {
    if (want.includes("S3")) return { ok: false, error: "no answer" };
    for (const id of want) on(slot(id));
    return { ok: true, slots: want.map(slot), fields: {} };
  };
  const lost: string[] = [];
  const got: string[] = [];
  const { failed } = await writeSlides({ ids: ids(6), call, onSlot: (s) => got.push(String(s.step)), onFailed: (x) => lost.push(...x) });
  // A last batch of one joins the one before, so S3 to S6 are one batch.
  assert.deepEqual(failed, ["S3", "S4", "S5", "S6"]);
  assert.deepEqual(lost, ["S3", "S4", "S5", "S6"]);
  assert.deepEqual(got.sort(), ["S1", "S2"]);
});

test("a stopped build asks for nothing more", async () => {
  const stop = new AbortController();
  let calls = 0;
  const call: BatchCall = async () => {
    calls++;
    stop.abort();
    return { ok: false, error: "Stopped." };
  };
  await writeSlides({ ids: ids(10), call, onSlot: () => {}, signal: stop.signal, inFlight: 1 });
  assert.equal(calls, 1);
});

test("slides merge into the clock by step id and the session keeps today's shape", () => {
  const steps = planSession("race", 60, { topicType: "method", printed: true, noVideo: true, level: "Level 1" });
  let data: unknown = skeletonData(steps);
  const second = steps[1].id;
  data = withWrittenSlot(data, slot(second));
  const d = data as { slots: { step: string; written?: boolean; pending?: boolean }[] };
  assert.equal(d.slots.find((s) => s.step === second)?.written, true);
  assert.equal(d.slots[0].pending, true, "the other steps wait");
  data = withBatchFields(data, { teaching_notes: { rationale: "r" }, printables: [{ step: second, activity: "a", title: "T", items: ["i"] }] }, [second], { aims: ["a", "b", "c"], level: "Level 1", title: "Title" });
  const r = data as { lesson: { title: string; level: string }; aims: string[]; teaching_notes: { rationale: string }; printables: unknown[] };
  assert.equal(r.lesson.title, "Title");
  assert.deepEqual(r.aims, ["a", "b", "c"]);
  assert.equal(r.teaching_notes.rationale, "r");
  assert.equal(r.printables.length, 1);
  // A resend's printed pieces replace the earlier ones for the same step.
  data = withBatchFields(data, { printables: [{ step: second, activity: "a", title: "T2", items: ["i"] }] }, [second], { aims: ["a", "b", "c"], level: "Level 1" });
  assert.equal((data as { printables: { title: string }[] }).printables.length, 1);
  assert.equal((data as { printables: { title: string }[] }).printables[0].title, "T2");
});

test("a failed step is marked, blocks saving until written, and clears when it is", () => {
  const steps = planSession("race", 60, { topicType: "method", printed: true, noVideo: true, level: "Level 1" });
  let data: unknown = failSlot(skeletonData(steps), steps[2].id);
  assert.deepEqual(failedSteps(data), [steps[2].id]);
  assert.deepEqual(unfinishedSteps(data), [steps[2].id]);
  data = retryingSlot(data, steps[2].id);
  assert.deepEqual(failedSteps(data), []);
  assert.deepEqual(unfinishedSteps(data), [steps[2].id]);
  data = withWrittenSlot(data, slot(steps[2].id));
  assert.deepEqual(unfinishedSteps(data), []);
});

test("server: only keeps the plan's steps in clock order, once each", () => {
  const steps = planSession("race", 60, { topicType: "method", printed: true, noVideo: true, level: "Level 1" });
  const a = steps[3].id;
  const b = steps[1].id;
  assert.deepEqual(onlyIds([a, b, a, "nope"], steps), [b, a]);
  assert.deepEqual(onlyIds("x", steps), []);
  assert.equal(includesFirst([steps[0].id, b], steps), true);
  assert.equal(includesFirst([b], steps), false);
  assert.ok(onlyInstruction([b, a], true).includes("teaching_notes"));
  assert.ok(!onlyInstruction([b, a], false).includes('"teaching_notes": {'));
});

test("server: a partial reply is checked only for the steps asked for", () => {
  // No lesson title, no other steps: fine for a batch.
  assert.deepEqual(partialIssues({ slots: [slot("S1"), slot("S2")] }, ["S1", "S2"]), []);
  assert.deepEqual(partialIssues({ slots: [slot("S1")] }, ["S1", "S2"]), ["step S2 is missing"]);
  const bad = { slots: [{ ...slot("S1"), screen1: {} }] };
  assert.deepEqual(partialIssues(bad, ["S1"]), ["S1.screen1 has no type"]);
  assert.deepEqual(partialIssues(null, ["S1"]), ["the reply was not a JSON object"]);
  const kept = keepOnly({ teaching_notes: { rationale: "r" }, printables: [{ step: "S1" }, { step: "S9" }], slots: [slot("S2"), slot("S1"), slot("S9")] }, ["S1", "S2"], false);
  assert.deepEqual((kept.slots as { step: string }[]).map((s) => s.step), ["S1", "S2"]);
  assert.equal((kept.printables as unknown[]).length, 1);
  assert.equal("teaching_notes" in kept, false);
  assert.equal("teaching_notes" in keepOnly({ teaching_notes: { rationale: "r" }, slots: [] }, [], true), true);
});

test("a slide that is not accepted is asked for again alone, and fails only that step if it never comes right", async () => {
  const asked: string[][] = [];
  const call = async (want: string[], on: (s: Record<string, unknown>) => void) => {
    asked.push(want);
    for (const id of want) on({ step: id, bad: id === "S3" || (id === "S5" && asked.length === 1) });
    return { ok: true as const, slots: [], fields: {} };
  };
  const got: string[] = [];
  const lost: string[] = [];
  const all = ["S1", "S2", "S3", "S4", "S5", "S6"];
  const { failed } = await writeSlides({ ids: all, batches: [all], inFlight: 1, call, accept: (s) => !s.bad, onSlot: (s) => got.push(String(s.step)), onFailed: (x) => lost.push(...x) });
  assert.deepEqual(asked, [all, ["S3", "S5"], ["S3"]]);
  assert.deepEqual(got.sort(), ["S1", "S2", "S4", "S5", "S6"]);
  assert.deepEqual(failed, ["S3"]);
  assert.deepEqual(lost, ["S3"]);
});

test("groupSteps: bookends together, then the opening and teaching, then the tasks and ending", () => {
  const order = ["L1", "L2", "L3", "E1", "E2", "E3", "E4", "A1", "A2", "A3", "D1", "D2", "D3", "D4"];
  assert.deepEqual(groupSteps(order), [
    ["L2", "L3", "D3", "D4"],
    ["L1", "E1", "E2", "E3", "E4"],
    ["A1", "A2", "A3", "D1", "D2"],
  ]);
  assert.deepEqual(groupSteps(["L1", "E1"]), [["L1", "E1"]]);
});
