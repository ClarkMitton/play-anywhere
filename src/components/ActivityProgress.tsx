// The tutor's view of an activity page (public/activities/...) while learners
// work on it: "9 of 14 have finished something", and which activities. Shown
// on the Host in a tablet class on any step whose learner side is one of our
// pages. Counts come from the pages' own reports (lib/activityReport.ts); the
// tutor sees counts, never who did what (that stays on the phone remote).

import { useMemo, useState } from "react";
import { summariseActivity, type ActivityRow, type ActivitySummary } from "@/lib/activityReport";
import { useClassResults, type ResultRow } from "@/components/TabletActivities";

export function ActivityProgress({ sessionId, pageUrl, joined }: { sessionId: string; pageUrl: string; joined: number }) {
  const rows = useClassResults<ActivityRow["data"]>(sessionId, "activity", pageUrl);
  const { byActivity, learners } = useMemo(
    () => summariseActivity((rows as ResultRow<ActivityRow["data"]>[]).map((r) => ({ participant_id: r.participant_id, data: r.data }))),
    [rows],
  );
  return <ActivityProgressView learners={learners} joined={joined} byActivity={byActivity} />;
}

/** The panel itself, from totals (so it can be shown with sample numbers). */
export function ActivityProgressView({ learners, joined, byActivity }: { learners: number; joined: number; byActivity: ActivitySummary[] }) {
  const [open, setOpen] = useState(true);
  const lead = byActivity.find((a) => a.tracksKept);
  const most = Math.max(1, joined, ...byActivity.map((a) => a.finished));
  return (
    <div className="fixed left-3 bottom-3 z-40 w-[min(92vw,22rem)] rounded-2xl border border-border bg-card/95 shadow-2xl">
      <button type="button" onClick={() => setOpen((o) => !o)} className="w-full text-left px-4 py-3 flex items-center justify-between gap-3" aria-expanded={open}>
        <span>
          <span className="block text-[11px] uppercase tracking-widest text-[color:var(--cyan)]">On their screens</span>
          <span className="block text-xl font-extrabold tabular-nums">
            {learners} of {joined} <span className="text-base font-bold text-muted-foreground">finished one</span>
          </span>
        </span>
        <span className="text-muted-foreground" aria-hidden>{open ? "▾" : "▸"}</span>
      </button>
      {open && (
        <div className="px-4 pb-4 space-y-2">
          {byActivity.length === 0 && <p className="text-sm text-muted-foreground">Nobody has finished one yet. It fills in as they go.</p>}
          {byActivity.map((a) => (
            <div key={a.activity}>
              <div className="flex justify-between gap-2 text-base font-semibold">
                <span className="truncate">{a.label}</span>
                <span className="tabular-nums shrink-0">
                  {a.tracksKept
                    ? `${a.finished} played · ${a.kept} stopped it`
                    : `${a.finished} done${a.avgPct !== null && a.avgPct < 100 ? ` · average ${a.avgPct}%` : ""}`}
                </span>
              </div>
              <div className="h-2 rounded-full bg-background overflow-hidden mt-1">
                <div className="h-full rounded-full bg-[color:var(--cyan)] transition-all duration-700" style={{ width: `${Math.min(100, (a.finished / most) * 100)}%` }} />
              </div>
            </div>
          ))}
          {lead && lead.finished > 0 && lead.kept < lead.finished / 2 && (
            <p className="text-xs text-muted-foreground pt-1">
              Fewer than half have stopped the outbreak. Ask: which habit made the biggest difference?
            </p>
          )}
        </div>
      )}
    </div>
  );
}
