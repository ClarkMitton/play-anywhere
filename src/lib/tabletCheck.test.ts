import { test } from "node:test";
import assert from "node:assert/strict";
import { describeIssues, tabletIssues } from "./tabletCheck";

const text = (t: string) => ({ type: "text_slide", text: t });

test("a picture on the tablets is a tip, not a warning, and stays out of the run-time box", () => {
  const issues = tabletIssues([
    { host_content: { type: "image", url: "x" }, screen1_content: { type: "image", url: "x" }, screen2_content: { type: "image", url: "x" } },
  ]);
  assert.deepEqual(issues.map((i) => i.level), ["info"]);
  assert.equal(describeIssues(issues), "");
});

test("a mirrored lesson of core activities has no issues", () => {
  const vote = { type: "voting", question: "Q", options: ["a", "b"] };
  assert.deepEqual(
    tabletIssues([
      { host_content: text("Hi"), screen1_content: text("Hi"), screen2_content: text("Hi") },
      { host_content: vote, screen1_content: vote, screen2_content: vote },
      { host_content: text("Only host"), screen1_content: text("Do this"), screen2_content: { type: "waiting" } },
    ]),
    [],
  );
});

test("room-only activities stop, even when only the Host carries them", () => {
  const issues = tabletIssues([
    { name: "Turns", host_content: { type: "rotation_timer" }, screen1_content: { type: "rotation_timer" }, screen2_content: { type: "rotation_timer" } },
    { host_content: { type: "rotation_timer" }, screen1_content: text("x"), screen2_content: text("x") },
  ]);
  assert.equal(issues.length, 2);
  assert.equal(issues[0].level, "stop");
  assert.equal(issues[0].slide, 1);
  assert.match(issues[0].message, /rotation timer/);
  assert.equal(issues[1].slide, 2);
});

test("spot the hazard, spot the difference and Q&A have tablet versions", () => {
  const types = ["hazard_hotspots", "spot_difference", "questions_answers"];
  const slots = types.map((type) => ({ host_content: { type }, screen1_content: { type }, screen2_content: { type } }));
  assert.deepEqual(tabletIssues(slots), []);
});

test("the quiz buzzer works on tablets (Blue v Red)", () => {
  const buzz = { type: "quiz_buzzer", questions: ["Q1"] };
  assert.deepEqual(tabletIssues([{ host_content: buzz, screen1_content: buzz, screen2_content: buzz }]), []);
});

test("video on the tablets and different sides are warnings", () => {
  const issues = tabletIssues([
    { host_content: text("Watch"), screen1_content: { type: "youtube", url: "x" }, screen2_content: { type: "youtube", url: "x" } },
    { host_content: text("Q"), screen1_content: text("One"), screen2_content: text("Two") },
  ]);
  assert.deepEqual(issues.map((i) => [i.slide, i.level]), [[1, "warn"], [2, "warn"]]);
  assert.match(describeIssues(issues), /^Slide 1: Plays video/);
});

test("with teams, the Screen 2 side is checked too and may differ", () => {
  const issues = tabletIssues([
    { tablet_grouping: "teams", host_content: text("Go"), screen1_content: text("Blue task"), screen2_content: { type: "video", url: "v" } },
  ]);
  assert.equal(issues.length, 1);
  assert.match(issues[0].message, /video or sound/);
});
