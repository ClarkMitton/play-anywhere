// Our own activity pages (public/activities/<lesson>/<name>.html) tell the app
// when a learner finishes something, so the tutor can see how the class is
// getting on. A Canva Code page cannot do this (it runs on Canva's site); a
// page of ours is served from this app, so it can.
//
// The page posts a small message to the window that shows it:
//   { dlp: "activity", activity: "sim", label: "Stop the outbreak", score: 3, of: 24, ... }
// The slide renderer (components/SlotRenderer.tsx EmbedFrame) checks it came
// from that frame on this site, cleans it with cleanReport(), and sends it
// like any other answer (response type "activity"). The Host totals the class
// with summariseActivity() (components/ActivityProgress.tsx).

/** The pages that report live under this folder of the app. */
export const ACTIVITY_PREFIX = "/activities/";

export const isActivityPage = (url: string | undefined | null): url is string =>
  typeof url === "string" && url.startsWith(ACTIVITY_PREFIX) && !url.includes("..");

export type ActivityReport = {
  activity: string;
  label: string;
  score?: number;
  of?: number;
  habits?: number;
  goes?: number;
  kept?: boolean;
};

const int = (v: unknown, max: number): number | undefined =>
  typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= max ? Math.floor(v) : undefined;

/** Makes a page's message safe to store: known shape only, short strings, small whole numbers. Null if it is not a report. */
export function cleanReport(data: unknown): ActivityReport | null {
  const d = data as Record<string, unknown> | null;
  if (!d || d.dlp !== "activity") return null;
  const activity = typeof d.activity === "string" && /^[a-z0-9_-]{1,20}$/i.test(d.activity) ? d.activity : null;
  if (!activity) return null;
  const label = typeof d.label === "string" ? d.label.replace(/[\u0000-\u001f]/g, "").trim().slice(0, 50) : "";
  return {
    activity,
    label: label || activity,
    score: int(d.score, 999),
    of: int(d.of, 999),
    habits: int(d.habits, 20),
    goes: int(d.goes, 999),
    kept: typeof d.kept === "boolean" ? d.kept : undefined,
  };
}

export type ActivityRow = { participant_id: string | null; data: ActivityReport & { key?: string } };

export type ActivitySummary = {
  activity: string;
  label: string;
  /** Learners who finished it at least once (each counted once). */
  finished: number;
  /** Average score as a share of the total, 0 to 100, or null if it has no score. */
  avgPct: number | null;
  /** Stop the outbreak: how many of those kept it under 5 (tracksKept says the page reports this). */
  kept: number;
  tracksKept: boolean;
};

/** One line per activity, each learner counted once (their latest result). Rows must be oldest first. */
export function summariseActivity(rows: ActivityRow[]): { byActivity: ActivitySummary[]; learners: number } {
  const latest = new Map<string, ActivityRow>();
  let anon = 0;
  for (const r of rows) latest.set(`${r.participant_id ?? `anon${anon++}`}|${r.data.activity}`, r);
  const groups = new Map<string, ActivityRow[]>();
  for (const [k, r] of latest) {
    void k;
    const g = groups.get(r.data.activity) ?? [];
    g.push(r);
    groups.set(r.data.activity, g);
  }
  const byActivity = [...groups.entries()].map(([activity, rs]) => {
    const scored = rs.filter((r) => r.data.of && r.data.score !== undefined);
    return {
      activity,
      label: rs[rs.length - 1].data.label,
      finished: rs.length,
      avgPct: scored.length ? Math.round((scored.reduce((a, r) => a + r.data.score! / r.data.of!, 0) / scored.length) * 100) : null,
      kept: rs.filter((r) => r.data.kept).length,
      tracksKept: rs.some((r) => r.data.kept !== undefined),
    };
  });
  const learners = new Set(rows.map((r) => r.participant_id).filter(Boolean)).size;
  return { byActivity, learners };
}
