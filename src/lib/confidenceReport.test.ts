import { test } from "node:test";
import assert from "node:assert/strict";
import { buildConfidenceReport, type CCResponse } from "./confidenceReport";

const cc = (session_id: string, score: number, checkpoint?: string, max?: number): CCResponse => ({
  session_id,
  response_type: "confidence_checker",
  response_data: { score, ...(checkpoint ? { checkpoint } : {}), ...(max ? { max } : {}) },
  created_at: "2026-12-01T10:00:00Z",
});

test("a class with a summary reads from the summary, not its (cleared) answers", () => {
  const rows = buildConfidenceReport(
    [
      {
        id: "a",
        created_at: "2026-11-01T10:00:00Z",
        lessonTitle: "Kept",
        summary: { confidence: { start_avg: 40, final_avg: 70, start_count: 10, final_count: 9 } },
      },
    ],
    [],
  );
  assert.equal(rows.length, 1);
  assert.equal(rows[0].startAvg, 40);
  assert.equal(rows[0].change, 30);
  assert.equal(rows[0].participants, 10);
});

test("a class without a summary is still worked out from its answers", () => {
  const rows = buildConfidenceReport(
    [{ id: "b", created_at: "2026-12-01T10:00:00Z", lessonTitle: "Live" }],
    [cc("b", 2), cc("b", 4), cc("b", 5, "final")],
  );
  assert.equal(rows.length, 1);
  assert.equal(rows[0].startAvg, 60); // (2/5 + 4/5) / 2
  assert.equal(rows[0].finalAvg, 100);
  assert.equal(rows[0].startCount, 2);
});

test("a summary with no confidence answers adds no row", () => {
  const rows = buildConfidenceReport(
    [{ id: "c", created_at: "2026-12-01T10:00:00Z", summary: { confidence: null, answers_total: 12 } }],
    [cc("c", 3)],
  );
  assert.equal(rows.length, 0);
});
