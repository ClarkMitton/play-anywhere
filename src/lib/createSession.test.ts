import { test } from "node:test";
import assert from "node:assert/strict";
import { choicesOf, chosenScreens, levelText, printablesFor, withPicks } from "./createSession";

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

test("ESOL is added only at Pre-Entry and Entry", () => {
  assert.equal(levelText("Entry 2", true), "ESOL Entry 2");
  assert.equal(levelText("Pre-Entry", true), "ESOL Pre-Entry");
  assert.equal(levelText("Level 1", true), "Level 1");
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
