// Impact for SLT: reach, learning, enjoyment, engagement and punctuality for
// tablet and phone classes, from the kept session summaries (see
// src/lib/impactReport.ts). Shown on the admin Data tab.

import { Button } from "@/components/ui/button";
import type { CCSession } from "@/lib/confidenceReport";
import { buildImpact, impactCsv } from "@/lib/impactReport";

const n1 = (n: number | null, d = 1) => (n === null ? "—" : n.toFixed(d));
const p0 = (n: number | null) => (n === null ? "—" : `${Math.round(n)}%`);
const secs = (n: number | null) => (n === null ? "—" : n < 90 ? `${Math.round(n)} s` : `${Math.round(n / 60)} min`);

export function ImpactReport({ sessions }: { sessions: CCSession[] }) {
  const { rows, totals: t } = buildImpact(sessions);
  if (rows.length === 0) return null;

  const download = () => {
    const blob = new Blob([impactCsv(rows)], { type: "text/csv" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `impact-report-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };
  const tile = (label: string, value: string, note: string) => (
    <div className="rounded-2xl border border-border bg-card/40 p-4">
      <div className="text-xs uppercase tracking-widest text-muted-foreground">{label}</div>
      <div className="text-3xl font-extrabold mt-1 tabular-nums">{value}</div>
      <div className="text-xs text-muted-foreground mt-1">{note}</div>
    </div>
  );

  return (
    <section>
      <div className="flex items-center justify-between gap-4 mb-5 flex-wrap">
        <h2 className="text-lg font-extrabold uppercase tracking-widest text-[color:var(--cyan)]">Impact · Tablet and phone classes</h2>
        <Button onClick={download} variant="outline">Download for SLT (CSV)</Button>
      </div>
      <div className="grid gap-3 grid-cols-2 md:grid-cols-4 mb-6">
        {tile("Classes", String(t.classes), `${t.learners} learners took part`)}
        {tile("Said they learned a lot", p0(t.learnedGoodPct), `answered 4 or 5 out of 5 · average ${n1(t.learnedAvg)}`)}
        {tile("Said it was great", p0(t.enjoyedGreatPct), `of ${t.answered} who answered`)}
        {tile("Answered the questions", p0(t.responsePct), `${t.answered} of ${t.learners} learners`)}
        {tile("Answers per learner", n1(t.answersPerLearner), "votes, words, questions, drawings")}
        {tile("Arrived within", secs(t.medianJoinSecs), "of the code appearing (middle learner)")}
        {tile("Confidence before → after", t.confStart === null ? "—" : `${n1(t.confStart)} → ${n1(t.confEnd)}`, "out of 5, learners who answered both")}
        {tile("Felt more confident", p0(t.confUpPct), `of ${t.confBoth} learners asked before and after`)}
      </div>
      <div className="overflow-x-auto rounded-xl border border-border">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-xs uppercase tracking-widest text-muted-foreground border-b border-border bg-card/40">
              <th className="py-3 px-4">Date</th>
              <th className="py-3 px-4">Lesson</th>
              <th className="py-3 px-4">Learners</th>
              <th className="py-3 px-4">Learned a lot</th>
              <th className="py-3 px-4">Great</th>
              <th className="py-3 px-4">Answers each</th>
              <th className="py-3 px-4">Arrived</th>
              <th className="py-3 px-4">Confidence</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.sessionId} className="border-b border-border/40">
                <td className="py-3 px-4 font-mono text-xs text-muted-foreground">{r.date}</td>
                <td className="py-3 px-4 font-medium">
                  {r.lessonTitle}
                  {(r.department || r.courseCode) && (
                    <span className="block text-xs text-muted-foreground">{[r.department, r.courseCode].filter(Boolean).join(" · ")}</span>
                  )}
                </td>
                <td className="py-3 px-4">{r.learners}</td>
                <td className="py-3 px-4">{p0(r.learnedGoodPct)}</td>
                <td className="py-3 px-4">{p0(r.enjoyedGreatPct)}</td>
                <td className="py-3 px-4">{n1(r.answersPerLearner)}</td>
                <td className="py-3 px-4">{secs(r.medianJoinSecs)}</td>
                <td className="py-3 px-4">{r.confStart === null ? "—" : `${n1(r.confStart)} → ${n1(r.confEnd)}`}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
