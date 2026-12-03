// Control room — /control (admins only)
// Every room at a glance: what is running, who is running it, how far through,
// how many learners, whether the Host page is still open, and the next
// turnover. Admins can end a session, lock joining, and change a room's day
// plan (the Host page takes the change within a minute; it stays the clock).
//
// Reads control_room() every 10 seconds (docs/sql/phase2/07-control-room.sql).
// No realtime: this page must add nothing to what the classrooms use.

import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import { db } from "@/lib/account";
import { runHousekeeping } from "@/lib/usage";
import { RequireAccess } from "@/components/RequireAccess";
import { Button } from "@/components/ui/button";
import {
  DayRows,
  fmtTime,
  rowsToSteps,
  stepsToRows,
  useLessons,
  type DayPlan,
} from "@/components/SessionHandover";

export const Route = createFileRoute("/control")({
  head: () => ({ meta: [{ title: "Control room · Digital Learning Portal" }] }),
  component: () => (
    <RequireAccess role="admin">
      <ControlRoom />
    </RequireAccess>
  ),
});

type Live = {
  id: string;
  status: "waiting" | "active";
  mode: "room" | "tablet" | null;
  started_at: string;
  slide: number;
  slides: number;
  lesson_id: string;
  lesson: string | null;
  tutor: string | null;
  learners: number;
  class_code: string | null;
  locked: boolean | null;
  blocked: number;
  host_seen_at: string | null;
  plan: DayPlan | null;
};
type Room = { id: string; name: string; kind: string; sessions: Live[] };
type Data = { now: string; rooms: Room[]; no_room: Live[] };

const POLL_MS = 10_000;
/** The Host page says it is open every 30 s; after 75 s without word it is probably closed. */
const HOST_STALE_SECS = 75;

const clock = (iso: string) => new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });

function ControlRoom() {
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [missing, setMissing] = useState(false);
  const [editing, setEditing] = useState<{ session: Live; room: string } | null>(null);

  const load = useCallback(async () => {
    const { data: d, error: e } = await db().rpc("control_room");
    if (e) {
      // Before script 07 the function does not exist.
      if (/control_room|PGRST202|42883|does not exist|schema cache/i.test(`${e.code} ${e.message}`)) setMissing(true);
      else setError(e.message);
      return;
    }
    setMissing(false);
    setError(null);
    setData(d as Data);
  }, []);

  useEffect(() => {
    runHousekeeping().catch((e) => console.warn("Clean-up did not run:", e));
  }, []);

  useEffect(() => {
    void load();
    const id = window.setInterval(() => {
      if (document.visibilityState === "visible") void load();
    }, POLL_MS);
    const wake = () => document.visibilityState === "visible" && void load();
    document.addEventListener("visibilitychange", wake);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", wake);
    };
  }, [load]);

  const running = data ? data.rooms.reduce((n, r) => n + r.sessions.length, 0) + data.no_room.length : 0;

  return (
    <div className="min-h-screen bg-background">
      <header className="flex flex-wrap items-center justify-between gap-4 px-8 py-6 border-b border-border/60">
        <div>
          <div className="text-xs uppercase tracking-[0.4em] text-[color:var(--cyan)]">Control room</div>
          <h1 className="text-3xl font-extrabold mt-1 text-glow">
            {data ? `${running} running now` : "Rooms"}
          </h1>
        </div>
        <div className="flex items-center gap-4 text-sm">
          {data && <span className="text-muted-foreground">Updated {clock(data.now)} · every 10 seconds</span>}
          <a href="/admin" className="text-muted-foreground hover:text-[color:var(--cyan)] uppercase tracking-widest">
            ← Admin
          </a>
        </div>
      </header>

      <main className="p-6 md:p-8 space-y-6 max-w-7xl mx-auto">
        {missing && (
          <div className="rounded-2xl border border-[color:var(--orange)]/60 p-5 text-[color:var(--orange)]">
            The control room needs <code>docs/sql/phase2/07-control-room.sql</code>. Run it in Lovable, then reload.
          </div>
        )}
        {error && <div className="rounded-2xl border border-[color:var(--orange)]/60 p-5 text-[color:var(--orange)]">{error}</div>}

        {data && data.rooms.length === 0 && data.no_room.length === 0 && (
          <p className="text-muted-foreground">No rooms yet. Add them on the Admin page, Rooms tab.</p>
        )}

        {data && (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {data.rooms.map((r) => (
              <RoomCard key={r.id} title={r.name} kind={r.kind} sessions={r.sessions} now={data.now}
                onChanged={load} onEdit={(s) => setEditing({ session: s, room: r.name })} />
            ))}
            {data.no_room.length > 0 && (
              <RoomCard title="No room chosen" sessions={data.no_room} now={data.now}
                onChanged={load} onEdit={(s) => setEditing({ session: s, room: "No room chosen" })} />
            )}
          </div>
        )}
      </main>

      {editing && (
        <PlanEditor
          session={editing.session}
          room={editing.room}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            void load();
          }}
        />
      )}
    </div>
  );
}

