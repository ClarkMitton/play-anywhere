import { test } from "node:test";
import assert from "node:assert/strict";
import { buildImpact, impactCsv } from "./impactReport";

const cls = (id: string, learners: number, answered: number, learned: number, good: number, great: number, apl: number, join: number) => ({
  id,
  created_at: "2026-12-01T10:00:00Z",
  lessonTitle: `Lesson ${id}`,
  summary: {
    mode: "tablet" as const,
    learners_joined: learners,
    answers_per_learner: apl,
    median_join_secs: join,
    end_check: answered ? { answered, learned_avg: learned, enjoyed_avg: 2.5, enjoyed_positive: great, learned_good: good } : null,
  },
});

test("totals weight each class by the learners who answered", () => {
  const { rows, totals } = buildImpact([cls("a", 20, 10, 4, 8, 7, 5, 30), cls("b", 10, 10, 3, 4, 2, 3, 90)]);
  assert.equal(rows.length, 2);
  assert.equal(totals.learners, 30);
  assert.equal(totals.answered, 20);
  assert.equal(totals.responsePct?.toFixed(1), "66.7");
  assert.equal(totals.learnedAvg, 3.5); // (4*10 + 3*10) / 20
  assert.equal(totals.learnedGoodPct, 60); // (8 + 4) / 20
  assert.equal(totals.enjoyedGreatPct, 45); // (7 + 2) / 20
  assert.equal(totals.answersPerLearner?.toFixed(2), "4.33"); // (5*20 + 3*10) / 30
});

test("room classes and classes with no learners are left out", () => {
  const room = { id: "r", created_at: "2026-12-01T10:00:00Z", summary: { mode: "room" as const, learners_joined: 0 } };
  const empty = cls("e", 0, 0, 0, 0, 0, 0, 0);
  assert.equal(buildImpact([room, empty]).rows.length, 0);
  assert.equal(buildImpact([]).totals.learnedAvg, null);
});

test("a class that skipped the end questions still counts for reach and arrival", () => {
  const { rows, totals } = buildImpact([cls("s", 12, 0, 0, 0, 0, 4, 45)]);
  assert.equal(rows[0].learnedAvg, null);
  assert.equal(totals.learners, 12);
  assert.equal(totals.medianJoinSecs, 45);
  assert.match(impactCsv(rows), /Lesson s/);
});

test("distance travelled: confidence before and after, weighted by learners who gave both", () => {
  const a = cls("a", 20, 10, 4, 8, 7, 5, 30);
  const b = cls("b", 10, 10, 3, 4, 2, 3, 90);
  (a.summary as Record<string, unknown>).distance = { both: 10, start_avg: 2, end_avg: 4, change_avg: 2, went_up: 9, same: 1, went_down: 0 };
  (b.summary as Record<string, unknown>).distance = { both: 30, start_avg: 3, end_avg: 3.5, change_avg: 0.5, went_up: 15, same: 10, went_down: 5 };
  const { rows, totals } = buildImpact([a, b]);
  assert.equal(rows[0].confStart, 2);
  assert.equal(totals.confBoth, 40);
  assert.equal(totals.confStart, 2.75); // (2*10 + 3*30) / 40
  assert.equal(totals.confEnd, 3.625); // (4*10 + 3.5*30) / 40
  assert.equal(totals.confUpPct, 60); // 24 / 40
  assert.match(impactCsv(rows).split(String.fromCharCode(10))[0], /Confidence before/);
});
