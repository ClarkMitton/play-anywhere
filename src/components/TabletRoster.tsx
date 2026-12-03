// The Host's view of a tablet class: the lobby (class code, who has joined,
// Lock, names setting, Start) and, once running, a small panel with who is
// here, blocked attempts, Pause sending, and Remove / New name per learner.
//
// The roster is read from `participants` by polling (every 3 s in the lobby,
// 15 s during the lesson); there is no presence channel. "Here now" means seen
// in the last 90 seconds.

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { db } from "@/lib/account";
import { iconFor } from "@/lib/tablet";

export type RosterEntry = {
  id: string;
  name: string;
  icon: string;
  team: "blue" | "red";
  removed: boolean;
  device_label: string | null;
  last_seen_at: string;
};

type Moderation = { id: string; kind: string; text: string | null; participant_id: string | null; created_at: string };

const HERE_MS = 90_000;
export const isHere = (p: RosterEntry) => !p.removed && Date.now() - new Date(p.last_seen_at).getTime() < HERE_MS;

export function useRoster(sessionId: string, running: boolean, enabled = true) {
  const [people, setPeople] = useState<RosterEntry[]>([]);
  const [code, setCode] = useState<string | null>(null);
  const [locked, setLocked] = useState(false);
  const [namesMode, setNamesMode] = useState<"choose" | "auto">("choose");
  const [events, setEvents] = useState<Moderation[]>([]);

  const load = useCallback(async () => {
    if (!enabled || !sessionId) return;
    const [{ data: ps }, { data: j }, { data: ev }] = await Promise.all([
      db().from("participants").select("id, name, icon, team, removed, device_label, last_seen_at").eq("session_id", sessionId).order("join_no"),
      db().from("session_join").select("class_code, locked, names_mode").eq("session_id", sessionId).maybeSingle(),
      db().from("moderation_events").select("id, kind, text, participant_id, created_at").eq("session_id", sessionId)
        .in("kind", ["blocked_word", "link", "too_long", "rate_limited"]).order("created_at", { ascending: false }).limit(50),
    ]);
    setPeople((ps ?? []) as RosterEntry[]);
    if (j) {
      setCode(j.class_code);
      setLocked(j.locked);
      setNamesMode(j.names_mode);
    }
    setEvents((ev ?? []) as Moderation[]);
  }, [sessionId, enabled]);

  useEffect(() => {
    if (!enabled || !sessionId) return;
    void load();
    const id = window.setInterval(load, running ? 15_000 : 3_000);
    return () => window.clearInterval(id);
  }, [load, running, enabled, sessionId]);

  const act = async (fn: string, args: Record<string, unknown>) => {
    const { error } = await db().rpc(fn, args);
    if (error) toast.error(error.message);
    await load();
  };

  return {
    people,
    code,
    locked,
    namesMode,
    events,
    reload: load,
    setLocked: (v: boolean) => act("lock_session", { p_session: sessionId, p_locked: v }),
    setNamesMode: (v: "choose" | "auto") => act("set_names_mode", { p_session: sessionId, p_mode: v }),
    remove: (p: RosterEntry) => {
      if (window.confirm(`Remove ${p.name}? Their answers are hidden and this tablet cannot rejoin this class.`))
        void act("remove_participant", { p_id: p.id });
    },
    rename: (p: RosterEntry) => {
      if (window.confirm(`Give ${p.name} a new name?`)) void act("reset_participant_name", { p_id: p.id });
    },
  };
}

type Roster = ReturnType<typeof useRoster>;

function PersonChip({ p, roster }: { p: RosterEntry; roster: Roster }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className={`rounded-full px-4 py-2 text-lg font-semibold border-2 ${
          p.removed ? "opacity-40 line-through border-border" : isHere(p) ? "border-[color:var(--cyan)]/60 bg-card/70" : "border-border bg-card/40 opacity-70"
        }`}
        title={p.device_label ?? undefined}
      >
        {iconFor(p.icon)} {p.name}
      </button>
      {open && !p.removed && (
        <div className="absolute z-20 mt-1 left-0 rounded-xl border border-border bg-card p-2 flex flex-col gap-1 shadow-xl min-w-40">
          {p.device_label && <div className="text-xs text-muted-foreground px-2">{p.device_label}</div>}
          <Button size="sm" variant="outline" onClick={() => { setOpen(false); roster.rename(p); }}>New name</Button>
          <Button size="sm" variant="destructive" onClick={() => { setOpen(false); roster.remove(p); }}>Remove</Button>
        </div>
      )}
    </div>
  );
}

