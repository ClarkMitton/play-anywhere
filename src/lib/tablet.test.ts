import { test } from "node:test";
import assert from "node:assert/strict";
import { iconFor, latestPerLearner, sendMessage } from "./tablet";

test("each tablet counts once, with its latest answer", () => {
  const rows = [
    { participant_id: "a", v: 1 },
    { participant_id: "b", v: 2 },
    { participant_id: "a", v: 3 },
    { participant_id: null, v: 4 },
    { participant_id: null, v: 5 },
  ];
  assert.deepEqual(latestPerLearner(rows).map((r) => r.v), [2, 3, 4, 5]);
});

test("room screens without learners keep every answer", () => {
  const rows: { v: number; participant_id?: string | null }[] = [{ v: 1 }, { v: 2 }];
  assert.equal(latestPerLearner(rows).length, 2);
});

test("blocked and paused answers get a plain message; ok gets none", () => {
  assert.equal(sendMessage("ok"), null);
  assert.match(sendMessage("blocked") ?? "", /isn't allowed/);
  assert.match(sendMessage("paused") ?? "", /paused/);
  assert.match(sendMessage("failed") ?? "", /Try again/);
});

test("every animal has a picture, and unknown ones get a star", () => {
  assert.equal(iconFor("Otter"), "🦦");
  assert.equal(iconFor("Lobster"), "🦞");
  assert.equal(iconFor("Nothing"), "⭐");
});
