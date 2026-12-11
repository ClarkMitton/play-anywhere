import { test } from "node:test";
import assert from "node:assert/strict";
import { ILLUSTRATIONS, illustrationUrl, matchIllustrations, wordsOf } from "./illustrations";

test("every illustration has a unique id, a kind that matches its id, and words", () => {
  const ids = ILLUSTRATIONS.map((i) => i.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const i of ILLUSTRATIONS) {
    assert.equal(i.kind, i.id.startsWith("s-") ? "scene" : "spot", i.id);
    assert.ok(i.words.length >= 3, i.id);
    assert.ok(i.alt.length > 5, i.id);
  }
});

test("addresses use the sizes that were stored", () => {
  const base = "https://x.supabase.co";
  assert.equal(illustrationUrl("s-salon", "host", base), `${base}/storage/v1/object/public/lesson-media/lessons/illustrations/s-salon-host.jpg`);
  assert.equal(illustrationUrl("s-salon", "small", base).endsWith("s-salon-small.jpg"), true);
  assert.equal(illustrationUrl("o-laptop", "host", base).endsWith("o-laptop-learner.jpg"), true);
  assert.equal(illustrationUrl("o-laptop", "small", base).endsWith("o-laptop-small.jpg"), true);
});

test("words: lower case, plurals trimmed, small words dropped", () => {
  assert.deepEqual(wordsOf("Talk to your Partners!"), ["talk", "partner"]);
});

test("matching finds the right picture and never a near miss", () => {
  assert.equal(matchIllustrations("A hairdressing salon with a client")[0].id, "s-salon");
  assert.equal(matchIllustrations("Talk to your partner about it", { kind: "scene" })[0].id, "s-pair-talk");
  assert.equal(matchIllustrations("washing hands for food hygiene")[0].id, "s-handwash");
  assert.equal(matchIllustrations("timer", { kind: "spot" })[0].id, "o-timer");
  // "-ing" is trimmed, so "playing" finds "play" (first live test, 11 Dec 2026).
  assert.ok(matchIllustrations("child playing with building blocks").some((i) => i.id === "s-childcare-out"));
  assert.equal(matchIllustrations("shopping at the shop till")[0].id, "s-retail");
  assert.deepEqual(matchIllustrations("the French revolution and Napoleon"), []);
  assert.deepEqual(matchIllustrations("nuclear power station reactor"), []);
});
