import { test } from "node:test";
import assert from "node:assert/strict";
import { rankPhotos, type PhotoCandidate } from "./photoRank";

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
