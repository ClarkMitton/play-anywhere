// Staff home — /staff
// A tutor's lessons (the ones sent to them; admins see every lesson), the room
// they are in, and their recent sessions. Starting a lesson goes through
// create_session, which records who ran it and where.

import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { RequireAccess, useSignedIn } from "@/components/RequireAccess";
import { db, personName, readStaffRoom, signOut, STAFF_ROOM_KEY, startSession } from "@/lib/account";
import { CATEGORIES, LEVELS, hasLevels, filterLessons } from "@/lib/categories";
import type { Room } from "@/components/admin/RoomsTab";
import { describeIssues, tabletIssues, type CheckSlot } from "@/lib/tabletCheck";
import { fmtTime, type DayPlan } from "@/components/SessionHandover";

export const Route = createFileRoute("/staff")({
  head: () => ({ meta: [{ title: "My lessons · Digital Learning Portal" }] }),
  component: () => (
    <RequireAccess role="staff">
      <StaffHome />
    </RequireAccess>
  ),
});

type Lesson = {
  id: string;
  title: string;
  description: string | null;
  estimated_duration_mins: number;
  category: string | null;
  level: string | null;
  delivery?: "room" | "tablet" | "both";
};

type RecentSession = {
  id: string;
  lesson_id: string | null;
  status: string;
  current_slot_index: number;
  created_at: string;
  ended_at: string | null;
};