/** The Host's waiting screen for a tablet class. */
export function TabletLobby({ roster, lessonTitle, onStart, onEnd }: { roster: Roster; lessonTitle?: string | null; onStart: () => void; onEnd: () => void }) {
  const joined = roster.people.filter((p) => !p.removed);
  const [origin, setOrigin] = useState("");
  useEffect(() => setOrigin(window.location.host), []);
  return (
    <div className="min-h-screen bg-immersive bg-grid flex flex-col items-center p-8 gap-6">
      {lessonTitle && <div className="text-xl text-muted-foreground">{lessonTitle}</div>}
      <div className="text-center">
        <div className="text-2xl md:text-3xl font-bold">Open the app on your tablet and type</div>
        <div className="font-mono font-extrabold text-[color:var(--cyan)] text-glow tracking-[0.15em] leading-none my-4" style={{ fontSize: "min(22vw, 11rem)" }}>
          {roster.code ?? "······"}
        </div>
        <div className="text-muted-foreground">or go to {origin}/join</div>
      </div>
      <div className="text-2xl font-bold">{joined.length} joined</div>
      <div className="flex flex-wrap justify-center gap-3 max-w-6xl">
        {roster.people.map((p) => (
          <PersonChip key={p.id} p={p} roster={roster} />
        ))}
      </div>
      <div className="flex flex-wrap items-center justify-center gap-4 mt-auto pt-6">
        <Button variant="outline" onClick={() => void roster.setLocked(!roster.locked)}>
          {roster.locked ? "🔒 Closed to new joiners (open)" : "Close to new joiners"}
        </Button>
        <Button variant="outline" onClick={() => void roster.setNamesMode(roster.namesMode === "auto" ? "choose" : "auto")}>
          {roster.namesMode === "auto" ? "Names: given only (allow first names)" : "Names: may use first name (given only)"}
        </Button>
        <Button onClick={onStart} disabled={joined.length === 0} className="h-16 px-12 text-xl uppercase tracking-widest font-extrabold">
          Start
        </Button>
        <Button variant="ghost" onClick={onEnd}>End</Button>
      </div>
    </div>
  );
}

/** Who tried to send what: for the tutor's phone remote only, never the big screen. */
export function ModerationList({ roster }: { roster: Roster }) {
  const nameOf = (id: string | null) => {
    const p = roster.people.find((x) => x.id === id);
    return p ? `${p.name}${p.device_label ? ` (${p.device_label})` : ""}` : "Someone";
  };
  if (roster.events.length === 0) return <p className="text-sm text-muted-foreground">Nothing blocked so far.</p>;
  return (
    <ul className="text-sm space-y-1">
      {roster.events.map((e) => (
        <li key={e.id}>
          <b>{nameOf(e.participant_id)}</b>:{" "}
          {e.kind === "link" ? "tried to send a link" : e.kind === "rate_limited" ? "sent too many" : e.kind === "too_long" ? "too long" : `"${e.text ?? ""}"`}
        </li>
      ))}
    </ul>
  );
}

/** Small panel on the Host while a tablet lesson runs. */
export function TabletPanel({ roster, paused, onPause }: { roster: Roster; paused: boolean; onPause: (v: boolean) => void }) {
  const [open, setOpen] = useState(false);
  const live = roster.people.filter((p) => !p.removed);
  const here = live.filter(isHere).length;
  return (
    <div className="fixed top-3 left-3 z-50 flex flex-col items-start gap-2">
      <div className="flex gap-2">
        <button type="button" onClick={() => setOpen((o) => !o)} className="rounded-full bg-card/90 border border-border px-4 py-2 text-sm font-bold shadow-xl">
          📱 {here}/{live.length} here{roster.events.length ? ` · ⚠ ${roster.events.length} blocked` : ""}
        </button>
        <button
          type="button"
          onClick={() => onPause(!paused)}
          className={`rounded-full px-4 py-2 text-sm font-bold shadow-xl border ${paused ? "bg-[color:var(--orange)] text-black" : "bg-card/90 border-border"}`}
        >
          {paused ? "▶ Let them send" : "⏸ Pause sending"}
        </button>
      </div>
      {open && (
        <div className="rounded-2xl bg-card border border-border p-4 shadow-2xl max-h-[70vh] w-[min(90vw,34rem)] overflow-auto space-y-4">
          <div className="flex flex-wrap gap-2">
            {roster.people.map((p) => (
              <PersonChip key={p.id} p={p} roster={roster} />
            ))}
          </div>
          {roster.events.length > 0 && (
            <p className="text-sm text-muted-foreground">
              {roster.events.length} blocked {roster.events.length === 1 ? "attempt" : "attempts"}. The big screen is public, so
              who and what are listed on your phone remote.
            </p>
          )}
          <Button size="sm" variant="outline" onClick={() => void roster.setLocked(!roster.locked)}>
            {roster.locked ? "Open to new joiners" : "Close to new joiners"}
          </Button>
        </div>
      )}
    </div>
  );
}
