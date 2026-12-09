import { test } from "node:test";
import assert from "node:assert/strict";
import { contentSchema, gameShapeIssues, isAnswerCollecting } from "./sessionSchema";
import { deriveEndBehaviour } from "./sessionRepair";
import { validateAgentBuild } from "./agentValidate";

const card = (text: string) => ({ text });
const ok = (c: unknown) => contentSchema.safeParse(c).success && gameShapeIssues(c).length === 0;

test("the five solo games parse within their limits and are refused outside them", () => {
  const pairs = (n: number) => Array.from({ length: n }, (_, i) => ({ left: card(`l${i}`), right: card(`r${i}`) }));
  assert.ok(ok({ type: "match_sort", mode: "match", pairs: pairs(6) }));
  assert.ok(!ok({ type: "match_sort", mode: "match", pairs: pairs(2) }));
  assert.ok(!ok({ type: "match_sort", mode: "match", pairs: pairs(11) }));
  assert.ok(!ok({ type: "match_sort", mode: "match" }), "a match needs its pairs");
  const group = (name: string, n: number) => ({ name, items: Array.from({ length: n }, (_, i) => card(`${name}${i}`)) });
  assert.ok(ok({ type: "match_sort", mode: "sort", groups: [group("a", 3), group("b", 3)] }));
  assert.ok(!ok({ type: "match_sort", mode: "sort", groups: [group("a", 2)] }), "two groups at least");
  assert.ok(!ok({ type: "match_sort", mode: "sort", groups: [group("a", 8), group("b", 8), group("c", 2)] }), "16 cards at most in all");
  assert.ok(!ok({ type: "match_sort", mode: "sort", groups: [{ name: "a", items: [card("x"), card("y")] }, { name: "b", items: [card("x"), card("z")] }] }), "a card in two groups");
  assert.ok(!ok({ type: "match_sort", mode: "match", pairs: [{ left: {}, right: card("r") }, ...pairs(3)] }), "an empty card");

  assert.ok(ok({ type: "rank_order", items: [card("a"), card("b"), card("c")] }));
  assert.ok(!ok({ type: "rank_order", items: [card("a"), card("b")] }));
  assert.ok(!ok({ type: "rank_order", items: [card("a"), card("b"), card("a")] }), "the same words twice");

  assert.ok(ok({ type: "closest_number", question: "How many?", answer: 42, unit: "minutes" }));
  assert.ok(!ok({ type: "closest_number", question: "How many?", answer: "42" }));
  assert.ok(!ok({ type: "closest_number", question: "How many?", answer: Infinity }));

  const deck = (n: number) => Array.from({ length: n }, (_, i) => ({ a: card(`${i}`) }));
  assert.ok(ok({ type: "pairs_game", pairs: deck(4) }));
  assert.ok(!ok({ type: "pairs_game", pairs: deck(3) }));
  assert.ok(!ok({ type: "pairs_game", pairs: deck(17) }));

  assert.ok(ok({ type: "anagram", words: [{ word: "kettle", clue1: "boils water" }] }));
  assert.ok(!ok({ type: "anagram", words: [] }));
  assert.ok(!ok({ type: "anagram", words: [{ word: "k" }] }));
  assert.ok(!ok({ type: "anagram", words: Array.from({ length: 9 }, () => ({ word: "kettle" })) }));
});

test("a game is answer-collecting, and the host's game is copied to both touch screens", () => {
  for (const t of ["match_sort", "rank_order", "closest_number", "pairs_game", "anagram"]) assert.ok(isAnswerCollecting(t), t);
  assert.equal(deriveEndBehaviour({ host: { type: "anagram" }, screen2: { type: "anagram" } }), "screen2_submit");
  const game = { type: "anagram", words: [{ word: "kettle", clue1: "boils water" }] };
  const slot = (host: unknown, s1: unknown) => ({ name: "Words", lead_phase: "Apply", duration_mins: 5, recipe: "AGENT", host, screen1: s1, screen2: s1 });
  const filler = (n: number) => ({ name: `s${n}`, lead_phase: "Launch", duration_mins: 5, recipe: "AGENT", host: { type: "countdown_timer", duration_secs: 300 }, screen1: { type: "countdown_timer", duration_secs: 300 }, screen2: { type: "countdown_timer", duration_secs: 300 } });
  const r = validateAgentBuild({
    lesson: { title: "Test", level: "Level 1" },
    teaching_notes: {},
    slots: [filler(1), filler(2), { ...slot(game, { type: "waiting" }), lead_phase: "Apply" }],
  });
  assert.ok(r.ok, JSON.stringify(r));
  if (r.ok) {
    const s = r.draft.session.slots[2];
    assert.equal(s.screen1.type, "anagram");
    assert.equal(s.screen2.type, "anagram");
  }
});
