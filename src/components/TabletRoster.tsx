// The Host's view of a tablet class: the lobby (class code, who has joined,
// Lock, names setting, Start) and, once running, a small panel with who is
// here, blocked attempts, Pause sending, and Remove / New name per learner.
//
// The roster is read from `participants` by polling (every 3 s in the lobby,
// 15 s during the lesson); there is no presence channel. "Here now" means seen
// in the last 90 seconds.

import { publicOrigin, SITE_HOST } from "@/lib/siteAddress";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { db } from "@/lib/account";
import { QRCodeSVG } from "qrcode.react";
import { iconFor } from "@/lib/tablet";
import { CONF_FACES, LOBBY_GAMES, THIS_OR_THAT, totSplit, type Lobby, type LobbyGame } from "@/components/LobbyGames";

export type RosterEntry = {
  id: string;
  name: string;
  icon: string;
  team: "blue" | "red";
  removed: boolean;
  device_label: string | null;
  last_seen_at: string;
  joined_at?: string;
  lobby_taps?: number;
  /** Waiting-room confidence, This or That picks and best scores (script 09). */
  lobby?: Lobby | null;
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
    const cols = "id, name, icon, team, removed, device_label, last_seen_at, joined_at, lobby_taps";
    const [{ data: ps }, { data: j }, { data: ev }] = await Promise.all([
      // With the waiting-room column (script 09), or without it if that has not been run.
      db().from("participants").select(`${cols}, lobby`).eq("session_id", sessionId).order("join_no")
        .then((r) => (r.error ? db().from("participants").select(cols).eq("session_id", sessionId).order("join_no") : r)),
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

const fmtAfter = (secs: number) => (secs < 90 ? `${Math.max(0, Math.round(secs))}s` : `${Math.round(secs / 60)} min`);
const MEDALS = ["🥇", "🥈", "🥉", "4", "5"];

/**
 * The Host's waiting room for a tablet or phone class. It is on the big screen
 * while learners arrive, so it gives them something to do and a reason to be
 * early: the first five in, the top star tappers, and a class goal. Phones can
 * scan the code to join in one step.
 */
export function TabletLobby({
  roster,
  lessonTitle,
  startedAt,
  onStart,
  onEnd,
  game,
  onPickGame,
  onResetScores,
}: {
  roster: Roster;
  lessonTitle?: string | null;
  /** When the session was started (the code appeared), for "first in". */
  startedAt?: string;
  onStart: () => void;
  onEnd: () => void;
  /** The waiting-room game on the tablets, and changing it. */
  game?: LobbyGame;
  onPickGame?: (g: LobbyGame) => void;
  /** Clears the game scores (not confidence) so the class can compete again. */
  onResetScores?: () => void;
}) {
  const joined = roster.people.filter((p) => !p.removed);
  const [origin, setOrigin] = useState("");
  useEffect(() => setOrigin(publicOrigin()), []);
  const joinUrl = `${origin}/join${roster.code ? `?code=${roster.code}` : ""}`;

  const early = [...joined]
    .filter((p) => p.joined_at)
    .sort((a, b) => new Date(a.joined_at!).getTime() - new Date(b.joined_at!).getTime())
    .slice(0, 5);
  const taps = joined.reduce((n, p) => n + (p.lobby_taps ?? 0), 0);
  const tappers = [...joined].filter((p) => (p.lobby_taps ?? 0) > 0).sort((a, b) => (b.lobby_taps ?? 0) - (a.lobby_taps ?? 0)).slice(0, 5);
  const goal = Math.max(150, joined.length * 30);
  const reached = taps >= goal;

  return (
    <div className="h-screen w-full overflow-hidden bg-immersive bg-grid flex flex-col p-5 gap-4">
      <div className="text-center shrink-0">
        {lessonTitle && <div className="text-lg text-muted-foreground">{lessonTitle}</div>}
        <div className="text-2xl md:text-4xl font-extrabold">
          Join at <span className="text-[color:var(--cyan)]">{origin ? origin.replace(/^https?:\/\//, "") : SITE_HOST}/join</span>
        </div>
      </div>

      <div className="flex-1 min-h-0 grid gap-5 lg:grid-cols-[1.25fr_1fr]">
        <div className="min-h-0 flex flex-col items-center justify-center gap-4">
          <div className="font-mono font-extrabold text-[color:var(--cyan)] text-glow tracking-[0.15em] leading-none" style={{ fontSize: "min(15vw, 17vh)" }}>
            {roster.code ?? "······"}
          </div>
          {roster.code && origin && (
            <div className="flex items-center gap-4">
              <div className="bg-white rounded-2xl p-2 shrink-0">
                <QRCodeSVG value={joinUrl} size={150} />
              </div>
              <div className="text-xl font-bold">Or scan<br />with a phone</div>
            </div>
          )}
          <div className="text-3xl font-extrabold">{joined.length} joined</div>
          <div className="flex flex-wrap justify-center gap-2 max-h-[20vh] overflow-hidden">
            {roster.people.map((p) => (
              <PersonChip key={p.id} p={p} roster={roster} />
            ))}
          </div>
        </div>

        <div className="min-h-0 flex flex-col gap-3 justify-center">
          <section className="rounded-2xl border border-border bg-card/50 p-4">
            <h2 className="text-sm uppercase tracking-widest text-[color:var(--cyan)] mb-2">⏱ First in</h2>
            {early.length === 0 ? (
              <p className="text-muted-foreground">Waiting for the first learner…</p>
            ) : (
              <ol className="space-y-1">
                {early.map((p, i) => (
                  <li key={p.id} className="flex items-center gap-3 text-xl">
                    <span className="w-8 text-center">{MEDALS[i]}</span>
                    <span className="font-semibold truncate">{iconFor(p.icon)} {p.name}</span>
                    <span className="ml-auto text-muted-foreground text-base shrink-0">
                      {startedAt && p.joined_at ? fmtAfter((new Date(p.joined_at).getTime() - new Date(startedAt).getTime()) / 1000) : ""}
                    </span>
                  </li>
                ))}
              </ol>
            )}
          </section>
          <ConfidenceBar people={joined} />
          {game === "star" || !game ? (
          <section className="rounded-2xl border border-border bg-card/50 p-4">
              <h2 className="text-sm uppercase tracking-widest text-[color:var(--orange)] mb-2">⭐ Star tappers</h2>
              {tappers.length === 0 ? (
                <p className="text-muted-foreground">Tap the star on your screen while you wait.</p>
              ) : (
                <ol className="space-y-1">
                  {tappers.map((p, i) => (
                    <li key={p.id} className="flex items-center gap-3 text-xl">
                      <span className="w-8 text-center">{MEDALS[i]}</span>
                      <span className="font-semibold truncate">{iconFor(p.icon)} {p.name}</span>
                      <span className="ml-auto tabular-nums font-extrabold text-[color:var(--orange)]">{p.lobby_taps}</span>
                    </li>
                  ))}
                </ol>
              )}
              <div className="mt-3">
                <div className="flex justify-between text-sm text-muted-foreground mb-1">
                  <span>Class goal</span>
                  <span className="tabular-nums">{Math.min(taps, goal)} / {goal}</span>
                </div>
                <div className="h-4 rounded-full bg-card overflow-hidden">
                  <div className="h-full rounded-full transition-all duration-700" style={{ width: `${Math.min(100, (taps / goal) * 100)}%`, background: reached ? "var(--success)" : "var(--orange)" }} />
                </div>
                {reached && <div className="mt-2 text-xl font-extrabold text-[color:var(--success)] text-center">🎉 Goal smashed! Ready when you are.</div>}
              </div>
            </section>
          ) : (
            <GameBoard game={game} people={joined} />
          )}
        </div>
      </div>

      <div className="shrink-0 flex flex-col items-center gap-2">
        <div className="flex flex-wrap items-center justify-center gap-3">
          {onPickGame && (
            <div className="flex items-center gap-1 rounded-full border border-border bg-card/60 p-1" role="group" aria-label="Waiting game on the tablets">
              <span className="px-2 text-xs uppercase tracking-widest text-muted-foreground">Game</span>
              {LOBBY_GAMES.map((g) => (
                <button key={g.id} type="button" title={`${g.name}: ${g.hint}`} aria-pressed={(game ?? "star") === g.id} onClick={() => onPickGame(g.id)}
                  className={`h-10 px-3 rounded-full text-sm font-bold ${(game ?? "star") === g.id ? "bg-[color:var(--cyan)] text-black" : ""}`}>
                  {g.icon} <span className="hidden xl:inline">{g.name}</span>
                </button>
              ))}
            </div>
          )}
          {onResetScores && game !== "none" && (
            <Button variant="outline" onClick={() => { if (window.confirm("Reset the game scores so everyone can compete again? Confidence answers are kept.")) onResetScores(); }}>
              ↺ Reset scores
            </Button>
          )}
          <Button variant="outline" onClick={() => void roster.setLocked(!roster.locked)}>
            {roster.locked ? "🔒 Joining closed" : "Close joining"}
          </Button>
          <Button variant="outline" onClick={() => void roster.setNamesMode(roster.namesMode === "auto" ? "choose" : "auto")}
            title={roster.namesMode === "auto" ? "Learners get a made-up name. Press to let them type their first name." : "Learners may type their first name. Press to give everyone a made-up name instead."}>
            {roster.namesMode === "auto" ? "Names: made up" : "Names: first names"}
          </Button>
          <Button onClick={onStart} disabled={joined.length === 0} className="h-16 px-14 text-2xl uppercase tracking-widest font-extrabold">
            Start the lesson ▶
          </Button>
          <Button variant="ghost" onClick={onEnd}>End</Button>
        </div>
      </div>
    </div>
  );
}

/** How confident the class feels before the lesson (asked on every tablet before any game). */
function ConfidenceBar({ people }: { people: RosterEntry[] }) {
  const given = people.filter((p) => typeof p.lobby?.conf === "number");
  if (!people.length) return null;
  return (
    <section className="rounded-2xl border border-border bg-card/50 px-4 py-3">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-sm uppercase tracking-widest text-[color:var(--cyan)]">How confident we feel</h2>
        <span className="text-sm text-muted-foreground tabular-nums">{given.length} of {people.length}</span>
      </div>
      <div className="mt-2 flex justify-between gap-2">
        {CONF_FACES.map((f) => {
          const n = given.filter((p) => p.lobby?.conf === f.n).length;
          return (
            <div key={f.n} className="flex-1 text-center">
              <div className="text-3xl leading-none">{f.face}</div>
              <div className="text-xl font-extrabold tabular-nums mt-1">{n}</div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

/** The big screen's side of a waiting-room game: the room's This or That split, or the top scores. */
function GameBoard({ game, people }: { game: LobbyGame; people: RosterEntry[] }) {
  const [i, setI] = useState(0);
  useEffect(() => setI(0), [game]);
  useEffect(() => {
    if (game !== "tot") return;
    const id = window.setInterval(() => setI((k) => (k + 1) % THIS_OR_THAT.length), 6000);
    return () => window.clearInterval(id);
  }, [game]);
  const meta = LOBBY_GAMES.find((g) => g.id === game)!;
  if (game === "none") return null; // the Game switch already says No game
  if (game === "tot") {
    // Show a pair someone has answered, cycling.
    const answered = THIS_OR_THAT.map((_, k) => k).filter((k) => { const t = totSplit(people, k); return t.a + t.b > 0; });
    const k = answered.length ? answered[i % answered.length] : 0;
    const { a, b } = totSplit(people, k);
    const total = a + b;
    const [la, lb] = THIS_OR_THAT[k];
    return (
      <section className="rounded-2xl border border-border bg-card/50 p-4">
        <h2 className="text-sm uppercase tracking-widest text-[color:var(--orange)] mb-3">{meta.icon} This or that</h2>
        {total === 0 ? (
          <p className="text-muted-foreground">Pick on your screen while you wait.</p>
        ) : (
          <div className="space-y-3 animate-slot-in" key={k}>
            {[[la, a, "#3b82f6"], [lb, b, "#f97316"]].map(([label, n, colour]) => (
              <div key={String(label)}>
                <div className="flex justify-between text-2xl font-extrabold"><span>{label}</span><span className="tabular-nums">{Math.round((Number(n) / total) * 100)}%</span></div>
                <div className="h-5 rounded-full bg-card overflow-hidden mt-1">
                  <div className="h-full rounded-full transition-all duration-700" style={{ width: `${(Number(n) / total) * 100}%`, background: String(colour) }} />
                </div>
              </div>
            ))}
            <div className="text-sm text-muted-foreground text-right">{total} picked</div>
          </div>
        )}
      </section>
    );
  }
  const key = game as "snake" | "dino" | "flappy";
  const top = [...people].filter((p) => (p.lobby?.[key] ?? 0) > 0).sort((x, y) => (y.lobby?.[key] ?? 0) - (x.lobby?.[key] ?? 0)).slice(0, 5);
  return (
    <section className="rounded-2xl border border-border bg-card/50 p-4">
      <h2 className="text-sm uppercase tracking-widest text-[color:var(--orange)] mb-2">{meta.icon} {meta.name}: top scores</h2>
      {top.length === 0 ? (
        <p className="text-muted-foreground">Play on your screen while you wait. Best scores show here.</p>
      ) : (
        <ol className="space-y-1">
          {top.map((p, n) => (
            <li key={p.id} className="flex items-center gap-3 text-xl">
              <span className="w-8 text-center">{MEDALS[n]}</span>
              <span className="font-semibold truncate">{iconFor(p.icon)} {p.name}</span>
              <span className="ml-auto tabular-nums font-extrabold text-[color:var(--orange)]">{p.lobby?.[key]}</span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

/**
 * Shown on the big screen when the tutor presses End in a tablet class: the
 * class answers two quick questions (how much they learned, how it was), then
 * the tutor finishes. The answers go into the session summary for impact reports.
 */
export function EndCheckHost({
  sessionId,
  joined,
  onFinish,
  onBack,
}: {
  sessionId: string;
  joined: number;
  onFinish: () => void;
  onBack: () => void;
}) {
  const [rows, setRows] = useState<{ learned: number; enjoyed: number; confidence: number | null; pid: string | null }[]>([]);
  // Waiting-room confidence for each learner (script 09), to show distance travelled.
  const [startConf, setStartConf] = useState<Record<string, number>>({});
  useEffect(() => {
    const load = async () => {
      const [{ data }, { data: ps }] = await Promise.all([
        db().from("responses").select("response_data, participant_id").eq("session_id", sessionId).eq("response_type", "end_check"),
        db().from("participants").select("id, lobby").eq("session_id", sessionId),
      ]);
      setRows(((data ?? []) as { response_data: { learned?: number; enjoyed?: number; confidence?: number }; participant_id: string | null }[])
        .map((r) => ({
          learned: Number(r.response_data?.learned),
          enjoyed: Number(r.response_data?.enjoyed),
          confidence: typeof r.response_data?.confidence === "number" ? r.response_data.confidence : null,
          pid: r.participant_id,
        }))
        .filter((r) => r.learned >= 1 && r.enjoyed >= 1));
      setStartConf(Object.fromEntries(((ps ?? []) as { id: string; lobby?: { conf?: number } }[])
        .filter((p) => typeof p.lobby?.conf === "number").map((p) => [p.id, p.lobby!.conf!])));
    };
    void load();
    const id = window.setInterval(load, 3000);
    return () => window.clearInterval(id);
  }, [sessionId]);

  const n = rows.length;
  const faces = ["😕", "🙂", "😊", "😄", "🤩"];
  const enjoyFaces = ["😞", "😐", "😀"];
  const dist = (key: "learned" | "enjoyed", max: number) => Array.from({ length: max }, (_, i) => rows.filter((r) => r[key] === i + 1).length);
  const L = dist("learned", 5);
  const E = dist("enjoyed", 3);
  const most = Math.max(1, ...L, ...E);
  // Distance travelled, for learners who gave confidence at the start and the end.
  const pairs = rows.filter((r) => r.confidence !== null && r.pid && startConf[r.pid]).map((r) => [startConf[r.pid!], r.confidence!] as const);
  const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
  const before = avg(pairs.map((x) => x[0]));
  const after = avg(pairs.map((x) => x[1]));
  const up = pairs.filter(([a, b]) => b > a).length;
  const Bars = ({ counts, icons }: { counts: number[]; icons: string[] }) => (
    <div className="flex items-end justify-center gap-3 h-[28vh]">
      {counts.map((c, i) => (
        <div key={i} className="flex flex-col items-center justify-end h-full gap-1">
          <div className="text-xl font-bold tabular-nums">{c}</div>
          <div className="w-[7vw] max-w-20 rounded-t-xl bg-[color:var(--cyan)] transition-all duration-700" style={{ height: `${(c / most) * 75}%`, minHeight: c ? 8 : 2, opacity: c ? 1 : 0.25 }} />
          <div className="text-4xl">{icons[i]}</div>
        </div>
      ))}
    </div>
  );
  return (
    <div className="fixed inset-0 z-[70] bg-immersive bg-grid flex flex-col items-center justify-center gap-5 p-6 text-center">
      <h1 className="text-4xl md:text-5xl font-extrabold text-glow">Before we finish: quick questions</h1>
      <p className="text-2xl text-muted-foreground">Answer on your tablet. <b className="text-foreground">{n}</b> of {joined} done.</p>
      <div className="grid md:grid-cols-2 gap-8 w-full max-w-5xl">
        <div><div className="text-xl font-bold mb-2">How much did you learn today?</div><Bars counts={L} icons={faces} /></div>
        <div><div className="text-xl font-bold mb-2">How was the session?</div><Bars counts={E} icons={enjoyFaces} /></div>
      </div>
      {pairs.length > 0 && (
        <div className="rounded-2xl border-2 border-[color:var(--success)]/60 bg-card/60 px-8 py-4">
          <div className="text-lg font-bold">How confident we feel</div>
          <div className="flex items-center justify-center gap-6 mt-1 text-4xl font-extrabold tabular-nums">
            <span>{before.toFixed(1)}</span>
            <span className="text-[color:var(--success)]">→</span>
            <span className="text-[color:var(--success)]">{after.toFixed(1)}</span>
            <span className="text-xl text-muted-foreground font-bold">out of 5</span>
          </div>
          <div className="text-lg text-muted-foreground mt-1">{up} of {pairs.length} feel more confident than at the start</div>
        </div>
      )}
      <div className="flex gap-3">
        <Button variant="outline" onClick={onBack}>Back to the lesson</Button>
        <Button onClick={onFinish} className="h-14 px-10 text-xl uppercase tracking-widest font-extrabold">Finish the session</Button>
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
  // Late learners (Clark, 11 Dec 2026): the class code and QR, big over the slide,
  // until closed. They join on the slide the class is on.
  const [showCode, setShowCode] = useState(false);
  const [origin, setOrigin] = useState("");
  useEffect(() => setOrigin(publicOrigin()), []);
  const live = roster.people.filter((p) => !p.removed);
  const here = live.filter(isHere).length;
  return (
    <div className="fixed top-3 left-3 z-50 flex flex-col items-start gap-2">
      {showCode && roster.code && (
        <div className="fixed inset-0 z-[60] grid place-items-center bg-[rgba(1,10,30,0.85)] p-6" onClick={() => setShowCode(false)}>
          <div className="flex flex-col items-center gap-5 rounded-3xl border-2 border-[color:var(--cyan)] bg-card p-8 text-center" onClick={(e) => e.stopPropagation()}>
            <div className="text-2xl md:text-3xl font-extrabold">
              Join at <span className="text-[color:var(--cyan)]">{(origin || `https://${SITE_HOST}`).replace(/^https?:\/\//, "")}/join</span>
            </div>
            <div className="font-mono font-extrabold text-[color:var(--cyan)] text-glow tracking-[0.15em] leading-none" style={{ fontSize: "min(14vw, 16vh)" }}>
              {roster.code}
            </div>
            {origin && (
              <div className="flex items-center gap-4">
                <div className="bg-white rounded-2xl p-2 shrink-0">
                  <QRCodeSVG value={`${origin}/join?code=${roster.code}`} size={200} />
                </div>
                <div className="text-xl font-bold text-left">Or scan<br />with a phone</div>
              </div>
            )}
            {roster.locked && <div className="text-lg font-bold text-[color:var(--orange)]">Closed to new joiners: open it from 📱 first.</div>}
            <Button size="lg" onClick={() => setShowCode(false)}>Close</Button>
          </div>
        </div>
      )}
      <div className="flex gap-2">
        {roster.code && (
          <button type="button" onClick={() => setShowCode(true)} className="rounded-full bg-card/90 border border-border px-4 py-2 text-sm font-bold shadow-xl">
            ＋ Join code
          </button>
        )}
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
