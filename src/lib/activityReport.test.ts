import { test } from "node:test";
import assert from "node:assert/strict";
import { cleanReport, isActivityPage, summariseActivity, type ActivityRow } from "./activityReport";

test("only pages in our own activities folder report", () => {
  assert.equal(isActivityPage("/activities/pws1-duty-day/on-duty.html"), true);
  assert.equal(isActivityPage("https://canva.com/x"), false);
  assert.equal(isActivityPage("/activities/../secret"), false);
});

test("a page's message is cleaned before it is stored", () => {
  assert.equal(cleanReport({ nope: 1 }), null);
  assert.equal(cleanReport({ dlp: "activity", activity: "<script>" }), null);
  const r = cleanReport({ dlp: "activity", activity: "sim", label: "  Stop the outbreak  ", score: 3, of: 24, habits: 4, kept: true, evil: "x" });
  assert.deepEqual(r, { activity: "sim", label: "Stop the outbreak", score: 3, of: 24, habits: 4, goes: undefined, kept: true });
  assert.equal(cleanReport({ dlp: "activity", activity: "sim", score: 1e9 })?.score, undefined);
});

const row = (p: string, activity: string, score: number, of: number, kept?: boolean): ActivityRow => ({ participant_id: p, data: { activity, label: activity, score, of, kept } });

test("each learner counts once per activity, using their latest go", () => {
  const { byActivity, learners } = summariseActivity([
    row("a", "sim", 20, 24, false),
    row("b", "sim", 2, 24, true),
    row("a", "sim", 3, 24, true), // a plays again and keeps it under 5
    row("a", "call", 7, 8),
  ]);
  assert.equal(learners, 2);
  const sim = byActivity.find((x) => x.activity === "sim")!;
  assert.equal(sim.finished, 2);
  assert.equal(sim.kept, 2);
  assert.equal(sim.avgPct, 10); // (3/24 + 2/24) / 2
  assert.equal(byActivity.find((x) => x.activity === "call")!.avgPct, 88);
});
