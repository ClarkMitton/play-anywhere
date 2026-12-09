// Staff home — /staff: the session library.
//
// Clark (8 Dec 2026): a calm, Kahoot-like library of first-slide thumbnails
// that open a details sheet. Flat midnight ground (never the full room art,
// which turned see-through cards muddy brown), one tool row (search, Subject,
// Length, Create a session), then shelves: Featured, Most run this term, and
// All sessions A to Z. Every staff member sees the same library and may run
// any session in it (docs/sql/phase2/15-everyone-runs.sql).
// Admins get a Manage tab on each sheet (the old admin Lessons tab), a Blank
// session button and an Archived shelf. Plan in docs/create-handover.md §11.
//
// Starting a lesson goes through create_session, which records who ran it and
// where. Run counts come from library_run_counts (docs/sql/phase2/14-library.sql).

import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { RequireAccess, useSignedIn } from "@/components/RequireAccess";
import { db, personName, readStaffRoom, signOut, STAFF_ROOM_KEY, startSession } from "@/lib/account";
import { CATEGORIES } from "@/lib/categories";
import type { Room } from "@/components/admin/RoomsTab";
import { describeIssues, tabletIssues, type CheckSlot } from "@/lib/tabletCheck";
import { fmtTime, type DayPlan } from "@/components/SessionHandover";
import { ScreendHome, ScreendLogo } from "@/components/ScreendLogo";
import type { ContentDef } from "@/types/slot";
import {
  ALL_SUBJECTS,
  LENGTHS,
  byTitle,
  cannotFeature,
  saveFeatured,
  isFiltering,
  matchesFilters,
  mostRun,
  pickCovers,
  termStart,
  type LibraryLesson,
} from "@/lib/library";
import { FEATURE_LIMIT, Shelf } from "@/components/library/LibraryCard";
import { DetailsSheet } from "@/components/library/DetailsSheet";
import { BlankSessionDialog } from "@/components/library/BlankSessionDialog";

export const Route = createFileRoute("/staff")({
  head: () => ({ meta: [{ title: "Library · SCREEN'D" }] }),
  component: () => (
    <RequireAccess role="staff">
      <StaffHome />
    </RequireAccess>
  ),
});

type Lesson = LibraryLesson & { delivery?: "room" | "tablet" | "both" | null };

type RecentSession = {
  id: string;
  lesson_id: string | null;
  status: string;
  current_slot_index: number;
  created_at: string;
  ended_at: string | null;
};

const field =
  "min-w-0 max-w-full rounded-xl border border-[#27407c] bg-[#0a2456] px-3 py-2.5 text-[#f4f1ff] placeholder:text-[#9fb0d6] focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[#ffd30c]";
const quietLink =
  "rounded text-[13px] text-[#9fb0d6] hover:text-[#f4f1ff] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#ffd30c]";

