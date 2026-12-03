import { test } from "node:test";
import assert from "node:assert/strict";
import { bothAnswered, isCorrect, tally, winner, type QAContent, type QAQuestion } from "./questionsAnswers";

const germany: QAQuestion = { id: "g", kind: "typed", prompt: "Which country?", answer: "Germany" };
const star: QAQuestion = { id: "s", kind: "typed", prompt: "What shines?", answer: "Star" };
const mc: QAQuestion = { id: "m", kind: "multiple_choice", prompt: "2+2", options: ["3", "4", "5"], correct_index: 1 };

test("typed answers ignore capitals and spaces", () => {
  assert.equal(isCorrect(germany, "  germany "), true);
  assert.equal(isCorrect(germany, "GERMANY"), true);
});
test("typed answers accept obvious misspellings but not different words", () => {
  assert.equal(isCorrect(germany, "Germnay"), true);
  assert.equal(isCorrect(germany, "France"), false);
});
test("typed answers accept singular and plural", () => {
  assert.equal(isCorrect(star, "stars"), true);
  assert.equal(isCorrect({ ...star, answer: "Stars" }, "star"), true);
});
test("additional accepted answers count as correct", () => {
  assert.equal(isCorrect({ ...germany, alternatives: ["Deutschland"] }, "deutschland"), true);
});
test("numbers must match exactly", () => {
  assert.equal(isCorrect({ id: "n", kind: "typed", prompt: "", answer: "8" }, "7"), false);
  assert.equal(isCorrect({ id: "n", kind: "typed", prompt: "", answer: "8" }, "8"), true);
});
test("multiple choice is correct only for the chosen correct option", () => {
  assert.equal(isCorrect(mc, "1"), true);
  assert.equal(isCorrect(mc, "0"), false);
});
test("host waits for both screens before revealing", () => {
  assert.equal(bothAnswered(mc, { m: "1" }, {}), false);
  assert.equal(bothAnswered(mc, { m: "1" }, { m: "0" }), true);
});
test("scores, correct/incorrect counts and winner", () => {
  const quiz: QAContent = { type: "questions_answers", questions: [germany, mc] };
  const a1 = { g: "germany", m: "1" }, a2 = { g: "France", m: "1" };
  assert.deepEqual(tally(quiz, a1), { correct: 2, incorrect: 0, score: 2 });
  assert.deepEqual(tally(quiz, a2), { correct: 1, incorrect: 1, score: 1 });
  assert.equal(winner(quiz, a1, a2), "Screen 1");
  assert.equal(winner(quiz, a2, a2), "Draw");
});
