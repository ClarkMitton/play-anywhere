// Host Remote Control — /remote/$sessionId
// Mobile-friendly control surface the host scans via QR from the Host display.
// Allows independent Prev/Next on each of the three screens (Host, TS1, TS2),
// plus an "All together" row that advances every screen at once.
//
// State model (stored in sessions.state JSONB):
//   state.slot    = { host, screen1, screen2 }     // current content per screen
//   state.indices = { host, screen1, screen2 }     // current slot index per screen
// Each Prev/Next mutates ONE screen's index + content, leaving the others alone.

import { createFileRoute, Link } from "@tanstack/react-router";
import { Notice, RequireAccess, useSignedIn } from "@/components/RequireAccess";
import { ModerationList, useRoster } from "@/components/TabletRoster";
import { DrawingsRemote } from "@/components/DrawingsRemote";
import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { sessionChannel } from "@/lib/realtime";
import { Button } from "@/components/ui/button";
import type { RealtimeChannel } from "@supabase/supabase-js";


export const Route = createFileRoute("/remote/$sessionId")({
  head: () => ({ meta: [
    { title: "Host Remote · Digital Learning Portal" },
    { name: "description", content: "Control lesson slides and live activities remotely." },
    { property: "og:title", content: "Host Remote · Digital Learning Portal" },
    { property: "og:description", content: "Control lesson slides and live activities remotely." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  // Moving slides changes the session, which only its tutor (or an admin) may do.
  component: () => (
    <RequireAccess role="staff">
      <RemotePage />
    </RequireAccess>
  ),
});

type ContentDef = { type: string; [k: string]: unknown };
type ScreenKey = "host" | "screen1" | "screen2";

type SlotRow = {
  id: string;
  order_index: number;
  screen_delay_secs: number;
  host_content: ContentDef;
  screen1_content: ContentDef;
  screen2_content: ContentDef;
};

type SessionRow = {
  id: string;
  lesson_id: string | null;
  owner_id?: string | null;
  mode?: "room" | "tablet";
  status: "waiting" | "active" | "ended";
  current_slot_index: number;
  state: {
    slot?: { host?: ContentDef; screen1?: ContentDef; screen2?: ContentDef };
    indices?: { host?: number; screen1?: number; screen2?: number };
  };
};

const SCREEN_LABELS: Record<ScreenKey, string> = {
  host: "Host Display",
  screen1: "Touch Screen 1",
  screen2: "Touch Screen 2",
};

const SCREEN_ACCENTS: Record<ScreenKey, string> = {
  host: "var(--cyan)",
  screen1: "var(--success)",
  screen2: "var(--orange)",
};

function contentLabel(c: ContentDef | undefined): string {
  if (!c || !c.type || c.type === "waiting") return "Waiting";
  return c.type.replace(/_/g, " ");
}

function RemotePage() {
  const me = useSignedIn();
  const { sessionId } = Route.useParams();
  const [session, setSession] = useState<SessionRow | null>(null);
  const [slots, setSlots] = useState<SlotRow[]>([]);
  const [busy, setBusy] = useState(false);
  const [endConfirm, setEndConfirm] = useState(false);
  // A tablet class: the roster and who tried to send what. This list is only
  // ever shown here on the tutor's phone, never on the big screen.
  const roster = useRoster(sessionId, true, session?.mode === "tablet");
  const channelRef = useRef<RealtimeChannel | null>(null);

  // Timer composer state
  const [tMin, setTMin] = useState(1);
  const [tSec, setTSec] = useState(0);
  const [timerSetFlash, setTimerSetFlash] = useState(false);
  const [timerOpen, setTimerOpen] = useState(false); // collapsed by default

  // Load session + slots
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { data: s } = await supabase
        .from("sessions")
        .select("*")
        .eq("id", sessionId)
        .maybeSingle();
      if (cancelled || !s) return;
      setSession(s as SessionRow);
    })();
    return () => {
      cancelled = true;
    };
  }, [sessionId]);

  // Slots follow the session's lesson, which changes when the Host hands over
  // to the next planned session.
  const lessonId = session?.lesson_id ?? null;
  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (lessonId) {
        const { data: sl } = await supabase
          .from("slots")
          .select("id, order_index, screen_delay_secs, host_content, screen1_content, screen2_content")
          .eq("lesson_id", lessonId)
          .is("session_id", null)
          .order("order_index");
        // Same shared word-cloud key the Host stamps, so screens and Host agree.
        const stamp = (c: ContentDef, id: string): ContentDef =>
          c?.type === "word_cloud" ? { ...c, cloud_key: id } : c;
        if (!cancelled && sl)
          setSlots(
            (sl as unknown as SlotRow[]).map((r) => ({
              ...r,
              host_content: stamp(r.host_content, r.id),
              screen1_content: stamp(r.screen1_content, r.id),
              screen2_content: stamp(r.screen2_content, r.id),
            })),
          );
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [lessonId]);

  // Realtime: stay in sync with the session row
  useEffect(() => {
    const ch = sessionChannel(sessionId);
    channelRef.current = ch;
    ch.on(
      "postgres_changes",
      { event: "UPDATE", schema: "public", table: "sessions", filter: `id=eq.${sessionId}` },
      (payload) => setSession(payload.new as SessionRow),
    );
    ch.subscribe();
    return () => {
      channelRef.current = null;
      supabase.removeChannel(ch);
    };
  }, [sessionId]);

  // Timer broadcast helpers
  const sendTimer = useCallback(async (seconds: number) => {
    const ch = channelRef.current;
    if (!ch) return;
    await ch.send({ type: "broadcast", event: "timer_set", payload: { seconds } });
    setTimerSetFlash(true);
    window.setTimeout(() => setTimerSetFlash(false), 900);
  }, []);
  const addMinute = useCallback(async () => {
    const ch = channelRef.current;
    if (!ch) return;
    await ch.send({ type: "broadcast", event: "timer_add", payload: { seconds: 60 } });
  }, []);
  const clearTimer = useCallback(async () => {
    const ch = channelRef.current;
    if (!ch) return;
    await ch.send({ type: "broadcast", event: "timer_clear", payload: {} });
  }, []);

  const bumpSec = (delta: number) => {
    let total = tMin * 60 + tSec + delta;
    if (total < 0) total = 0;
    if (total > 99 * 60 + 45) total = 99 * 60 + 45;
    setTMin(Math.floor(total / 60));
    setTSec(total % 60);
  };
  const bumpMin = (delta: number) => {
    let m = tMin + delta;
    if (m < 0) m = 0;
    if (m > 99) m = 99;
    setTMin(m);
  };

  const indices = session?.state?.indices ?? {};
  const currentIndex = (k: ScreenKey): number => {
    const v = indices[k];
    if (typeof v === "number") return v;
    return session?.current_slot_index ?? 0;
  };

  const move = useCallback(
    async (screen: ScreenKey, delta: number) => {
      if (!session || slots.length === 0 || busy) return;
      const cur = currentIndex(screen);
      const next = Math.max(0, Math.min(slots.length - 1, cur + delta));
      if (next === cur) return;
      const slot = slots[next];
      const contentKey =
        screen === "host"
          ? "host_content"
          : screen === "screen1"
            ? "screen1_content"
            : "screen2_content";
      const newContent = slot[contentKey];

      const prevSlot = session.state?.slot ?? {};
      const prevIdx = session.state?.indices ?? {};
      setBusy(true);
      await supabase
        .from("sessions")
        .update({
          state: {
            ...session.state,
            slot: { ...prevSlot, [screen]: newContent },
            indices: { ...prevIdx, [screen]: next },
            screen_delay_secs: slot.screen_delay_secs ?? 0,
          } as never,
        })
        .eq("id", session.id);
      setBusy(false);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [session, slots, busy],
  );

  const moveAll = useCallback(
    async (delta: number) => {
      if (!session || slots.length === 0 || busy) return;
      const cur = Math.max(currentIndex("host"), currentIndex("screen1"), currentIndex("screen2"));
      const next = Math.max(0, Math.min(slots.length - 1, cur + delta));
      const slot = slots[next];
      setBusy(true);
      await supabase
        .from("sessions")
        .update({
          current_slot_index: next,
          state: {
            slot: {
              host: slot.host_content,
              screen1: slot.screen1_content,
              screen2: slot.screen2_content,
            },
            indices: { host: next, screen1: next, screen2: next },
            screen_delay_secs: slot.screen_delay_secs ?? 0,
          } as never,
        })
        .eq("id", session.id);
      setBusy(false);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [session, slots, busy],
  );

  const endSession = useCallback(async () => {
    if (!session) return;
    setBusy(true);
    await supabase
      .from("sessions")
      .update({ status: "ended", ended_at: new Date().toISOString() })
      .eq("id", session.id);
    setBusy(false);
    setEndConfirm(false);
  }, [session]);

  const launchSession = useCallback(async () => {
    if (!session || slots.length === 0 || busy) return;
    const slot = slots[0];
    setBusy(true);
    await supabase
      .from("sessions")
      .update({
        status: "active",
        current_slot_index: 0,
        state: {
          slot: {
            host: slot.host_content,
            screen1: slot.screen1_content,
            screen2: slot.screen2_content,
          },
          indices: { host: 0, screen1: 0, screen2: 0 },
          screen_delay_secs: slot.screen_delay_secs ?? 0,
        } as never,
      })
      .eq("id", session.id);
    setBusy(false);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session, slots, busy]);

  // ── Render ─────────────────────────────────────

  if (!session) {
    return (
      <div className="min-h-screen bg-immersive flex items-center justify-center text-muted-foreground">
        Loading session…
      </div>
    );
  }

  if (session.owner_id && session.owner_id !== me.account.id && !me.isAdmin) {
    return <Notice title="This lesson was started by someone else">Sign in as the tutor who started it.</Notice>;
  }

  if (session.status === "ended") {
    return (
      <div className="min-h-screen bg-immersive flex flex-col items-center justify-center gap-4 p-8 text-center">
        <div className="text-xs uppercase tracking-[0.4em] text-[color:var(--orange)]">
          Session ended
        </div>
        <h1 className="text-3xl font-extrabold">Remote disconnected</h1>
        <Link to="/" className="text-sm text-[color:var(--cyan)] hover:underline">
          ← Home
        </Link>
      </div>
    );
  }

  if (session.status === "waiting") {
    return (
      <div className="min-h-screen bg-immersive flex flex-col items-center justify-center gap-6 p-8 text-center">
        <div className="text-xs uppercase tracking-[0.4em] text-[color:var(--cyan)]">
          Host Remote
        </div>
        <h1 className="text-3xl font-extrabold">Ready to launch</h1>
        <p className="text-sm text-muted-foreground max-w-sm">
          Launch the session from here or from the host screen.
        </p>
        <Button
          className="h-16 px-14 text-xl uppercase tracking-widest font-extrabold"
          onClick={launchSession}
          disabled={busy || slots.length === 0}
        >
          {busy ? "Launching…" : "Launch Session"}
        </Button>
        {slots.length === 0 && (
          <p className="text-xs text-muted-foreground">Loading slots…</p>
        )}
      </div>
    );
  }

  const curAll = Math.max(currentIndex("host"), currentIndex("screen1"), currentIndex("screen2"));
  const total = slots.length;

  return (
    <div className="min-h-screen bg-immersive flex flex-col p-4 gap-3">
      {session.mode === "tablet" && (
        <details className="shrink-0 rounded-2xl border border-border bg-card/60 p-3">
          <summary className="text-sm font-bold">
            📱 {roster.people.filter((p) => !p.removed).length} learners
            {roster.events.length ? ` · ⚠ ${roster.events.length} blocked` : ""}
          </summary>
          <div className="mt-3 space-y-3">
            {(session.state?.slot?.host as { type?: string } | undefined)?.type === "whiteboard" && (
              <div>
                <div className="text-xs uppercase tracking-widest text-muted-foreground mb-2">Drawings (only you see these)</div>
                <DrawingsRemote sessionId={sessionId} names={Object.fromEntries(roster.people.map((p) => [p.id, p.name]))} />
              </div>
            )}
            <ModerationList roster={roster} />
            <ul className="text-sm divide-y divide-border/40">
              {roster.people.map((p) => (
                <li key={p.id} className={`flex items-center justify-between py-2 ${p.removed ? "opacity-40" : ""}`}>
                  <span>{p.name}{p.device_label ? ` · ${p.device_label}` : ""}</span>
                  {!p.removed && (
                    <span className="flex gap-2">
                      <button className="text-xs underline" onClick={() => roster.rename(p)}>New name</button>
                      <button className="text-xs underline text-destructive" onClick={() => roster.remove(p)}>Remove</button>
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </div>
        </details>
      )}
      {/* Header */}
      <header className="flex items-center justify-between shrink-0">
        <div>
          <div className="text-[10px] uppercase tracking-[0.4em] text-[color:var(--cyan)]">
            Host Remote
          </div>
          <div className="text-xs font-mono text-muted-foreground mt-0.5 tabular-nums">
            Slot {total === 0 ? "—" : `${curAll + 1}/${total}`}
          </div>
        </div>
        {!endConfirm ? (
          <button
            onClick={() => setEndConfirm(true)}
            className="px-3 py-2 rounded-lg border border-destructive/50 text-destructive text-[10px] uppercase tracking-[0.3em] font-bold hover:bg-destructive/10 transition-colors"
          >
            End
          </button>
        ) : (
          <div className="flex gap-1.5">
            <Button
              variant="outline"
              size="sm"
              className="text-[10px] uppercase tracking-widest"
              onClick={() => setEndConfirm(false)}
              disabled={busy}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              size="sm"
              className="text-[10px] uppercase tracking-widest font-extrabold"
              onClick={endSession}
              disabled={busy}
            >
              {busy ? "…" : "End?"}
            </Button>
          </div>
        )}
      </header>

      {/* Timer composer — collapsed by default, tap the header to open */}
      <div className="shrink-0 rounded-2xl border-2 border-[color:var(--cyan)]/30 bg-[color:var(--cyan)]/5">
        <button
          onClick={() => setTimerOpen((o) => !o)}
          className="w-full flex items-center justify-between px-3 py-2.5 active:scale-[0.99] transition-transform"
        >
          <div className="text-[10px] uppercase tracking-[0.3em] text-[color:var(--cyan)] font-bold">
            Timer
          </div>
          <span
            className="text-[color:var(--cyan)] text-sm leading-none transition-transform"
            style={{ transform: timerOpen ? "rotate(90deg)" : "none" }}
          >
            ▸
          </span>
        </button>
        {timerOpen && (
        <div className="px-3 pb-3">
        <div className="flex items-stretch justify-center gap-2 mb-2">
          {/* Minutes */}
          <div className="flex flex-col items-center">
            <button
              onClick={() => bumpMin(1)}
              className="w-12 h-7 rounded-t-lg bg-card border border-border text-lg font-bold active:scale-95"
            >+</button>
            <input
              type="number"
              min={0}
              max={99}
              value={tMin}
              onChange={(e) => setTMin(Math.max(0, Math.min(99, parseInt(e.target.value || "0", 10))))}
              className="w-12 h-12 text-center bg-card border-x border-border font-mono text-2xl font-bold tabular-nums focus:outline-none focus:bg-[color:var(--cyan)]/10"
            />
            <button
              onClick={() => bumpMin(-1)}
              className="w-12 h-7 rounded-b-lg bg-card border border-border text-lg font-bold active:scale-95"
            >−</button>
          </div>
          <div className="flex items-center text-3xl font-mono font-bold text-muted-foreground">:</div>
          {/* Seconds (steps of 15) */}
          <div className="flex flex-col items-center">
            <button
              onClick={() => bumpSec(15)}
              className="w-12 h-7 rounded-t-lg bg-card border border-border text-lg font-bold active:scale-95"
            >+</button>
            <input
              type="number"
              min={0}
              max={59}
              value={tSec}
              onChange={(e) => setTSec(Math.max(0, Math.min(59, parseInt(e.target.value || "0", 10))))}
              className="w-12 h-12 text-center bg-card border-x border-border font-mono text-2xl font-bold tabular-nums focus:outline-none focus:bg-[color:var(--cyan)]/10"
            />
            <button
              onClick={() => bumpSec(-15)}
              className="w-12 h-7 rounded-b-lg bg-card border border-border text-lg font-bold active:scale-95"
            >−</button>
          </div>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => sendTimer(tMin * 60 + tSec)}
            disabled={tMin * 60 + tSec === 0}
            className="flex-1 h-11 rounded-xl font-extrabold uppercase tracking-widest text-sm transition-all active:scale-[0.98] disabled:opacity-30"
            style={{
              background: timerSetFlash
                ? "var(--success)"
                : "color-mix(in oklab, var(--cyan) 25%, transparent)",
              color: timerSetFlash ? "#fff" : "var(--cyan)",
              border: "2px solid var(--cyan)",
            }}
          >
            {timerSetFlash ? "Sent ✓" : "Add Timer"}
          </button>
          <button
            onClick={addMinute}
            className="h-11 px-4 rounded-xl font-bold uppercase tracking-widest text-xs border-2 border-border bg-card active:scale-[0.98]"
          >
            +1 min
          </button>
        </div>
        <button
          onClick={clearTimer}
          className="mt-2 w-full text-[9px] uppercase tracking-widest text-muted-foreground hover:text-destructive transition-colors"
        >
          Clear timer from screens
        </button>
        </div>
        )}
      </div>

      {/* Quiz Buzzer controls — only when the host's current slot is a quiz_buzzer */}
      {(() => {
        const idx = currentIndex("host");
        const hostContent = slots[idx]?.host_content as
          | { type?: string; team1_name?: string; team2_name?: string; question?: string; questions?: string[]; answers?: string[] }
          | undefined;
        if (!hostContent || hostContent.type !== "quiz_buzzer") return null;
        const questions = (hostContent.questions && hostContent.questions.length > 0)
          ? hostContent.questions
          : (hostContent.question ? [hostContent.question] : []);
        const answers = Array.isArray(hostContent.answers) ? hostContent.answers : [];
        return (
          <QuizRemoteControls
            sessionId={sessionId}
            team1Name={hostContent.team1_name?.trim() || "Team 1"}
            team2Name={hostContent.team2_name?.trim() || "Team 2"}
            questions={questions}
            answers={answers}
          />
        );
      })()}

      {/* Single question controls (multiple_choice / true_or_false) */}
      {(() => {
        const idx = currentIndex("host");
        const hc = slots[idx]?.host_content as
          | { type?: string; text?: string; options?: string[]; correct?: number; correct_tf?: boolean }
          | undefined;
        if (!hc || (hc.type !== "multiple_choice" && hc.type !== "true_or_false")) return null;
        let correctAnswer = "";
        if (hc.type === "true_or_false") {
          correctAnswer = hc.correct_tf ? "True" : "False";
        } else if (hc.type === "multiple_choice" && hc.correct !== undefined && hc.options) {
          correctAnswer = `${String.fromCharCode(65 + hc.correct)}. ${hc.options[hc.correct] ?? ""}`;
        }
        return <SingleQuestionRemote sessionId={sessionId} text={hc.text} correctAnswer={correctAnswer} />;
      })()}

      {/* Question round controls — reveal + next question within the round */}
      {(() => {
        const idx = currentIndex("host");
        const hc = slots[idx]?.host_content as
          | { type?: string; questions?: RoundQ[] }
          | undefined;
        if (!hc || hc.type !== "question_round") return null;
        return <QuestionRoundRemote sessionId={sessionId} questions={hc.questions ?? []} />;
      })()}

      {/* Big Previous / Next buttons that fill the screen */}
      <div className="flex-1 flex flex-col gap-3 min-h-0">
        <button
          onClick={() => moveAll(-1)}
          disabled={busy || curAll <= 0 || total === 0}
          className="flex-1 rounded-3xl border-4 font-black uppercase tracking-[0.3em] text-4xl transition-all active:scale-[0.98] disabled:opacity-30 disabled:cursor-not-allowed"
          style={{
            background: "color-mix(in oklab, var(--orange) 20%, transparent)",
            borderColor: "var(--orange)",
            color: "var(--orange)",
          }}
        >
          ↑ Previous
        </button>
        <button
          onClick={() => moveAll(1)}
          disabled={busy || curAll >= total - 1 || total === 0}
          className="flex-1 rounded-3xl border-4 font-black uppercase tracking-[0.3em] text-4xl transition-all active:scale-[0.98] disabled:opacity-30 disabled:cursor-not-allowed"
          style={{
            background: "color-mix(in oklab, var(--success) 20%, transparent)",
            borderColor: "var(--success)",
            color: "var(--success)",
          }}
        >
          Next ↓
        </button>
      </div>


    </div>
  );
}

// ─────────────────────────────────────────────
// Single question remote — shows correct answer + Reveal button.
// Broadcasts to `qh-rev:${sessionId}` which QuestionRendererHost listens for.
// ─────────────────────────────────────────────

function SingleQuestionRemote({ sessionId, text, correctAnswer }: {
  sessionId: string;
  text?: string;
  correctAnswer: string;
}) {
  const [revealed, setRevealed] = useState(false);
  const channelRef = useRef<RealtimeChannel | null>(null);

  useEffect(() => {
    const ch = supabase.channel(`qh-rev:${sessionId}`, { config: { broadcast: { self: true } } });
    channelRef.current = ch;
    ch.subscribe();
    return () => { supabase.removeChannel(ch); channelRef.current = null; };
  }, [sessionId]);

  const revealResults = () => {
    setRevealed(true);
    channelRef.current?.send({ type: "broadcast", event: "reveal", payload: {} });
  };

  return (
    <div className="shrink-0 rounded-2xl border-2 border-[color:var(--cyan)]/30 bg-[color:var(--cyan)]/5 p-3 space-y-2">
      <div className="text-[10px] uppercase tracking-[0.3em] text-[color:var(--cyan)] font-bold">Question</div>
      {text && <div className="text-sm font-semibold leading-snug">{text}</div>}
      {revealed && correctAnswer && (
        <div className="text-xs text-[color:var(--success)] font-bold uppercase tracking-widest">✓ {correctAnswer}</div>
      )}
      {!revealed && (
        <button
          onClick={revealResults}
          className="w-full h-10 rounded-xl font-bold uppercase tracking-widest text-xs active:scale-[0.98] transition-all"
          style={{ background: "color-mix(in oklab, var(--cyan) 20%, transparent)", color: "var(--cyan)", border: "2px solid var(--cyan)" }}
        >
          Reveal Results
        </button>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────
// Question round remote — Reveal + Next Question controls.
// Subscribes to same `qround:${sessionId}` channel as QuestionRoundRenderer.
// ─────────────────────────────────────────────

type RoundQ = {
  type: "multiple_choice" | "true_or_false";
  text?: string;
  options?: string[];
  correct?: number;
  correct_tf?: boolean;
};

function QuestionRoundRemote({ sessionId, questions }: {
  sessionId: string;
  questions: RoundQ[];
}) {
  const qs = questions.filter(q => q && q.type);
  const [state, setState] = useState<{ index: number; revealed: boolean }>({ index: 0, revealed: false });
  const stateRef = useRef(state);
  const channelRef = useRef<RealtimeChannel | null>(null);
  useEffect(() => { stateRef.current = state; }, [state]);

  useEffect(() => {
    const ch = supabase.channel(`qround:${sessionId}`, { config: { broadcast: { self: true } } });
    channelRef.current = ch;
    ch.on("broadcast", { event: "qround_state" }, ({ payload }: { payload: { index: number; revealed: boolean } }) => {
      setState({ index: payload.index ?? 0, revealed: Boolean(payload.revealed) });
    });
    ch.subscribe(() => {
      setTimeout(() => ch.send({ type: "broadcast", event: "qround_sync_request", payload: {} }), 200);
    });
    return () => { supabase.removeChannel(ch); channelRef.current = null; };
  }, [sessionId]);

  const broadcast = (next: { index: number; revealed: boolean }) => {
    setState(next);
    channelRef.current?.send({ type: "broadcast", event: "qround_state", payload: next });
  };

  if (qs.length === 0) return null;
  const question = qs[state.index];
  const isLast = state.index >= qs.length - 1;

  let correctAnswer = "";
  if (question.type === "true_or_false") {
    correctAnswer = question.correct_tf ? "True" : "False";
  } else if (question.type === "multiple_choice" && question.correct !== undefined && question.options) {
    correctAnswer = `${String.fromCharCode(65 + question.correct)}. ${question.options[question.correct] ?? ""}`;
  }

  return (
    <div className="shrink-0 rounded-2xl border-2 border-[color:var(--cyan)]/30 bg-[color:var(--cyan)]/5 p-3 space-y-2">
      <div className="text-[10px] uppercase tracking-[0.3em] text-[color:var(--cyan)] font-bold">
        Question {state.index + 1} of {qs.length}
      </div>
      {question.text && <div className="text-sm font-semibold leading-snug">{question.text}</div>}
      {state.revealed && correctAnswer && (
        <div className="text-xs text-[color:var(--success)] font-bold uppercase tracking-widest">✓ {correctAnswer}</div>
      )}
      <div className="flex gap-2">
        {!state.revealed ? (
          <button
            onClick={() => broadcast({ ...state, revealed: true })}
            className="flex-1 h-10 rounded-xl font-bold uppercase tracking-widest text-xs active:scale-[0.98] transition-all"
            style={{ background: "color-mix(in oklab, var(--cyan) 20%, transparent)", color: "var(--cyan)", border: "2px solid var(--cyan)" }}
          >
            Reveal Results
          </button>
        ) : !isLast ? (
          <button
            onClick={() => broadcast({ index: state.index + 1, revealed: false })}
            className="flex-1 h-10 rounded-xl font-bold uppercase tracking-widest text-xs active:scale-[0.98] transition-all"
            style={{ background: "color-mix(in oklab, var(--success) 20%, transparent)", color: "var(--success)", border: "2px solid var(--success)" }}
          >
            Next Question →
          </button>
        ) : (
          <div className="flex-1 text-center text-xs text-muted-foreground py-2 uppercase tracking-widest">All questions done — use Next ↓</div>
        )}
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────
// Quiz Buzzer remote controls — mirrors the host control surface on the phone.
// Subscribes to the same `quiz:${sessionId}` broadcast channel used by the
// SlotRenderer's QuizBuzzerRenderer. Anyone broadcasting `quiz_state` updates
// every connected client (host + screens + this remote) at once.
// ─────────────────────────────────────────────

type QuizState = {
  buzzed: "team1" | "team2" | null;
  scores: { team1: number; team2: number };
  currentQuestion: number;
};

function QuizRemoteControls({
  sessionId,
  team1Name,
  team2Name,
  questions,
  answers,
}: {
  sessionId: string;
  team1Name: string;
  team2Name: string;
  questions: string[];
  answers: string[];
}) {
  const totalQuestions = questions.length;
  const [state, setState] = useState<QuizState>({
    buzzed: null,
    scores: { team1: 0, team2: 0 },
    currentQuestion: 0,
  });
  const channelRef = useRef<RealtimeChannel | null>(null);

  useEffect(() => {
    const ch = supabase.channel(`quiz:${sessionId}`, { config: { broadcast: { self: true } } });
    channelRef.current = ch;
    ch.on("broadcast", { event: "quiz_state" }, ({ payload }: { payload: QuizState }) => {
      setState({
        buzzed: payload?.buzzed ?? null,
        scores: payload?.scores ?? { team1: 0, team2: 0 },
        currentQuestion: payload?.currentQuestion ?? 0,
      });
    });
    ch.subscribe(() => {
      // Ask the host to send us the current state.
      setTimeout(() => ch.send({ type: "broadcast", event: "quiz_sync_request", payload: {} }), 200);
    });
    return () => {
      channelRef.current = null;
      supabase.removeChannel(ch);
    };
  }, [sessionId]);

  const send = (next: QuizState) => {
    setState(next);
    channelRef.current?.send({ type: "broadcast", event: "quiz_state", payload: next });
  };

  const award = (team: "team1" | "team2", n: number) => {
    const scores = { ...state.scores, [team]: Math.max(0, state.scores[team] + n) };
    send({ ...state, scores, buzzed: null });
  };
  const resetBuzz = () => send({ ...state, buzzed: null });
  const resetScores = () => send({ ...state, buzzed: null, scores: { team1: 0, team2: 0 } });
  const goQuestion = (delta: number) => {
    const next = Math.max(0, Math.min(Math.max(0, totalQuestions - 1), state.currentQuestion + delta));
    send({ ...state, currentQuestion: next, buzzed: null });
  };

  const currentQuestion = questions[state.currentQuestion] ?? "";
  const currentAnswer = answers[state.currentQuestion] ?? "";
  const [revealAnswer, setRevealAnswer] = useState(false);
  // Auto-collapse on question change so the host taps to re-reveal each round.
  useEffect(() => {
    setRevealAnswer(false);
  }, [state.currentQuestion]);

  return (
    <div className="shrink-0 rounded-2xl border-2 border-[color:var(--orange)]/40 bg-[color:var(--orange)]/5 p-3 space-y-3">
      <div className="flex items-center justify-between">
        <div className="text-[10px] uppercase tracking-[0.3em] text-[color:var(--orange)] font-bold">
          Quiz Buzzer
        </div>
        {totalQuestions > 1 && (
          <div className="text-[10px] uppercase tracking-widest text-muted-foreground tabular-nums">
            Q {state.currentQuestion + 1} / {totalQuestions}
          </div>
        )}
      </div>

      {/* Private host-only cheat sheet: current question + answer */}
      {currentQuestion && (
        <div className="rounded-xl border-2 border-[color:var(--success)]/40 bg-[color:var(--success)]/5 p-2.5 space-y-1.5">
          <div className="text-[9px] uppercase tracking-[0.3em] text-[color:var(--success)] font-bold">
            🔒 Private · Phone only
          </div>
          <div className="text-sm font-semibold leading-snug">{currentQuestion}</div>
          {currentAnswer ? (
            revealAnswer ? (
              <div className="text-base font-extrabold text-[color:var(--success)] leading-snug">
                ✓ {currentAnswer}
              </div>
            ) : (
              <button
                onClick={() => setRevealAnswer(true)}
                className="w-full h-9 rounded-md border-2 border-dashed border-[color:var(--success)]/50 text-[color:var(--success)] text-[11px] uppercase tracking-widest font-bold active:scale-95"
              >
                Tap to reveal answer
              </button>
            )
          ) : (
            <div className="text-[10px] italic text-muted-foreground">No answer set</div>
          )}
        </div>
      )}

      {(["team1", "team2"] as const).map((t) => {
        const isBuzzed = state.buzzed === t;
        const color = t === "team1" ? "var(--cyan)" : "var(--orange)";
        const name = t === "team1" ? team1Name : team2Name;
        return (
          <div
            key={t}
            className="rounded-xl border-2 p-2 flex items-center gap-2"
            style={{
              borderColor: color,
              background: isBuzzed
                ? `color-mix(in oklab, ${color} 20%, transparent)`
                : "transparent",
            }}
          >
            <div className="flex-1 min-w-0">
              <div className="text-[10px] uppercase tracking-widest truncate" style={{ color }}>
                {name} {isBuzzed && <span className="font-extrabold">· BUZZED</span>}
              </div>
              <div className="text-3xl font-black tabular-nums" style={{ color }}>
                {state.scores[t]}
              </div>
            </div>
            <button
              onClick={() => award(t, 1)}
              className="h-12 px-4 rounded-lg font-extrabold text-lg active:scale-95"
              style={{ background: color, color: "#000" }}
            >
              +1
            </button>
            <button
              onClick={() => award(t, 5)}
              className="h-12 px-4 rounded-lg font-extrabold text-lg border-2 active:scale-95"
              style={{ borderColor: color, color }}
            >
              +5
            </button>
          </div>
        );
      })}
      <div className="flex gap-2">
        <button
          onClick={resetBuzz}
          disabled={!state.buzzed}
          className="flex-1 h-10 rounded-lg border-2 border-border text-[11px] uppercase tracking-widest font-bold active:scale-95 disabled:opacity-30"
        >
          Reset Buzzers
        </button>
        {totalQuestions > 1 && (
          <>
            <button
              onClick={() => goQuestion(-1)}
              disabled={state.currentQuestion === 0}
              className="h-10 px-3 rounded-lg border-2 border-border text-[11px] uppercase tracking-widest font-bold active:scale-95 disabled:opacity-30"
            >
              ← Q
            </button>
            <button
              onClick={() => goQuestion(1)}
              disabled={state.currentQuestion >= totalQuestions - 1}
              className="h-10 px-3 rounded-lg text-[11px] uppercase tracking-widest font-bold text-black active:scale-95 disabled:opacity-30"
              style={{ background: "var(--cyan)" }}
            >
              Q →
            </button>
          </>
        )}
        <button
          onClick={resetScores}
          className="h-10 px-3 rounded-lg border-2 border-destructive/40 text-destructive text-[11px] uppercase tracking-widest font-bold active:scale-95"
        >
          0
        </button>
      </div>
    </div>
  );
}