function StaffHome() {
  const { account, isAdmin } = useSignedIn();
  const navigate = useNavigate();
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [covers, setCovers] = useState<Record<string, ContentDef>>({});
  const [runs, setRuns] = useState<Record<string, number> | null>(null);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [roomId, setRoomId] = useState("");
  const [recent, setRecent] = useState<RecentSession[]>([]);
  // Today's plans for the sessions this tutor has running (session_plans, script 07).
  const [plans, setPlans] = useState<Record<string, DayPlan>>({});
  const [loading, setLoading] = useState(true);
  const [launching, setLaunching] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [subject, setSubject] = useState(ALL_SUBJECTS);
  const [length, setLength] = useState<string>(LENGTHS[0]);
  const [open, setOpen] = useState<string | null>(null);
  const [blankOpen, setBlankOpen] = useState(false);
  const opener = useRef<HTMLElement | null>(null);

  const loadLessons = useCallback(async () => {
    const cols = "id, title, description, estimated_duration_mins, category, level, delivery, featured, archived";
    // Everyone sees the same library; admins also see archived sessions (on their own shelf).
    // A session made on Create is seen by its maker and admins until an admin
    // publishes it (16-create.sql; before that script the columns are missing).
    const fetchLessons = (withOwner: boolean) => {
      let query = db().from("lessons").select(withOwner ? `${cols}, published, created_by` : cols).order("title");
      if (!isAdmin) query = query.eq("archived", false);
      return query;
    };
    let { data, error } = await fetchLessons(true);
    if (error && /published|created_by|column/i.test(error.message)) ({ data, error } = await fetchLessons(false));
    if (error) toast.error(`The library could not load: ${error.message}`);
    const list = ((data ?? []) as unknown as Lesson[])
      .filter((l) => isAdmin || l.published !== false || l.created_by === account.id)
      .map((l) => ({ ...l, featured: !!l.featured, archived: !!l.archived }));
    setLessons(list);
    const ids = list.map((l) => l.id);
    if (ids.length) {
      // The first few design slides of each lesson: enough to find its cover.
      const { data: sl } = await db()
        .from("slots")
        .select("lesson_id, order_index, host_content")
        .in("lesson_id", ids)
        .is("session_id", null)
        .lte("order_index", 2);
      setCovers(pickCovers((sl ?? []) as { lesson_id: string; order_index: number; host_content: ContentDef | null }[]));
    }
  }, [isAdmin, account.id]);

  useEffect(() => {
    setRoomId(readStaffRoom() ?? "");
    (async () => {
      const [, { data: rs }, { data: mine }, counts] = await Promise.all([
        loadLessons(),
        db().from("rooms").select("id, name, kind, active").eq("active", true).order("name"),
        db()
          .from("sessions")
          .select("id, lesson_id, status, current_slot_index, created_at, ended_at")
          .eq("owner_id", account.id)
          .eq("kind", "live")
          .order("created_at", { ascending: false })
          .limit(10),
        db().rpc("library_run_counts", { p_since: termStart().toISOString() }),
      ]);
      setRooms((rs ?? []) as Room[]);
      // No counts before script 14: the shelf simply does not show.
      if (!counts.error) {
        setRuns(Object.fromEntries(((counts.data ?? []) as { lesson_id: string; runs: number }[]).map((r) => [r.lesson_id, r.runs])));
      }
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
  }, [account.id, isAdmin, loadLessons]);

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

  const closeSheet = useCallback(() => {
    setOpen(null);
    // Back to the card that opened it.
    requestAnimationFrame(() => opener.current?.focus());
  }, []);

  const titleOf = (id: string | null) => lessons.find((l) => l.id === id)?.title ?? "A session";
  // Sessions still running from today show under "Your day"; older ones under recent.
  const isToday = (r: RecentSession) => r.status !== "ended" && Date.now() - Date.parse(r.created_at) < 18 * 3600_000;
  const today = recent.filter(isToday);
  const past = recent.filter((r) => !isToday(r));

  const live = useMemo(() => lessons.filter((l) => !l.archived), [lessons]);
  const archived = useMemo(() => lessons.filter((l) => l.archived).sort(byTitle), [lessons]);
  const filtering = isFiltering(q, subject, length);
  const results = useMemo(() => live.filter((l) => matchesFilters(l, q, subject, length)).sort(byTitle), [live, q, subject, length]);
  const featured = useMemo(() => live.filter((l) => l.featured).sort(byTitle), [live]);
  const popular = useMemo(() => (runs ? mostRun(live, runs) : []), [live, runs]);
  const az = useMemo(() => [...live].sort(byTitle), [live]);
  // The star on each card (admins): features or unfeatures at once, the card
  // changes before the database answers, and goes back if it refuses.
  const toggleFeatured = async (l: Lesson) => {
    const next = !l.featured;
    if (next && lessons.filter((x) => x.featured && !x.archived).length >= FEATURE_LIMIT) {
      toast.error(`You can feature up to ${FEATURE_LIMIT} sessions. Unfeature one first.`);
      return;
    }
    const blocked = next ? cannotFeature(l) : null;
    if (blocked) {
      toast.error(blocked);
      return;
    }
    const set = (featured: boolean) => setLessons((all) => all.map((x) => (x.id === l.id ? { ...x, featured } : x)));
    set(next);
    const problem = await saveFeatured(db() as never, l.id, next);
    if (problem) {
      set(!next);
      toast.error(problem);
      return;
    }
    toast.success(next ? `"${l.title}" is featured.` : `"${l.title}" is no longer featured.`);
  };
  const star = isAdmin ? toggleFeatured : undefined;
  const openLesson = (l: Lesson, el: HTMLElement) => {
    opener.current = el;
    setOpen(l.id);
  };

  return (
    <div className="min-h-screen bg-[#021841] text-[#f4f1ff] [color-scheme:dark]">
      <div className="mx-auto flex max-w-[1160px] flex-col gap-7 px-4 pb-14 pt-5 sm:px-6">
        {/* Account line: quiet, above the tools. */}
        <div className="flex flex-wrap items-center justify-end gap-x-4 gap-y-2 text-[13px] text-[#9fb0d6]">
          <span className="mr-auto">Hello, {personName(account).split(" ")[0]}</span>
          {rooms.length > 0 && (
            <label className="flex items-center gap-2">
              Room
              <select
                className={`${field} py-1.5 text-[13px]`}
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
          {isAdmin && (
            <Link to="/day" className={quietLink}>
              Plan the day
            </Link>
          )}
          {isAdmin && (
            <Link to="/admin" className={quietLink}>
              Admin
            </Link>
          )}
          <a href="/change-password?next=/staff" className={quietLink}>
            Change password
          </a>
          <button type="button" onClick={() => void signOut()} className={quietLink}>
            Sign out
          </button>
        </div>

        {/* The one tool row. */}
        <div className="flex flex-wrap items-center gap-3" role="search">
          <h1 className="m-0 mr-2 text-[22px]">
            <ScreendHome>
              <ScreendLogo layout="inline" size="1.1rem" />
            </ScreendHome>
            <span className="sr-only"> session library</span>
          </h1>
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search sessions"
            aria-label="Search sessions"
            className={`${field} flex-[1_1_220px]`}
          />
          <select aria-label="Subject" value={subject} onChange={(e) => setSubject(e.target.value)} className={field}>
            {[ALL_SUBJECTS, ...CATEGORIES].map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <select aria-label="Length" value={length} onChange={(e) => setLength(e.target.value)} className={field}>
            {LENGTHS.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          {isAdmin && (
            <button
              type="button"
              onClick={() => setBlankOpen(true)}
              className="rounded-xl border border-[#27407c] px-4 py-2.5 font-semibold hover:border-[#f4f1ff] focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[#ffd30c]"
            >
              Blank session
            </button>
          )}
          <a
            href="/create"
            className="rounded-xl bg-[#f44614] px-[18px] py-[11px] font-bold text-white hover:brightness-110 focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[#ffd30c]"
          >
            Create a session
          </a>
        </div>

        {!loading && <HowItWorks firstTime={recent.length === 0} />}
        {!loading && <YourDay sessions={today} plans={plans} titleOf={titleOf} />}

        {loading ? (
          <div className="py-24 text-center text-xl text-[#9fb0d6]">Loading the library…</div>
        ) : lessons.length === 0 ? (
          <div className="py-24 text-center">
            <div className="mb-3 text-3xl font-bold">No sessions yet</div>
            <div className="text-[#9fb0d6]">Sessions the admin team make will appear here.</div>
          </div>
        ) : filtering ? (
          <Shelf
            title={`${results.length} session${results.length === 1 ? "" : "s"}`}
            lessons={results}
            covers={covers}
            onOpen={openLesson}
            onToggleFeatured={star}
            grid
            empty="Nothing matches. Try fewer words, or another subject or length."
            extra={
              <button
                type="button"
                className={`${quietLink} underline underline-offset-[3px]`}
                onClick={() => {
                  setQ("");
                  setSubject(ALL_SUBJECTS);
                  setLength(LENGTHS[0]);
                }}
              >
                Clear
              </button>
            }
          />
        ) : (
          <>
            {featured.length > 0 && <Shelf title="Featured" lessons={featured} covers={covers} onOpen={openLesson} onToggleFeatured={star} />}
            {popular.length > 0 && <Shelf title="Most run this term" lessons={popular} covers={covers} onOpen={openLesson} onToggleFeatured={star} />}
            <Shelf title="All sessions A to Z" lessons={az} covers={covers} onOpen={openLesson} onToggleFeatured={star} grid />
            {isAdmin && archived.length > 0 && (
              <Shelf title="Archived (admins only)" lessons={archived} covers={covers} onOpen={openLesson} />
            )}
          </>
        )}

        {past.length > 0 && (
          <section className="grid gap-3">
            <h2 className="m-0 text-lg font-semibold">Your recent sessions</h2>
            <div className="divide-y divide-[#27407c] rounded-xl bg-[#0a2456]">
              {past.map((s) => (
                <div key={s.id} className="flex items-center justify-between gap-4 px-4 py-3 text-sm">
                  <span>
                    <span className="font-semibold">{titleOf(s.lesson_id)}</span>
                    <span className="block text-xs text-[#9fb0d6]">
                      {new Date(s.created_at).toLocaleString("en-GB", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
                      {` · reached slide ${s.current_slot_index + 1}`}
                    </span>
                  </span>
                  {s.status === "ended" ? (
                    <span className="text-xs text-[#9fb0d6]">Ended</span>
                  ) : (
                    <Link
                      to="/host"
                      search={{ session: s.id } as never}
                      className="rounded-xl border border-[#27407c] px-3 py-1.5 font-semibold hover:border-[#f4f1ff]"
                    >
                      Back to it
                    </Link>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}
      </div>

      {open && (
        <DetailsSheet
          lessonId={open}
          cover={covers[open]}
          isAdmin={isAdmin}
          launching={launching !== null}
          featuredCount={featured.length}
          onRun={(mode) => void run(open, mode)}
          onClose={closeSheet}
          onChanged={(deleted) => {
            if (deleted) setOpen(null);
            void loadLessons();
          }}
        />
      )}

      {isAdmin && (
        <BlankSessionDialog
          open={blankOpen}
          onClose={() => setBlankOpen(false)}
          onCreate={(lesson) => {
            setBlankOpen(false);
            window.location.href = `/admin/designer/${lesson.id}`;
          }}
        />
      )}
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
    <section className="grid gap-3">
      <h2 className="m-0 text-lg font-semibold">Your day</h2>
      {sessions.map((s) => {
        const plan = plans[s.id];
        const steps = (plan?.steps ?? []).filter((x) => x.at >= hhmm);
        const waiting = s.status === "waiting";
        return (
          <div key={s.id} className="flex flex-col gap-4 rounded-2xl bg-[#0a2456] p-5 md:flex-row md:items-center">
            <div className="min-w-0 flex-1">
              <div className="text-xs font-semibold uppercase tracking-[0.12em] text-[#9fb0d6]">
                {waiting ? (plan?.startAt ? `Starts at ${fmtTime(plan.startAt)}` : "Ready to start") : "On now"}
              </div>
              <div className="text-xl font-bold">{waiting && plan?.firstTitle ? plan.firstTitle : titleOf(s.lesson_id)}</div>
              {steps.length > 0 ? (
                <ol className="mt-2 space-y-0.5 text-sm">
                  {steps.map((x, i) => (
                    <li key={i}>
                      <span className="font-mono tabular-nums text-[#ffd30c]">{fmtTime(x.at)}</span>
                      {" · "}
                      {x.end ? "End of the day: the screens go home" : x.lessonTitle}
                    </li>
                  ))}
                </ol>
              ) : (
                <div className="mt-1 text-sm text-[#9fb0d6]">No more changes planned today.</div>
              )}
              <div className="mt-2 text-xs text-[#9fb0d6]">
                The Host page runs these times, so keep it open. To change them, use the ⏭ button on the Host page.
              </div>
            </div>
            <Link
              to="/host"
              search={{ session: s.id } as never}
              className="rounded-xl bg-[#f44614] px-5 py-3 font-bold text-white hover:brightness-110 focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[#ffd30c]"
            >
              Open the Host page
            </Link>
          </div>
        );
      })}
    </section>
  );
}

const STEPS = [
  { n: 1, title: "Pick a session", body: "Press a session below, then Run it. A page opens: put it on the big screen." },
  { n: 2, title: "Learners join", body: "With tablets or phones they type the code on the big screen, or scan it. In the room they use the two touch screens." },
  { n: 3, title: "Press Start", body: "Then press Next slide, or the right arrow key. Your phone can be the remote: scan the small code on the big screen." },
  { n: 4, title: "Press End", body: "With tablets, the class answers two quick questions first. Those answers show the impact of your session." },
];

/** Four plain steps. Open for a tutor's first session, tucked away after that. */
function HowItWorks({ firstTime }: { firstTime: boolean }) {
  const list = (
    <ol className="m-0 grid list-none gap-3 p-0 md:grid-cols-4">
      {STEPS.map((s) => (
        <li key={s.n} className="rounded-xl bg-[#021841] p-4">
          <div className="flex items-center gap-2 font-semibold">
            <span className="grid h-7 w-7 place-items-center rounded-full bg-[#ffd30c] text-sm font-bold text-[#021841]">{s.n}</span>
            {s.title}
          </div>
          <p className="m-0 mt-2 text-sm text-[#9fb0d6]">{s.body}</p>
        </li>
      ))}
    </ol>
  );
  return firstTime ? (
    <section className="grid gap-3 rounded-2xl bg-[#0a2456] p-5">
      <h2 className="m-0 text-lg font-semibold">Your first session: 4 steps</h2>
      {list}
    </section>
  ) : (
    <details className="rounded-2xl bg-[#0a2456] px-5 py-3">
      <summary className="cursor-pointer font-semibold">How it works (4 steps)</summary>
      <div className="mt-3 pb-2">{list}</div>
    </details>
  );
}
