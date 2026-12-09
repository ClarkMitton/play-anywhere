import { test } from "node:test";
import assert from "node:assert/strict";
import {
  boardOf, closestFirst, gameKey, gameProblem, gridFor, latestPerPlayer, pairsDeck, rankScore, readNumber, scramble, seededShuffle, shuffleAway,
  type MatchSortContent, type PairsGameContent,
} from "./games";

test("a match board turns pairs into partners; identical partners become one", () => {
  const c: MatchSortContent = { type: "match_sort", mode: "match", pairs: [
    { left: { text: "Paris" }, right: { text: "Europe" } },
    { left: { text: "Rome" }, right: { text: "Europe" } },
    { left: { text: "Lima" }, right: { text: "South America" } },
  ] };
  const b = boardOf(c);
  assert.equal(b.targets.length, 2);
  assert.equal(b.items.length, 3);
  assert.equal(b.items[0].target, b.items[1].target);
  assert.equal(b.once, false, "two cards share Europe, so a partner can take more than one");
});

test("a sort board has a target per group", () => {
  const c: MatchSortContent = { type: "match_sort", mode: "sort", groups: [
    { name: "Hot", items: [{ text: "Sun" }, { text: "Oven" }] },
    { name: "Cold", items: [{ text: "Ice" }] },
  ] };
  const b = boardOf(c);
  assert.deepEqual(b.targets.map((t) => t.card.text), ["Hot", "Cold"]);
  assert.deepEqual(b.items.map((i) => i.target), ["g0", "g0", "g1"]);
  assert.equal(gameProblem(c), null);
});

test("a shuffle is the same for the same seed and never leaves things as they were", () => {
  const list = ["a", "b", "c", "d"];
  assert.deepEqual(seededShuffle(list, "x"), seededShuffle(list, "x"));
  for (const seed of ["1", "2", "3", "4", "5", "6"]) assert.notDeepEqual(shuffleAway(list, seed), list);
  assert.notEqual(scramble("cat", "s").join(""), "CAT");
  assert.equal(scramble("ice cream", "s").length, 8, "spaces are not tiles");
});

test("ranking counts the ones in the right place", () => {
  assert.equal(rankScore([0, 2, 1, 3]), 2);
});

test("closest answers come first, with 3, 2 and 1 points and ties sharing", () => {
  const out = closestFirst(100, [{ value: 80 }, { value: 104 }, { value: 96 }, { value: 300 }]);
  assert.deepEqual(out.map((o) => o.value), [104, 96, 80, 300]);
  assert.deepEqual(out.map((o) => o.points), [3, 3, 1, 0]);
});

test("numbers read the way people type them", () => {
  assert.equal(readNumber("1,200"), 1200);
  assert.equal(readNumber("£3.50"), 3.5);
  assert.equal(readNumber("12 kg"), 12);
  assert.equal(readNumber("lots"), null);
});

test("a pairs deck has two of every card; a pair with no partner card repeats itself", () => {
  const c: PairsGameContent = { type: "pairs_game", pairs: [{ a: { text: "🍎" } }, { a: { text: "dog" }, b: { text: "chien" } }, { a: { text: "" } }] };
  const deck = pairsDeck(c, "s");
  assert.equal(deck.length, 4);
  assert.deepEqual(deck.filter((d) => d.pair === 0).map((d) => d.card.text), ["🍎", "🍎"]);
});

test("the pairs grid fits the screen's shape", () => {
  const phone = gridFor(32, 375 / 600);
  const wide = gridFor(32, 1280 / 700);
  assert.ok(phone.rows > phone.cols, "a tall phone stacks more rows");
  assert.ok(wide.cols > wide.rows, "a wide screen has more columns");
  assert.ok(phone.cols * phone.rows >= 32 && wide.cols * wide.rows >= 32);
});

test("a result key ignores the Host's live state", () => {
  const c = { type: "anagram", words: [{ word: "cat" }] } as const;
  assert.equal(gameKey(c as never), gameKey({ ...c, live: { revealed: true } } as never));
});

test("the Host counts each learner once and each room screen once", () => {
  const rows = [
    { participant_id: "p1", data: { key: "k", game: "anagram" as const, score: 1 } },
    { participant_id: "p1", data: { key: "k", game: "anagram" as const, score: 3 } },
    { participant_id: null, data: { key: "k", game: "anagram" as const, score: 2, side: "screen1" as const } },
    { participant_id: null, data: { key: "k", game: "anagram" as const, score: 4, side: "screen1" as const } },
    { participant_id: null, data: { key: "k", game: "anagram" as const, score: 1, side: "screen2" as const } },
  ];
  assert.deepEqual(latestPerPlayer(rows).map((r) => r.data.score), [3, 4, 1]);
});