function RoomCard({ title, kind, sessions, now, onChanged, onEdit }: {
  title: string; kind?: string; sessions: Live[]; now: string;
  onChanged: () => void; onEdit: (s: Live) => void;
}) {
  return (
    <section className={`rounded-3xl border p-5 space-y-4 ${sessions.length ? "border-[color:var(--cyan)]/50 bg-card/60" : "border-border bg-card/30"}`}>
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-xl font-extrabold truncate">{title}</h2>
        {kind && (
          <span className="text-[10px] uppercase tracking-widest text-muted-foreground border border-border rounded-full px-2 py-0.5">
            {kind === "tablet" ? "Tablet class" : "Immersive room"}
          </span>
        )}
      </div>
      {sessions.length === 0 && <p className="text-muted-foreground">Free</p>}
      {sessions.map((s) => (
        <SessionRow key={s.id} s={s} now={now} onChanged={onChanged} onEdit={() => onEdit(s)} />
      ))}
      {sessions.length > 1 && (
        <p className="text-xs text-[color:var(--orange)]">More than one session is open in this room. The older one was probably left running.</p>
      )}
    </section>
  );
}

function SessionRow({ s, now, onChanged, onEdit }: { s: Live; now: string; onChanged: () => void; onEdit: () => void }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const tablet = s.mode === "tablet";
  const next = s.plan?.steps?.[0];
  const more = (s.plan?.steps?.length ?? 0) - 1;

  // Ages from the database's clock, so a PC with the wrong time cannot mislead.
  const seenSecs = s.host_seen_at ? (Date.parse(now) - Date.parse(s.host_seen_at)) / 1000 : null;
  const hostOpen = seenSecs !== null && seenSecs < HOST_STALE_SECS;

  const act = async (fn: string, args: Record<string, unknown>) => {
    setBusy(true);
    setErr(null);
    const { error } = await db().rpc(fn, args);
    setBusy(false);
    if (error) setErr(error.message);
    else onChanged();
  };

  const end = () => {
    const extra = tablet ? "\n\nThe class will not be asked the two end-of-class questions." : "";
    if (window.confirm(`End "${s.lesson ?? "this lesson"}" now? Every screen in the room goes back to the start.${extra}`))
      void act("control_end_session", { p_session: s.id });
  };

  return (
    <div className="rounded-2xl border border-border bg-background/60 p-4 space-y-2">
      <div className="font-bold text-lg leading-snug">{s.lesson ?? "Unknown lesson"}</div>
      <div className="text-sm text-muted-foreground">
        {s.tutor ?? "Unknown tutor"} · since {clock(s.started_at)}
      </div>
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
        <span>{s.status === "waiting" ? "Waiting to start" : `Slide ${s.slide} of ${s.slides}`}</span>
        {tablet && (
          <span>
            {s.learners} learner{s.learners === 1 ? "" : "s"}
            {s.class_code ? ` · code ${s.class_code}` : ""}
            {s.locked ? " · joining locked" : ""}
          </span>
        )}
        {s.blocked > 0 && <span className="text-[color:var(--orange)]">{s.blocked} blocked</span>}
      </div>
      <div className={`text-sm ${hostOpen ? "text-[color:var(--cyan)]" : "text-[color:var(--orange)]"}`}>
        {seenSecs === null
          ? "Host page: no word yet"
          : hostOpen
            ? "Host page open"
            : `Host page closed? Last heard ${Math.round(seenSecs / 60)} min ago`}
      </div>
      <div className="text-sm text-muted-foreground">
        {next
          ? `Next: ${fmtTime(next.at)} ${next.end ? "end of the day" : next.lessonTitle}${more > 0 ? ` (+${more} more)` : ""}`
          : "No turnovers planned"}
      </div>
      {err && <div className="text-sm text-[color:var(--orange)]">{err}</div>}
      <div className="flex flex-wrap gap-2 pt-1">
        <Button size="sm" variant="outline" disabled={busy} onClick={onEdit}>Day plan</Button>
        {tablet && s.class_code && (
          <Button size="sm" variant="outline" disabled={busy}
            onClick={() => void act("lock_session", { p_session: s.id, p_locked: !s.locked })}>
            {s.locked ? "Open joining" : "Lock joining"}
          </Button>
        )}
        <Button size="sm" variant="outline" disabled={busy} onClick={end}
          className="border-[color:var(--orange)]/60 text-[color:var(--orange)]">End</Button>
      </div>
    </div>
  );
}

