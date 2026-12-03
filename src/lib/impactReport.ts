// Impact figures for SLT, from the kept summary of each tablet or phone class
// (sessions.summary). They survive the 7-day clean-up of the answers.
//
//   Reach        classes and learners who took part
//   Learning     "How much did you learn today?" (1-5): average, and the
//                share answering 4 or 5
//   Enjoyment    "How was the session?" (1-3): the share answering Great
//   Engagement   answers per learner, and how quickly the class arrived
//                after the code appeared (punctuality)
//   Response     how many learners answered the two questions

import type { CCSession } from "./confidenceReport";

export type ImpactRow = {
  sessionId: string;
  date: string;
  lessonTitle: string;
  learners: number;
  answered: number;
  learnedAvg: number | null;
  learnedGoodPct: number | null;
  enjoyedGreatPct: number | null;
  answersPerLearner: number | null;
  medianJoinSecs: number | null;
  blocked: number;
};

export type ImpactTotals = {
  classes: number;
  learners: number;
  answered: number;
  responsePct: number | null;
  learnedAvg: number | null;
  learnedGoodPct: number | null;
  enjoyedGreatPct: number | null;
  answersPerLearner: number | null;
  medianJoinSecs: number | null;
};

const pct = (n: number, d: number) => (d > 0 ? (n / d) * 100 : null);
const date = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });

export function buildImpact(sessions: CCSession[]): { rows: ImpactRow[]; totals: ImpactTotals } {
  const rows: ImpactRow[] = [];
  let learnedSum = 0;
  let good = 0;
  let great = 0;
  let apl = 0;
  let aplLearners = 0;
  const joins: number[] = [];
  for (const s of sessions) {
    const x = s.summary;
    if (!x || x.mode !== "tablet" || !x.learners_joined) continue;
    const e = x.end_check ?? null;
    rows.push({
      sessionId: s.id,
      date: date(s.created_at),
      lessonTitle: s.lessonTitle ?? x.lesson_title ?? "—",
      learners: x.learners_joined,
      answered: e?.answered ?? 0,
      learnedAvg: e ? e.learned_avg : null,
      learnedGoodPct: e ? pct(e.learned_good, e.answered) : null,
      enjoyedGreatPct: e ? pct(e.enjoyed_positive, e.answered) : null,
      answersPerLearner: x.answers_per_learner ?? null,
      medianJoinSecs: x.median_join_secs ?? null,
      blocked: x.blocked_attempts ?? 0,
    });
    if (e) {
      learnedSum += e.learned_avg * e.answered;
      good += e.learned_good;
      great += e.enjoyed_positive;
    }
    if (x.answers_per_learner != null) {
      apl += x.answers_per_learner * x.learners_joined;
      aplLearners += x.learners_joined;
    }
    if (x.median_join_secs != null) joins.push(x.median_join_secs);
  }
  const learners = rows.reduce((n, r) => n + r.learners, 0);
  const answered = rows.reduce((n, r) => n + r.answered, 0);
  const sorted = [...joins].sort((a, b) => a - b);
  return {
    rows,
    totals: {
      classes: rows.length,
      learners,
      answered,
      responsePct: pct(answered, learners),
      learnedAvg: answered ? learnedSum / answered : null,
      learnedGoodPct: pct(good, answered),
      enjoyedGreatPct: pct(great, answered),
      answersPerLearner: aplLearners ? apl / aplLearners : null,
      medianJoinSecs: sorted.length ? sorted[Math.floor(sorted.length / 2)] : null,
    },
  };
}

export function impactCsv(rows: ImpactRow[]): string {
  const esc = (v: string) => `"${v.replace(/"/g, '""')}"`;
  const f = (n: number | null, d = 0) => (n === null ? "" : n.toFixed(d));
  return [
    ["Date", "Class / lesson", "Learners", "Answered end questions", "Learned avg (of 5)", "Learned 4 or 5 (%)", "Said Great (%)", "Answers per learner", "Median arrival (s)", "Blocked attempts"].join(","),
    ...rows.map((r) => [esc(r.date), esc(r.lessonTitle), r.learners, r.answered, f(r.learnedAvg, 2), f(r.learnedGoodPct), f(r.enjoyedGreatPct), f(r.answersPerLearner, 1), f(r.medianJoinSecs), r.blocked].join(",")),
  ].join("\n");
}
