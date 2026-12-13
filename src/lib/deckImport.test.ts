import { test } from "node:test";
import assert from "node:assert/strict";
import { deckPictureMap, deckTitle, forAgent, type Deck } from "./deckImport";

test("deckTitle takes the first real line, cut to a title's length at a word", () => {
  const text = "--- Slide 1 ---\n202 Principles of Infection prevention & control  in dental settings Importance of Preventing transmission\n\n--- Slide 2 ---\nLesson Objectives";
  const t = deckTitle(text, "x.pptx");
  assert.ok(t.length <= 70, t);
  assert.ok(t.startsWith("202 Principles of Infection prevention & control in dental"), t);
  assert.equal(deckTitle("--- Slide 1 ---\n1\n", "My deck.pdf"), "My deck");
});

test("forAgent sends words and picture ids, never the stored addresses", () => {
  const deck: Deck = {
    name: "D",
    text: "x".repeat(20000),
    slides: 3,
    links: [],
    pictures: [{ id: 1, slide: 2, url: "https://x/lesson-media/a.jpg", about: "gloves" }],
  };
  const sent = forAgent(deck);
  assert.equal(sent.text.length, 15000);
  assert.deepEqual(sent.pictures, [{ id: 1, slide: 2, about: "gloves" }]);
  assert.ok(!JSON.stringify(sent).includes("lesson-media"));
  assert.deepEqual(deckPictureMap(deck), { "deck:1": "https://x/lesson-media/a.jpg" });
});

test("unusedDeckPictures lists the deck pictures a saved session does not use", async () => {
  const { unusedDeckPictures } = await import("./deckImport");
  const deck: Deck = {
    name: "D", text: "", slides: 2, links: [],
    pictures: [
      { id: 1, slide: 1, url: "https://x/lesson-media/lessons/a/1.jpg", about: "" },
      { id: 2, slide: 2, url: "https://x/lesson-media/lessons/a/2.jpg", about: "" },
    ],
  };
  const saved = { slots: [{ host: { image_url: "https://x/lesson-media/lessons/a/2.jpg" } }] };
  assert.deepEqual(unusedDeckPictures(deck, saved), ["https://x/lesson-media/lessons/a/1.jpg"]);
  assert.deepEqual(unusedDeckPictures(null, saved), []);
});
