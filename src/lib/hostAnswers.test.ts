import { test } from "node:test";
import assert from "node:assert/strict";
import { answersToShow, earlierAsk, offScreen, tablePhotoBoard, trueFalseSplit } from "./hostAnswers";

const slide = { type: "designed_slide", title: "9:55. The link won't open." };
const mc = { type: "multiple_choice", text: "What do you do?", options: ["a", "b"] };

test("a slide on the big screen while learners answer: their answers can be shown", () => {
  assert.deepEqual(answersToShow({ host: slide, screen1: mc, screen2: mc }), mc);
  assert.deepEqual(answersToShow({ host: { type: "image" }, screen1: slide, screen2: { type: "word_cloud" } }), { type: "word_cloud" });
});

test("nothing to offer when the big screen already shows the answers, or nobody answers", () => {
  assert.equal(answersToShow({ host: { type: "word_cloud" }, screen1: { type: "word_cloud" } }), null);
  assert.equal(answersToShow({ host: slide, screen1: slide, screen2: slide }), null);
  assert.equal(answersToShow(null), null);
});

test("away from the screens: what Create stored wins", () => {
  assert.equal(offScreen({ host: { type: "voting" } }, "paper"), "paper");
  assert.equal(offScreen({ host: slide, screen1: slide }, "slide"), null);
});

test("away from the screens: read from the slides' words", () => {
  const cards = { type: "designed_slide", kicker: "Write your rescue line on your card", title: "It goes wrong" };
  const talk = { type: "designed_slide", title: "Talk to your partner", text: "Which matters most?" };
  assert.equal(offScreen({ host: cards, screen1: cards, screen2: cards }), "paper");
  assert.equal(offScreen({ host: talk, screen1: talk, screen2: talk }), "talk");
  assert.equal(offScreen({ host: slide, screen1: slide, screen2: slide }), null);
  // A screen with an activity is not away from the screens.
  assert.equal(offScreen({ host: talk, screen1: mc, screen2: mc }), null);
});

test("true or false: each learner or screen counts once, their last answer", () => {
  const split = trueFalseSplit([
    { participant_id: "a", response_data: { answer: "true" } },
    { participant_id: "b", response_data: { answer: "false" } },
    { participant_id: "a", response_data: { answer: "false" } },
    { participant_id: "c", response_data: { answer: "true" } },
  ]);
  assert.deepEqual(split, { yes: 1, no: 2, total: 3 });
  assert.deepEqual(
    trueFalseSplit([
      { screen_role: "screen2", response_data: { answer: "true" } },
      { screen_role: "screen2", response_data: { answer: "false" } },
    ]),
    { yes: 0, no: 1, total: 1 },
  );
});

test("before and after: the nearest earlier step with the same options", () => {
  const opts = ["Keep clicking", "Ring the contact", "Wait", "Give up"];
  const vote = { type: "voting", question: "9:55. What do you do?", options: opts };
  const mcq = { type: "multiple_choice", text: "9:55 again. What do you do?", options: [" keep clicking", "Ring the  contact", "Wait", "Give up"], correct: 1 };
  const slots = [
    { host_content: slide, screen1_content: vote },
    { host_content: slide, screen1_content: slide },
    { host_content: slide, screen1_content: { type: "voting", options: ["a", "b"] } },
    { host_content: slide, screen1_content: mcq },
  ];
  assert.deepEqual(earlierAsk(slots, 3), { content: vote, step: 1 });
  assert.equal(earlierAsk(slots, 0), null);
  assert.equal(earlierAsk(slots, 2), null);
  assert.equal(earlierAsk(slots, 1), null);
});

test("table photos: one board per step, the same on tablet and big screen", () => {
  assert.deepEqual(tablePhotoBoard(4), { type: "whiteboard", title: "Your table's work · step 5" });
  assert.notDeepEqual(tablePhotoBoard(4), tablePhotoBoard(5));
});
