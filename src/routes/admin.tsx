// Admin panel — Step 7
// Admins only (signed in with the admin role). Tabs: Send, People, Rooms,
// Data, Usage. Sessions themselves are managed in the library (/staff): each
// session's details sheet has a Manage tab for admins (8 Dec 2026), which
// replaced the old Lessons tab. A tutor may open /admin/plan/$lessonId only.
// Stage designer navigation wires to /admin/designer/$lessonId (created in Step 8).

import { fetchAllResponses, fetchLiveSessions } from "@/lib/sessions";
import { signOut } from "@/lib/account";
import { RequireAccess } from "@/components/RequireAccess";
import { PeopleTab } from "@/components/admin/PeopleTab";
import { RoomsTab } from "@/components/admin/RoomsTab";
import { SendTab } from "@/components/admin/SendTab";
import { UsageTab } from "@/components/admin/UsageTab";
import { ImpactReport } from "@/components/admin/ImpactReport";
import { CourseCodesToChase } from "@/components/admin/CourseCodes";
import { runHousekeeping } from "@/lib/usage";
import { buildConfidenceReport, confidenceReportCsv, scaleMaxFromContent, type SessionSummary } from "@/lib/confidenceReport";
import { createFileRoute, Outlet, useMatchRoute } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScreendHome, ScreendLogo } from "@/components/ScreendLogo";


// ─────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────
type SessionRow = {
  id: string;
  lesson_id: string | null;
  created_at: string;
  ended_at: string | null;
  status: string;
  lessonTitle?: string;
  summary?: SessionSummary | null;
};

type ResponseRow = {
  id: string;
  session_id: string | null;
  slot_id: string | null;
  response_type: string;
  response_data: unknown;
  screen_role: string;
  created_at: string;
};

