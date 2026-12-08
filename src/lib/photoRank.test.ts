import { test } from "node:test";
import assert from "node:assert/strict";
import { rankPhotos, searchLadder, wantsMuseum, type PhotoCandidate } from "./photoRank";

const c = (source: PhotoCandidate["source"], id: string, alt: string, credit?: string): PhotoCandidate =>
  ({ source, id, alt, thumb: "x", width: 1, height: 1, ...(credit ? { credit } : {}) });

test("the photo whose description matches the search comes first", () => {
  const r = rankPhotos([c("pexels", "1", "a dog on a beach"), c("pixabay", "2", "nurse, hospital, ward, patient")], "nurse on a hospital ward");
  assert.equal(r[0].id, "2");
});

test("plurals and -ing still match", () => {
  const r = rankPhotos([c("pexels", "1", "office desk"), c("pexels", "2", "children washing hands")], "child washes hand");
  assert.equal(r[0].id, "2");
});

test("a UK setting beats a foreign one with the same words", () => {
  const r = rankPhotos([c("pexels", "1", "American school bus"), c("pexels", "2", "British school bus")], "school bus");
  assert.equal(r[0].id, "2");
});

test("on a tie, photos that need no credit come before Openverse", () => {
  const r = rankPhotos([c("openverse", "1", "hairdresser salon", "Photo: A, CC BY"), c("pixabay", "2", "hairdresser salon")], "hairdresser salon");
  assert.equal(r[0].source, "pixabay");
});

test("a photo with no description goes after one that matches", () => {
  const r = rankPhotos([c("pexels", "1", ""), c("pexels", "2", "kitchen chef")], "chef in a kitchen");
  assert.equal(r[0].id, "2");
});

test("photo searches get shorter when the exact words find nothing, and UK is added only for people and places", () => {
  assert.deepEqual(searchLadder("Anglo-Saxon museum display case close up"), [
    "Anglo-Saxon museum display case close up",
    "Anglo-Saxon museum display case",
    "Anglo-Saxon museum",
  ]);
  assert.deepEqual(searchLadder("chef washing hands in a cafe kitchen"), [
    "chef washing hands in a cafe kitchen UK",
    "chef washing hands in a cafe kitchen",
    "chef washing hands cafe",
    "chef washing",
  ]);
  assert.equal(searchLadder("NHS ward nurse")[0], "NHS ward nurse");
  assert.deepEqual(searchLadder("soap"), ["soap"]);
});

test("museums are asked for objects and history, never for people or places", () => {
  assert.equal(wantsMuseum("Anglo-Saxon brooch"), true);
  assert.equal(wantsMuseum("Roman coin"), true);
  assert.equal(wantsMuseum("nurse at a GP surgery"), false);
  assert.equal(wantsMuseum("chef washing hands in a kitchen"), false);
});