function PlanEditor({ session, room, onClose, onSaved }: {
  session: Live; room: string; onClose: () => void; onSaved: () => void;
}) {
  const lessons = useLessons();
  const [rows, setRows] = useState(() => {
    const steps = session.plan?.steps ?? [];
    return steps.length ? stepsToRows(steps) : [{ at: "", lessonId: "" }];
  });
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const save = async () => {
    const steps = rowsToSteps(rows, lessons);
    if (typeof steps === "string") return setError(steps);
    setSaving(true);
    const plan: DayPlan = { ...(session.plan ?? {}), steps };
    const { error: e } = await db().rpc("save_session_plan", { p_session: session.id, p_plan: plan });
    setSaving(false);
    if (e) return setError(e.message);
    onSaved();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4" onClick={onClose}>
      <div className="bg-card border-2 border-[color:var(--cyan)]/60 rounded-3xl p-8 w-full max-w-2xl max-h-[90vh] overflow-auto space-y-5"
        onClick={(e) => e.stopPropagation()}>
        <div>
          <div className="text-[10px] uppercase tracking-[0.4em] text-[color:var(--cyan)]">{room}</div>
          <h2 className="text-2xl font-extrabold mt-1">Rest of the day</h2>
          <p className="text-sm text-muted-foreground mt-2">
            Now running: {session.lesson ?? "a lesson"}. The Host page in the room picks up the change within a
            minute and runs it. If the Host page is closed, nothing will turn over.
          </p>
        </div>
        <DayRows rows={rows} setRows={setRows} lessons={lessons} />
        {error && <div className="text-sm text-[color:var(--orange)]">{error}</div>}
        <div className="flex gap-3 justify-end">
          {(session.plan?.steps?.length ?? 0) > 0 && (
            <Button variant="ghost" className="mr-auto" disabled={saving}
              onClick={() => setRows([])}>Clear all</Button>
          )}
          <Button variant="outline" onClick={onClose}>Close</Button>
          <Button onClick={save} disabled={saving} className="font-extrabold">{saving ? "Saving…" : "Save"}</Button>
        </div>
      </div>
    </div>
  );
}