function StaffHome() {
  const { account, isAdmin } = useSignedIn();
  const navigate = useNavigate();
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [roomId, setRoomId] = useState("");
  const [recent, setRecent] = useState<RecentSession[]>([]);
  // Today's plans for the sessions this tutor has running (session_plans, script 07).
  const [plans, setPlans] = useState<Record<string, DayPlan>>({});
  const [loading, setLoading] = useState(true);
  const [launching, setLaunching] = useState<string | null>(null);
  const [category, setCategory] = useState("All");
  const [level, setLevel] = useState("All");

  useEffect(() => {
    setRoomId(readStaffRoom() ?? "");
    (async () => {
      const cols = "id, title, description, estimated_duration_mins, category, level, delivery";
      let list: Lesson[] = [];
      if (isAdmin) {
        const { data } = await db().from("lessons").select(cols).eq("archived", false).order("title");
        list = (data ?? []) as Lesson[];
      } else {
        const { data: asg } = await db().from("lesson_assignments").select("lesson_id").eq("user_id", account.id);
        const ids = ((asg ?? []) as { lesson_id: string }[]).map((a) => a.lesson_id);
        if (ids.length) {
          const { data } = await db().from("lessons").select(cols).in("id", ids).eq("archived", false).order("title");
          list = (data ?? []) as Lesson[];
        }
      }
      const [{ data: rs }, { data: mine }] = await Promise.all([
        db().from("rooms").select("id, name, kind, active").eq("active", true).order("name"),
        db()
          .from("sessions")
          .select("id, lesson_id, status, current_slot_index, created_at, ended_at")
          .eq("owner_id", account.id)
          .eq("kind", "live")
          .order("created_at", { ascending: false })
          .limit(10),
      ]);
      setLessons(list);
      setRooms((rs ?? []) as Room[]);
      const recentRows = (mine ?? []) as RecentSession[];
      setRecent(recentRows);
      setLoading(false);
      // Only this tutor's own sessions: the database lets them read no others' plans.
      const running = recentRows.filter((r) => r.status !== "ended" && Date.now() - Date.parse(r.created_at) < 18 * 3600_000);
      if (running.length) {
        const { data: sp, error } = await db().from("session_plans").select("session_id, plan").in("session_id", running.map((r) => r.id));
        if (!error)
          setPlans(Object.fromEntries(((sp ?? []) as { session_id: string; plan: DayPlan }[]).map((r) => [r.session_id, r.plan])));
      }
    })();
  }, [account.id, isAdmin]);

  const chooseRoom = (id: string) => {
    setRoomId(id);
    try {
      localStorage.setItem(STAFF_ROOM_KEY, id);
    } catch {
      /* private window: just not remembered */
    }
  };

  const run = async (lessonId: string, mode: "room" | "tablet" = "room") => {
    if (mode === "tablet") {
      // Warn about slides that will not work on tablets before the class sees them.
      const { data: slots } = await db()
        .from("slots")
        .select("order_index, name, tablet_grouping, host_content, screen1_content, screen2_content")
        .eq("lesson_id", lessonId)
        .is("session_id", null)
        .order("order_index");
      const issues = tabletIssues((slots ?? []) as CheckSlot[]).filter((x) => x.level !== "info");
      if (
        issues.length &&
        !window.confirm(`Some slides will not work as planned on tablets:

${describeIssues(issues)}

Run with tablets anyway?`)
      )
        return;
    }
    setLaunching(lessonId);
    try {
      const s = await startSession(lessonId, "live", rooms.some((r) => r.id === roomId) ? roomId : null, mode);
      navigate({ to: "/host", search: { session: s.id } as never });
    } catch (e) {
      toast.error((e as Error).message);
      setLaunching(null);
    }
  };

  const titleOf = (id: string | null) => lessons.find((l) => l.id === id)?.title ?? "A lesson";
  // Sessions still running from today show under "Your day"; older ones under recent.
  const isToday = (r: RecentSession) => r.status !== "ended" && Date.now() - Date.parse(r.created_at) < 18 * 3600_000;
  const today = recent.filter(isToday);
  const past = recent.filter((r) => !isToday(r));
  const filtered = filterLessons(lessons, category, level);
  const pill = (active: boolean) =>
    `h-10 px-5 rounded-full text-sm font-semibold border-2 transition-colors ${
      active ? "bg-primary text-primary-foreground border-primary" : "bg-card/60 border-border hover:border-primary"
    }`;

  return (
    <div className="min-h-screen bg-immersive bg-grid">
      <header className="flex flex-wrap items-center justify-between gap-4 p-8">
        <div>
          <div className="text-xs uppercase tracking-[0.4em] text-[color:var(--cyan)]">My lessons</div>
          <h1 className="text-3xl font-extrabold mt-1 text-glow">Hello, {personName(account).split(" ")[0]}</h1>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {rooms.length > 0 && (
            <label className="flex items-center gap-2 text-sm">
              <span className="text-muted-foreground uppercase tracking-widest text-xs">Room</span>
              <select
                className="h-11 rounded-md border border-border bg-card/60 px-3"
                value={rooms.some((r) => r.id === roomId) ? roomId : ""}
                onChange={(e) => chooseRoom(e.target.value)}
              >
                <option value="">Choose your room</option>
                {rooms.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </select>
            </label>
          )}
          <Link to="/day">
            <Button variant="outline" className="h-11 uppercase tracking-widest">
              Plan the day
            </Button>
          </Link>
          {isAdmin && (
            <Link to="/admin">
              <Button variant="outline" className="h-11 uppercase tracking-widest">
                Admin
              </Button>
            </Link>
          )}
          <a href="/change-password?next=/staff" className="text-xs uppercase tracking-widest text-muted-foreground hover:text-[color:var(--cyan)]">
            Change password
          </a>
          <button
            type="button"
            onClick={() => void signOut()}
            className="text-xs uppercase tracking-widest text-muted-foreground hover:text-[color:var(--orange)]"
          >
            Sign out
          </button>
        </div>
      </header>

      <main className="px-8 pb-16 max-w-5xl mx-auto space-y-12">
        {!loading && <HowItWorks firstTime={recent.length === 0} />}
        {!loading && (
          <YourDay
            sessions={today}
            plans={plans}
            titleOf={(id) => titleOf(id)}
          />
        )}
        {loading ? (
          <div className="text-muted-foreground text-center py-24 text-xl">Loading…</div>
        ) : lessons.length === 0 ? (
          <div className="text-center py-24">
            <div className="text-3xl font-bold mb-3">No lessons yet</div>
            <div className="text-muted-foreground">When the admin team send you a lesson it will appear here.</div>
          </div>
        ) : (
          <section className="space-y-6">
            {lessons.length > 6 && (
              <div className="space-y-3">
                <div className="flex flex-wrap gap-2" role="group" aria-label="Category">
                  {["All", ...CATEGORIES].map((c) => (
                    <button
                      key={c}
                      type="button"
                      aria-pressed={category === c}
                      className={pill(category === c)}
                      onClick={() => {
                        setCategory(c);
                        setLevel("All");
                      }}
                    >
                      {c}
                    </button>
                  ))}
                </div>
                {hasLevels(category) && (
                  <div className="flex flex-wrap gap-2" role="group" aria-label="Level">
                    {["All", ...LEVELS].map((lv) => (
                      <button key={lv} type="button" aria-pressed={level === lv} className={pill(level === lv)} onClick={() => setLevel(lv)}>
                        {lv === "All" ? "All levels" : lv}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
            {filtered.length === 0 && <div className="text-muted-foreground text-center py-12">No lessons in this category.</div>}
            {filtered.map((l) => (
              <div
                key={l.id}
                className="bg-card/60 backdrop-blur border border-border hover:border-[color:var(--cyan)]/60 transition-colors rounded-2xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-6"
              >
                <div className="flex-1">
                  <h2 className="text-2xl font-extrabold">{l.title}</h2>
                  {l.description && <p className="text-muted-foreground mt-1 max-w-2xl line-clamp-2">{l.description}</p>}
                  <div className="mt-3 flex gap-4 text-xs uppercase tracking-widest">
                    <span className="text-[color:var(--cyan)]">{l.estimated_duration_mins} minutes</span>
                    <Link to="/admin/plan/$lessonId" params={{ lessonId: l.id }} className="text-muted-foreground hover:text-[color:var(--cyan)]">
                      Teacher plan
                    </Link>
                    <a href={`/preview/${l.id}`} target="_blank" rel="noopener" className="text-muted-foreground hover:text-[color:var(--cyan)]">
                      Try it first
                    </a>
                  </div>
                </div>
                <div className="flex flex-col gap-2 shrink-0">
                  {(l.delivery ?? "room") !== "tablet" && (
                    <Button
                      onClick={() => void run(l.id, "room")}
                      disabled={launching !== null}
                      className="h-14 px-8 text-lg uppercase tracking-widest font-extrabold disabled:opacity-50"
                    >
                      {launching === l.id ? "Starting…" : l.delivery === "both" ? "Run in the room" : "Run"}
                    </Button>
                  )}
                  {(l.delivery === "tablet" || l.delivery === "both") && (
                    <Button
                      onClick={() => void run(l.id, "tablet")}
                      disabled={launching !== null}
                      variant={l.delivery === "both" ? "outline" : "default"}
                      className="h-14 px-8 text-lg uppercase tracking-widest font-extrabold disabled:opacity-50"
                    >
                      {launching === l.id ? "Starting…" : "Run with tablets"}
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </section>
        )}

        {past.length > 0 && (
          <section>
            <h2 className="text-sm font-extrabold uppercase tracking-widest mb-4 text-[color:var(--cyan)]">Your recent sessions</h2>
            <div className="rounded-xl border border-border divide-y divide-border/40 bg-card/40">
              {past.map((s) => (
                <div key={s.id} className="flex items-center justify-between gap-4 px-4 py-3 text-sm">
                  <span>
                    <span className="font-semibold">{titleOf(s.lesson_id)}</span>
                    <span className="block text-xs text-muted-foreground">
                      {new Date(s.created_at).toLocaleString("en-GB", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
                      {` · reached slide ${s.current_slot_index + 1}`}
                    </span>
                  </span>
                  {s.status === "ended" ? (
                    <span className="text-xs text-muted-foreground uppercase tracking-widest">Ended</span>
                  ) : (
                    <Link to="/host" search={{ session: s.id } as never}>
                      <Button size="sm" variant="outline">
                        Back to it
                      </Button>
                    </Link>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}

/**
 * "Your day": the sessions this tutor has running now and when the screens
 * turn over next. Read-only here; the plan is changed from the Host page's
 * ⏭ button (or by an admin in the control room). Other rooms are never shown.
 */
function YourDay({ sessions, plans, titleOf }: {
  sessions: RecentSession[]; plans: Record<string, DayPlan>; titleOf: (id: string | null) => string;
}) {
  if (sessions.length === 0) return null;
  const now = new Date();
  const hhmm = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
  return (
    <section className="space-y-3">
      <h2 className="text-sm font-extrabold uppercase tracking-widest text-[color:var(--cyan)]">Your day</h2>
      {sessions.map((s) => {
        const plan = plans[s.id];
        const steps = (plan?.steps ?? []).filter((x) => x.at >= hhmm);
        const waiting = s.status === "waiting";
        return (
          <div key={s.id} className="rounded-2xl border-2 border-[color:var(--cyan)]/50 bg-card/60 p-5 flex flex-col md:flex-row md:items-center gap-4">
            <div className="flex-1 min-w-0">
              <div className="text-xs uppercase tracking-widest text-muted-foreground">
                {waiting ? (plan?.startAt ? `Starts at ${fmtTime(plan.startAt)}` : "Ready to start") : "On now"}
              </div>
              <div className="text-xl font-extrabold">{waiting && plan?.firstTitle ? plan.firstTitle : titleOf(s.lesson_id)}</div>
              {steps.length > 0 ? (
                <ol className="mt-2 space-y-0.5 text-sm">
                  {steps.map((x, i) => (
                    <li key={i}>
                      <span className="font-mono tabular-nums text-[color:var(--cyan)]">{fmtTime(x.at)}</span>
                      {" · "}
                      {x.end ? "End of the day: the screens go home" : x.lessonTitle}
                    </li>
                  ))}
                </ol>
              ) : (
                <div className="mt-1 text-sm text-muted-foreground">No more changes planned today.</div>
              )}
              <div className="mt-2 text-xs text-muted-foreground">
                The Host page runs these times, so keep it open. To change them, use the ⏭ button on the Host page.
              </div>
            </div>
            <Link to="/host" search={{ session: s.id } as never}>
              <Button className="h-12 px-6 uppercase tracking-widest font-extrabold">Open the Host page</Button>
            </Link>
          </div>
        );
      })}
    </section>
  );
}

const STEPS = [
  { n: 1, title: "Pick a lesson", body: "Find your lesson below and press Run (or Run with tablets). A page opens: put it on the big screen." },
  { n: 2, title: "Learners join", body: "With tablets or phones they type the code on the big screen, or scan it. In the room they use the two touch screens." },
  { n: 3, title: "Press Start", body: "Then press Next slide, or the right arrow key. Your phone can be the remote: scan the small code on the big screen." },
  { n: 4, title: "Press End", body: "With tablets, the class answers two quick questions first. Those answers show the impact of your session." },
];

/** Four plain steps. Open for a tutor's first lesson, tucked away after that. */
function HowItWorks({ firstTime }: { firstTime: boolean }) {
  const list = (
    <ol className="grid gap-3 md:grid-cols-4">
      {STEPS.map((s) => (
        <li key={s.n} className="rounded-xl bg-card/60 border border-border p-4">
          <div className="flex items-center gap-2 font-bold">
            <span className="grid place-items-center w-7 h-7 rounded-full bg-[color:var(--cyan)] text-black text-sm">{s.n}</span>
            {s.title}
          </div>
          <p className="text-sm text-muted-foreground mt-2">{s.body}</p>
        </li>
      ))}
    </ol>
  );
  return firstTime ? (
    <section className="rounded-2xl border-2 border-[color:var(--cyan)]/40 bg-card/30 p-5 space-y-3">
      <h2 className="text-lg font-extrabold">Your first lesson: 4 steps</h2>
      {list}
    </section>
  ) : (
    <details className="rounded-2xl border border-border bg-card/30 p-4">
      <summary className="cursor-pointer font-bold">How it works (4 steps)</summary>
      <div className="mt-3">{list}</div>
    </details>
  );
}
