// Student Touch Screen 1 — /screen/1
// Code entry → session content. Fullscreen on join.
// Goes fullscreen immediately on code entry. Shows "Host away" overlay if host hides the app.
// Step 13: Blocks joining if session is already in one_screen_mode.

import { isGame } from "@/lib/games";
import { codeParam } from "@/lib/codeParam";
import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { sessionChannel } from "@/lib/realtime";
import { pollSession } from "@/lib/sessionSync";
import { db } from "@/lib/account";
import { sounds } from "@/lib/audio";
import { CodeEntry } from "@/components/CodeEntry";
import { SlotRenderer, type SlotContent } from "@/components/SlotRenderer";
import { offScreen } from "@/lib/hostAnswers";
import { OffScreenBanner } from "@/components/OffScreenBanner";
import { SessionEndScreen } from "@/components/SessionEndScreen";
import { HandoverWarningBanner } from "@/components/SessionHandover";
import type { RealtimeChannel } from "@supabase/supabase-js";

export const Route = createFileRoute("/screen/1")({
  head: () => ({ meta: [
    { title: "Student Touch Screen 1 · SCREEN'D" },
    { name: "description", content: "Join and take part in lessons on student screen one." },
    { property: "og:title", content: "Student Touch Screen 1 · SCREEN'D" },
    { property: "og:description", content: "Join and take part in lessons on student screen one." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  validateSearch: (search: Record<string, unknown>) => ({
    code: codeParam(search.code),
  }),
  component: Screen1RouteComponent,
});

function Screen1RouteComponent() {
  const { code } = Route.useSearch();
  return <ScreenJoin role="screen1" autoCode={code} />;
}

type SessionRow = {
  id: string;
  lesson_id: string | null;
  status: "waiting" | "active" | "ended";
  one_screen_mode: boolean;
  current_slot_index: number;
  created_at: string;
  ended_at: string | null;
  state: {
    slot?: { host?: SlotContent; screen1?: SlotContent; screen2?: SlotContent };
    indices?: { host?: number; screen1?: number; screen2?: number };
    screen_delay_secs?: number;
  };
  screen1_connected: boolean;
  screen2_connected: boolean;
};

type LessonMeta = {
  title: string;
  ms_form_url: string | null;
  slot_count: number;
};

export function ScreenJoin({ role, autoCode }: { role: "screen1" | "screen2"; autoCode?: string }) {
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const autoJoinedRef = useRef(false);
  const [session, setSession] = useState<SessionRow | null>(null);
  const [lessonMeta, setLessonMeta] = useState<LessonMeta | null>(null);
  const [hostPaused, setHostPaused] = useState(false);
  // "This session ends in 2:00" — sent by the Host when a next session is planned.
  const [handover, setHandover] = useState<{ endsAt: number; nextTitle?: string } | null>(null);
  const channelRef = useRef<RealtimeChannel | null>(null);

  const label = role === "screen1" ? "Touch Screen 1" : "Touch Screen 2";

  // Touch screens are not signed in, so they cannot change session rows. They
  // say "connected" through screen_connect(code, role), which also finds the
  // session (docs/sql/phase2/04a-prepare-for-lock.sql).
  const joinedCode = useRef<string | null>(null);
  const connect = useCallback(
    async (code: string) => {
      type Row = { id: string; status: string; one_screen_mode: boolean };
      const { data, error } = await db().rpc("screen_connect", { p_code: code, p_role: role });
      if (error && /screen_connect|PGRST202|404/i.test(`${error.code} ${error.message}`)) {
        // Before 04a's SQL there is no screen_connect: the old way, which works
        // until 04b locks the sessions table.
        const codeCol = role === "screen1" ? "screen1_code" : "screen2_code";
        const { data: old, error: oldErr } = await supabase
          .from("sessions")
          .select("id, status, one_screen_mode")
          .eq(codeCol, code)
          .neq("status", "ended")
          .maybeSingle();
        if (old && !(role === "screen2" && old.one_screen_mode && old.status === "active"))
          await supabase.from("sessions").update({ [`${role}_connected`]: true } as never).eq("id", old.id);
        return { row: (old as Row | null) ?? null, error: oldErr };
      }
      const row = (Array.isArray(data) ? data[0] : data) as Row | undefined;
      return { row: row ?? null, error };
    },
    [role],
  );
  const markConnected = useCallback(async () => {
    if (joinedCode.current) await connect(joinedCode.current);
  }, [connect]);

  const join = async (code: string) => {
    setBusy(true);
    setError(null);
    const { row, error: err } = await connect(code);
    if (err || !row) {
      setBusy(false);
      setError(err ? (/too many/i.test(err.message) ? "Too many tries. Wait a few minutes." : "Could not connect — try again") : "Code not recognised");
      return;
    }
    // Step 13: block TS2 joining an active one_screen_mode session
    if (role === "screen2" && row.one_screen_mode && row.status === "active") {
      setBusy(false);
      setError("one_screen_mode");
      return;
    }
    joinedCode.current = code;
    sounds.connect();
    setSessionId(row.id);
    setBusy(false);
    // Go fullscreen immediately — must be called within a user gesture chain
    document.documentElement.requestFullscreen().catch(() => {});
  };

  // Auto-join via ?code= URL param (used by admin Test Mode)
  useEffect(() => {
    if (autoCode && !sessionId && !autoJoinedRef.current) {
      autoJoinedRef.current = true;
      join(autoCode);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoCode]);

  // Subscribe once joined
  useEffect(() => {
    if (!sessionId) return;
    const apply = (next: SessionRow) =>
      setSession((prev) => {
        // A poll returning the row we already have must not re-render the slot.
        if (prev && JSON.stringify(prev) === JSON.stringify(next)) return prev;
        if (prev?.status === "waiting" && next.status === "active") sounds.launch();
        else if (prev && JSON.stringify(prev.state) !== JSON.stringify(next.state))
          sounds.slotAdvance();
        return next;
      });
    // Realtime is a websocket, and some networks (college ones especially) drop
    // or block it. Then the screen never hears Next. Poll every 2s as a
    // fallback so the slide still changes, just a moment later. The poll asks
    // only for the row's rev and reads the whole row when it moved.
    const poller = pollSession<SessionRow & { id: string }>(sessionId, apply, 2000);
    const ch = sessionChannel(sessionId);
    channelRef.current = ch;
    ch.on(
      "postgres_changes",
      { event: "UPDATE", schema: "public", table: "sessions", filter: `id=eq.${sessionId}` },
      (payload) => {
        poller.seen(payload.new as { rev?: unknown });
        apply(payload.new as SessionRow);
      },
    );
    ch.on("broadcast", { event: "host_visibility" }, ({ payload }: { payload: { visible: boolean } }) => {
      setHostPaused(!payload.visible);
    });
    ch.on(
      "broadcast",
      { event: "handover_warning" },
      ({ payload }: { payload: { endsAt: number; nextTitle?: string } }) => {
        if (typeof payload?.endsAt === "number") setHandover(payload);
      },
    );
    // Say "connected" when the channel (re)joins and when the screen wakes, not
    // on a timer. The old 4-second write sent the whole session row to every
    // screen each time; nothing ever sets the flag back to false.
    ch.subscribe((status) => {
      if (status === "SUBSCRIBED") void markConnected();
    });
    const onWake = () => {
      if (document.visibilityState !== "visible") return;
      void markConnected();
      void poller.refresh();
    };
    document.addEventListener("visibilitychange", onWake);

    return () => {
      document.removeEventListener("visibilitychange", onWake);
      poller.stop();
      supabase.removeChannel(ch);
    };
  }, [sessionId, markConnected]);

  // Load lesson metadata when session has a lesson_id
  useEffect(() => {
    if (!session?.lesson_id) return;
    let cancelled = false;
    (async () => {
      const [{ data: lesson }, { count }] = await Promise.all([
        supabase.from("lessons").select("title, ms_form_url").eq("id", session.lesson_id!).single(),
        supabase
          .from("slots")
          .select("id", { count: "exact", head: true })
          .eq("lesson_id", session.lesson_id!)
          .is("session_id", null),
      ]);
      if (cancelled) return;
      if (lesson) {
        setLessonMeta({
          title: (lesson as { title: string; ms_form_url: string | null }).title,
          ms_form_url: (lesson as { title: string; ms_form_url: string | null }).ms_form_url,
          slot_count: count ?? 0,
        });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [session?.lesson_id]);

  // ── Code not recognised — one_screen_mode special case ──
  if (error === "one_screen_mode") {
    return (
      <div className="min-h-screen bg-immersive bg-grid flex flex-col items-center justify-center p-12 text-center">
        <div className="text-xs uppercase tracking-[0.5em] text-[color:var(--orange)] mb-6">
          Session in progress
        </div>
        <div className="text-4xl font-extrabold text-glow mb-6">
          Session already running in one-screen mode
        </div>
        <p className="text-muted-foreground text-lg max-w-lg">
          Ask your teacher to start a new session.
        </p>
      </div>
    );
  }

  if (!sessionId) {
    return <CodeEntry screenLabel={label} onSubmit={join} error={error} busy={busy} />;
  }

  if (!session || session.status === "waiting") {
    return (
      <div className="min-h-screen bg-immersive bg-grid flex flex-col items-center justify-center p-10">
        <div className="text-xs uppercase tracking-[0.5em] text-[color:var(--success)] mb-6">
          {label} · Connected
        </div>
        <div className="text-5xl font-extrabold text-glow text-center">
          Waiting for Host to launch…
        </div>
      </div>
    );
  }

  if (session.status === "ended") {
    return (
      <SessionEndScreen
        screen={role as "screen1" | "screen2"}
        lessonTitle={lessonMeta?.title ?? null}
        slotsCompleted={session.current_slot_index}
        slotsTotal={lessonMeta?.slot_count ?? 0}
        createdAt={session.created_at}
        endedAt={session.ended_at}
        msFeedbackUrl={lessonMeta?.ms_form_url ?? null}
        channel={channelRef.current ?? undefined}
        onDismiss={() => window.location.assign("/")}
      />
    );
  }

  return (
    <>
      <DelayedScreen
        session={session}
        role={role}
        sessionId={sessionId ?? undefined}
        channel={channelRef.current ?? undefined}
        hostPaused={hostPaused}
      />
      {handover && handover.endsAt > Date.now() && (
        <HandoverWarningBanner endsAt={handover.endsAt} nextTitle={handover.nextTitle} />
      )}
    </>
  );
}

/**
 * What this touch screen should show for the current slot.
 *
 * Spot the Hazard is the exception to "each screen shows its own content": the
 * hotspots are matched by id across screens, so a touch screen whose copy has
 * different hotspots (or none) cannot find anything. Lessons were saved in that
 * state when hazards were marked on the Host after mirroring. Whenever the Host
 * is running it, the touch screens use the Host's copy.
 */
function contentForRole(session: SessionRow, role: "screen1" | "screen2"): SlotContent {
  const slot = session.state?.slot;
  if (slot?.host?.type === "hazard_hotspots") return slot.host;
  if (slot?.host?.type === "spot_difference") return slot.host;
  if (slot?.host?.type === "questions_answers") return slot.host;
  if (slot?.host && isGame(slot.host.type)) return slot.host;
  return (role === "screen1" ? slot?.screen1 : slot?.screen2) ?? { type: "waiting" };
}

// ── Delayed screen renderer ───────────────────
// Intercepts slot changes and shows a countdown before revealing new content.

function DelayedScreen({
  session,
  role,
  sessionId,
  channel,
  hostPaused,
}: {
  session: SessionRow;
  role: "screen1" | "screen2";
  sessionId?: string;
  channel?: RealtimeChannel;
  hostPaused: boolean;
}) {
  const [displayedContent, setDisplayedContent] = useState<SlotContent>(() =>
    contentForRole(session, role)
  );
  const [displayedKey, setDisplayedKey] = useState(session.current_slot_index);
  const [countdown, setCountdown] = useState<number | null>(null);

  const prevIndexRef = useRef<number>(-1);
  const pendingContentRef = useRef<SlotContent | null>(null);
  const pendingKeyRef = useRef<number>(0);
  const countdownTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Cleanup on unmount
  useEffect(() => () => {
    if (countdownTimerRef.current) clearInterval(countdownTimerRef.current);
  }, []);

  useEffect(() => {
    if (!session || session.status !== "active") return;

    const roleKey = role === "screen1" ? "screen1" : "screen2";
    const newIndex = session.state?.indices?.[roleKey] ?? session.current_slot_index ?? 0;
    const rawContent = contentForRole(session, role);
    const delay = session.state?.screen_delay_secs ?? 0;

    if (prevIndexRef.current === -1) {
      // First render — show content immediately, no countdown
      prevIndexRef.current = newIndex;
      setDisplayedContent(rawContent);
      setDisplayedKey(newIndex);
      return;
    }

    if (newIndex === prevIndexRef.current || delay === 0) {
      // Same slot or no delay — immediate update
      prevIndexRef.current = newIndex;
      setDisplayedContent(rawContent);
      setDisplayedKey(newIndex);
      return;
    }

    // New slot + delay > 0: start countdown
    prevIndexRef.current = newIndex;
    pendingContentRef.current = rawContent;
    pendingKeyRef.current = newIndex;

    if (countdownTimerRef.current) clearInterval(countdownTimerRef.current);

    let remaining = delay;
    setCountdown(remaining);

    countdownTimerRef.current = setInterval(() => {
      remaining--;
      if (remaining <= 0) {
        clearInterval(countdownTimerRef.current!);
        countdownTimerRef.current = null;
        setCountdown(null);
        if (pendingContentRef.current !== null) {
          setDisplayedContent(pendingContentRef.current);
          setDisplayedKey(pendingKeyRef.current);
          pendingContentRef.current = null;
        }
      } else {
        setCountdown(remaining);
      }
    }, 1000);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session.state, session.status, session.current_slot_index]);

  return (
    <div className="relative">
      <SlotRenderer
        key={displayedKey}
        content={displayedContent}
        screen={role}
        sessionId={sessionId}
        channel={channel}
      />
      {(() => {
        // Paper or talk: say so in big letters on the touch screen too.
        const away = offScreen({ screen1: displayedContent });
        return away ? <OffScreenBanner kind={away} learner /> : null;
      })()}

      {/* Side-screen countdown overlay */}
      {countdown !== null && (
        <div className="fixed inset-0 z-50 bg-immersive bg-grid flex flex-col items-center justify-center animate-slot-in">
          <div
            className={`font-extrabold font-mono leading-none tabular-nums text-glow transition-all duration-300
              ${countdown <= 3 ? "text-[50vw]" : "text-[30vw] opacity-60"}`}
          >
            {countdown}
          </div>
        </div>
      )}

      {/* Host-paused overlay */}
      {hostPaused && countdown === null && (
        <div className="fixed inset-0 z-50 bg-immersive bg-grid flex flex-col items-center justify-center p-10 animate-slot-in">
          <div className="text-xs uppercase tracking-[0.5em] text-[color:var(--orange)] mb-6 animate-pulse">
            Session paused
          </div>
          <div className="text-5xl font-extrabold text-glow text-center">
            Your teacher will be right back…
          </div>
          <div className="mt-8 flex gap-2">
            <span className="w-2 h-2 rounded-full bg-[color:var(--orange)] animate-pulse" />
            <span className="w-2 h-2 rounded-full bg-[color:var(--orange)] animate-pulse [animation-delay:200ms]" />
            <span className="w-2 h-2 rounded-full bg-[color:var(--orange)] animate-pulse [animation-delay:400ms]" />
          </div>
        </div>
      )}
    </div>
  );
}