// ─────────────────────────────────────────────
// Route
// ─────────────────────────────────────────────
export const Route = createFileRoute("/admin")({
  head: () => ({
    meta: [
      { title: "Lesson admin · SCREEN'D" },
      { name: "description", content: "Manage immersive lessons, agent drafts and session reports." },
      { property: "og:title", content: "Lesson admin · SCREEN'D" },
      { property: "og:description", content: "Manage immersive lessons, agent drafts and session reports." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AdminPage,
});

function AdminPage() {
  // When a child route (e.g. /admin/designer/$lessonId) is active, render the
  // Outlet instead of the AdminPanel so the child component actually mounts.
  const matchRoute = useMatchRoute();
  const onChildRoute = !matchRoute({ to: "/admin", fuzzy: false });
  // Tutors read a lesson's teacher plan; everything else here is for admins.
  const onPlan = !!matchRoute({ to: "/admin/plan/$lessonId", fuzzy: true });
  return (
    <RequireAccess role={onPlan ? "staff" : "admin"}>
      {onChildRoute ? <Outlet /> : <AdminPanel />}
    </RequireAccess>
  );
}

// ─────────────────────────────────────────────
// ADMIN PANEL SHELL
// ─────────────────────────────────────────────
function AdminPanel() {
  // Clean-up runs when an admin opens this page; the function itself skips if
  // it ran in the last hour, so this costs nothing most of the time.
  useEffect(() => {
    runHousekeeping().catch((e) => console.warn("Clean-up did not run:", e));
  }, []);
  return (
    <div className="min-h-screen bg-background">
      <header className="flex items-center justify-between px-8 py-6 border-b border-border/60">
        <div>
          <div className="text-xs uppercase tracking-[0.4em] text-[color:var(--cyan)]">
            Admin
          </div>
          <h1 className="mt-2"><ScreendHome><ScreendLogo layout="inline" size="1.5rem" /></ScreendHome></h1>
        </div>
        <div className="flex items-center gap-3">
          <a
            href="/control"
            className="text-xs uppercase tracking-widest h-10 px-4 inline-flex items-center rounded-md border border-[color:var(--cyan)]/50 text-[color:var(--cyan)] hover:bg-[color:var(--cyan)]/10 transition-colors"
          >
            Control room
          </a>
          <a
            href="/admin/test"
            className="text-xs uppercase tracking-widest h-10 px-4 inline-flex items-center rounded-md border border-[color:var(--orange)]/50 text-[color:var(--orange)] hover:bg-[color:var(--orange)]/10 transition-colors"
          >
            ⚡ Test Mode
          </a>
          <a
            href="/staff"
            className="text-sm text-muted-foreground hover:text-[color:var(--cyan)] transition-colors uppercase tracking-widest"
          >
            ← Library
          </a>
          <button
            type="button"
            onClick={() => void signOut()}
            className="text-sm text-muted-foreground hover:text-[color:var(--orange)] transition-colors uppercase tracking-widest"
          >
            Sign out
          </button>
        </div>
      </header>

      <div className="max-w-6xl mx-auto px-8 py-8">
        <Tabs defaultValue="send">
          <TabsList className="mb-8 bg-card/60 border border-border">
            <TabsTrigger value="send" className="uppercase tracking-widest text-sm px-6">
              Send
            </TabsTrigger>
            <TabsTrigger value="people" className="uppercase tracking-widest text-sm px-6">
              People
            </TabsTrigger>
            <TabsTrigger value="rooms" className="uppercase tracking-widest text-sm px-6">
              Rooms
            </TabsTrigger>
            <TabsTrigger value="data" className="uppercase tracking-widest text-sm px-6">
              Data
            </TabsTrigger>
            <TabsTrigger value="usage" className="uppercase tracking-widest text-sm px-6">
              Usage
            </TabsTrigger>
          </TabsList>

          <TabsContent value="send">
            <SendTab />
          </TabsContent>
          <TabsContent value="people">
            <PeopleTab />
          </TabsContent>
          <TabsContent value="rooms">
            <RoomsTab />
          </TabsContent>
          <TabsContent value="data">
            <DataTab />
          </TabsContent>
          <TabsContent value="usage">
            <UsageTab />
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────
// DATA TAB
// ─────────────────────────────────────────────
type ConfidenceGroup = {
  sessionId: string;
  date: string;
  lessonTitle: string;
  average: number;
  count: number;
};

function DataTab() {
  const [sessions, setSessions] = useState<SessionRow[]>([]);
  const [responses, setResponses] = useState<ResponseRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      // Real classes only, and every row: one plain select stops at 1,000 rows,
      // which silently dropped older sessions from the confidence report.
      const [sessRes, allResp, lessRes] = await Promise.all([
        fetchLiveSessions<SessionRow>("id, lesson_id, created_at, ended_at, status, state, summary"),
        fetchAllResponses<ResponseRow>(),
        supabase.from("lessons").select("id, title"),
      ]);
      const liveIds = new Set(sessRes.data.map((s) => s.id));
      const respRes = { data: allResp.data.filter((r) => !!r.session_id && liveIds.has(r.session_id)) };

      const lessonMap = new Map(
        ((lessRes.data ?? []) as { id: string; title: string }[]).map((l) => [l.id, l.title]),
      );

      // Department and course code (script 10), read apart so the reports still
      // load before that script has been run.
      const course = await fetchLiveSessions<{ id: string; department: string | null; course_code: string | null }>("id, department, course_code");
      const courseOf = new Map((course.error ? [] : course.data).map((c) => [c.id, c]));
      const sessWithTitle = ((sessRes.data ?? []) as SessionRow[]).map((s) => ({
        ...s,
        department: courseOf.get(s.id)?.department ?? null,
        course_code: courseOf.get(s.id)?.course_code ?? null,
        lessonTitle:
          (s.lesson_id && lessonMap.get(s.lesson_id)) ||
          ((s as { state?: { lesson_title?: string } }).state?.lesson_title ?? (s.lesson_id ? "Deleted lesson" : "—")),
      }));

      setSessions(sessWithTitle);
      setResponses((respRes.data ?? []) as ResponseRow[]);
      setLoading(false);
    })();
  }, []);

  if (loading) {
    return <div className="text-muted-foreground text-center py-24 text-xl">Loading data…</div>;
  }

  if (sessions.length === 0) {
    return (
      <div className="text-center py-24 animate-slot-in">
        <div className="text-4xl font-extrabold mb-3">No data yet</div>
        <div className="text-muted-foreground">Run some sessions to see results here.</div>
      </div>
    );
  }

  // Build per-session confidence checker averages
  const sessionMap = new Map(sessions.map((s) => [s.id, s]));
  const ccResponses = responses.filter((r) => r.response_type === "confidence_checker");

  const ccBySession = ccResponses.reduce<Map<string, ResponseRow[]>>((acc, r) => {
    const key = r.session_id ?? "";
    if (!acc.has(key)) acc.set(key, []);
    acc.get(key)!.push(r);
    return acc;
  }, new Map());

  const confidenceGroups: ConfidenceGroup[] = [];
  for (const [sid, resps] of ccBySession) {
    const sess = sessionMap.get(sid);
    if (!sess) continue;
    const scores = resps
      .map((r) => {
        const d = r.response_data as Record<string, unknown>;
        return typeof d?.score === "number" ? d.score : null;
      })
      .filter((s): s is number => s !== null);
    if (scores.length === 0) continue;
    confidenceGroups.push({
      sessionId: sid,
      date: new Date(sess.created_at).toLocaleDateString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      }),
      lessonTitle: sess.lessonTitle ?? "—",
      average: scores.reduce((a, b) => a + b, 0) / scores.length,
      count: scores.length,
    });
  }

  const pollLikertCount = responses.filter(
    (r) => r.response_type === "poll" || r.response_type === "likert",
  ).length;

  return (
    <div className="space-y-12">
      {/* Sessions table */}
      <section>
        <h2 className="text-lg font-extrabold uppercase tracking-widest mb-5 text-[color:var(--cyan)]">
          Sessions ({sessions.length})
        </h2>
        <div className="overflow-x-auto rounded-xl border border-border">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs uppercase tracking-widest text-muted-foreground border-b border-border bg-card/40">
                <th className="py-3 px-4">Date</th>
                <th className="py-3 px-4">Lesson</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Duration</th>
                <th className="py-3 px-4">Responses</th>
              </tr>
            </thead>
            <tbody>
              {sessions.map((s) => {
                const durationMs = s.ended_at
                  ? new Date(s.ended_at).getTime() - new Date(s.created_at).getTime()
                  : null;
                const durationMins = durationMs !== null ? Math.round(durationMs / 60000) : null;
                // After clean-up the answers are gone; the kept summary has the count.
                const respCount = s.summary?.answers_total ?? responses.filter((r) => r.session_id === s.id).length;
                return (
                  <tr
                    key={s.id}
                    className="border-b border-border/40 hover:bg-card/40 transition-colors"
                  >
                    <td className="py-3 px-4 font-mono text-xs text-muted-foreground">
                      {new Date(s.created_at).toLocaleDateString("en-GB", {
                        day: "2-digit",
                        month: "short",
                        year: "numeric",
                      })}
                    </td>
                    <td className="py-3 px-4 font-medium">{s.lessonTitle}</td>
                    <td className="py-3 px-4">
                      <span
                        className={`uppercase tracking-widest text-xs font-bold ${
                          s.status === "active"
                            ? "text-[color:var(--success)]"
                            : s.status === "ended"
                              ? "text-muted-foreground"
                              : "text-[color:var(--cyan)]"
                        }`}
                      >
                        {s.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-muted-foreground">
                      {durationMins !== null ? `${durationMins}m` : "—"}
                    </td>
                    <td className="py-3 px-4 text-muted-foreground">{respCount}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <CourseCodesToChase />
      <ImpactReport sessions={sessions} />
      <ConfidenceReport sessions={sessions} responses={responses} />
      {void confidenceGroups}

      {/* Poll / Likert placeholder */}
      {pollLikertCount > 0 && (
        <section>
          <h2 className="text-lg font-extrabold uppercase tracking-widest mb-5 text-[color:var(--cyan)]">
            Poll &amp; Likert Responses
          </h2>
          <div className="bg-card/60 rounded-xl border border-border p-6 text-muted-foreground">
            {pollLikertCount} response{pollLikertCount !== 1 ? "s" : ""} collected. Full breakdown
            available once the question system (Step 10) is live.
          </div>
        </section>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────
// CONFIDENCE REPORT (before vs after, for SLT)
// ─────────────────────────────────────────────
function ConfidenceReport({ sessions, responses }: { sessions: SessionRow[]; responses: ResponseRow[] }) {
  const [slotMax, setSlotMax] = useState<Map<string, number>>(new Map());
  useEffect(() => {
    const ids = [...new Set(responses.filter((r) => r.response_type === "confidence_checker" && r.slot_id).map((r) => r.slot_id as string))];
    if (!ids.length) return;
    supabase.from("slots").select("id, screen1_content, screen2_content").in("id", ids).then(({ data }) => {
      const m = new Map<string, number>();
      for (const s of data ?? []) {
        const v = scaleMaxFromContent(s.screen1_content) ?? scaleMaxFromContent(s.screen2_content);
        if (v) m.set(s.id, v);
      }
      setSlotMax(m);
    });
  }, [responses]);
  const rows = buildConfidenceReport(sessions as never, responses as never, slotMax);
  if (rows.length === 0) return null;
  const totalStudents = rows.reduce((a, r) => a + r.participants, 0);
  const withBoth = rows.filter((r) => r.change !== null);
  const avgChange = withBoth.length ? withBoth.reduce((a, r) => a + (r.change ?? 0), 0) / withBoth.length : null;
  const improved = withBoth.filter((r) => (r.change ?? 0) > 0).length;
  const fmt = (n: number | null) => (n === null ? "—" : `${n.toFixed(0)}%`);

  const download = () => {
    const blob = new Blob([confidenceReportCsv(rows)], { type: "text/csv" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `confidence-report-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <section>
      <div className="flex items-center justify-between gap-4 mb-5 flex-wrap">
        <h2 className="text-lg font-extrabold uppercase tracking-widest text-[color:var(--cyan)]">
          Confidence Report · Before vs After
        </h2>
        <Button onClick={download} variant="outline">Download for SLT (CSV)</Button>
      </div>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-5">
        {[
          ["Sessions", String(rows.length)],
          ["Students participated", String(totalStudents)],
          ["Avg change", avgChange === null ? "—" : `${avgChange > 0 ? "+" : ""}${avgChange.toFixed(0)} pts`],
          ["Sessions improved", withBoth.length ? `${improved}/${withBoth.length}` : "—"],
        ].map(([k, v]) => (
          <div key={k} className="bg-card/60 rounded-xl border border-border p-4">
            <div className="text-xs uppercase tracking-widest text-muted-foreground">{k}</div>
            <div className="text-3xl font-extrabold mt-1">{v}</div>
          </div>
        ))}
      </div>
      <div className="overflow-x-auto rounded-xl border border-border">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-xs uppercase tracking-widest text-muted-foreground border-b border-border bg-card/40">
              <th className="py-3 px-4">Date</th>
              <th className="py-3 px-4">Class / lesson</th>
              <th className="py-3 px-4">Students</th>
              <th className="py-3 px-4">Before</th>
              <th className="py-3 px-4">After</th>
              <th className="py-3 px-4">Change</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.sessionId} className="border-b border-border/40">
                <td className="py-3 px-4 font-mono text-xs text-muted-foreground">{r.date}</td>
                <td className="py-3 px-4 font-medium">{r.lessonTitle}</td>
                <td className="py-3 px-4">{r.participants}</td>
                <td className="py-3 px-4">{fmt(r.startAvg)}<span className="text-muted-foreground text-xs"> ({r.startCount})</span></td>
                <td className="py-3 px-4">{fmt(r.finalAvg)}<span className="text-muted-foreground text-xs"> ({r.finalCount})</span></td>
                <td className={`py-3 px-4 font-bold ${r.change === null ? "text-muted-foreground" : r.change > 0 ? "text-[color:var(--success)]" : r.change < 0 ? "text-[color:var(--orange)]" : ""}`}>
                  {r.change === null ? "—" : `${r.change > 0 ? "+" : ""}${r.change.toFixed(0)} pts`}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
