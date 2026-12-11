// Host screen — /host
// Always-on 300" main display.
// Waiting: shows connection codes + 60s countdown (Step 13 adaptive).
// Active: full-screen slot content; one_screen_mode splits host/screen2 60/40.
// Ended: SessionEndScreen with QR feedback code (Step 12).

import { publicOrigin, SITE_HOST } from "@/lib/siteAddress";
import { BRAND, TEAM_TONES } from "@/components/BrandKit";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { createContext, useContext, useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { sessionChannel } from "@/lib/realtime";
import { pollSession, type SessionPoller } from "@/lib/sessionSync";
import { slidePayload, slideState } from "@/lib/slideState";
import { sounds } from "@/lib/audio";
import { SlotRenderer, type SlotContent } from "@/components/SlotRenderer";
import { SessionEndScreen } from "@/components/SessionEndScreen";
import { HostTimerOverlay, hostTimer } from "@/components/HostTimerOverlay";
import { db } from "@/lib/account";
import { HostClassContext } from "@/lib/tablet";
import { isLobbyGame, type LobbyGame } from "@/components/LobbyGames";
import { ActivityProgress } from "@/components/ActivityProgress";
import { isActivityPage } from "@/lib/activityReport";
import { toast } from "sonner";
import { SessionHandover, readDayPlan, writeDayPlan, atToday, fmtTime, useDayPlanSync } from "@/components/SessionHandover";
import { Button } from "@/components/ui/button";
import { Notice, RequireAccess, useSignedIn } from "@/components/RequireAccess";
import { EndCheckHost, TabletLobby, TabletPanel, useRoster } from "@/components/TabletRoster";
import { QRCodeSVG } from "qrcode.react";

import type { RealtimeChannel } from "@supabase/supabase-js";
import { ScreendCorner, ScreendLogo } from "@/components/ScreendLogo";
import { answersToShow, earlierAsk, offScreen } from "@/lib/hostAnswers";
import { EarlierAskContext } from "@/components/EarlierAsk";
import { OffScreenBanner } from "@/components/OffScreenBanner";

export const Route = createFileRoute("/host")({
  head: () => ({
    meta: [
      { title: "Host · SCREEN'D" },
      { name: "description", content: "Host display for SCREEN'D." },
      { property: "og:title", content: "Host · SCREEN'D" },
      { property: "og:description", content: "Host display for SCREEN'D." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  validateSearch: (search: Record<string, unknown>) => ({
    session: typeof search.session === "string" ? search.session : undefined,
    // Set by the tutor preview page, which has its own Next and Back. Hides the
    // slide bar and the fullscreen prompt so the frame shows only the lesson.
    preview: search.preview === "1" || search.preview === 1 ? ("1" as const) : undefined,
  }),
  // The Host moves the lesson on, which changes the session: only its tutor or
  // an admin may. Touch screens need no sign-in.
  component: () => (
    <RequireAccess role="staff" allowFileRunner>
      <HostWithIdleGuard />
    </RequireAccess>
  ),
});

// ── A forgotten Host page ends the session ─────────────────────────────────
// After IDLE_MINS with nothing pressed on the Host page and no slide change,
// the big screen asks "Still teaching?" for 2 minutes, then ends the session
// (a tablet class gets its end-of-class questions for 3 minutes first). Not
// while a day plan is running (the Host is the clock then) or in a preview.
// A Host page that is closed altogether is ended by the database after 30
// minutes (end_if_host_gone, docs/sql/phase2/09-lobby-games-and-auto-end.sql).
const IDLE_MINS = 45;
const IDLE_WARN_SECS = 120;
const AUTO_FINISH_SECS = 180;

type IdlePrompt = { secsLeft: number; onKeep: () => void; onEnd: () => void } | null;
const IdleContext = createContext<(p: IdlePrompt) => void>(() => {});

function HostWithIdleGuard() {
  const [prompt, setPrompt] = useState<IdlePrompt>(null);
  return (
    <IdleContext.Provider value={setPrompt}>
      <HostScreen />
      {prompt && (
        <div className="fixed inset-0 z-[200] bg-black/80 flex items-center justify-center p-6 text-center">
          <div className="rounded-3xl border-2 border-[color:var(--orange)] bg-card p-10 max-w-xl space-y-5">
            <div className="text-6xl" aria-hidden>⏰</div>
            <h2 className="text-4xl font-extrabold">Still teaching?</h2>
            <p className="text-xl text-muted-foreground">
              Nothing has been pressed for a while. This session will end in{" "}
              <b className="text-foreground tabular-nums">{Math.floor(prompt.secsLeft / 60)}:{String(prompt.secsLeft % 60).padStart(2, "0")}</b>.
            </p>
            <div className="flex gap-3 justify-center">
              <Button onClick={prompt.onKeep} className="h-14 px-10 text-xl font-extrabold">Keep going</Button>
              <Button variant="outline" onClick={prompt.onEnd} className="h-14 px-8 text-lg">End now</Button>
            </div>
          </div>
        </div>
      )}
    </IdleContext.Provider>
  );
}

type SessionRow = {
  id: string;
  lesson_id: string | null;
  owner_id?: string | null;
  host_code: string;
  screen1_code: string;
  screen2_code: string;
  status: "waiting" | "active" | "ended";
  current_slot_index: number;
  screen1_connected: boolean;
  screen2_connected: boolean;
  one_screen_mode: boolean;
  /** 'tablet': learners join on tablets with a class code (phase 2, package 5). */
  mode?: "room" | "tablet";
  rev?: number;
  created_at: string;
  ended_at: string | null;
  state: {
    slot?: { host?: SlotContent; screen1?: SlotContent; screen2?: SlotContent };
    tablet_grouping?: string;
    input_paused?: boolean;
    /** The tutor pressed End in a tablet class: the class is answering two quick questions. */
    end_check?: boolean;
  };
};

type LessonMeta = {
  title: string;
  ms_form_url: string | null;
  slot_count: number;
  /** Looping background track, from the lesson's ai_notes.ambient_url. */
  ambient_url?: string;
  /** Each step's kind, for a session made on Create (ai_notes.create.steps): paper and talk steps get a banner. */
  kinds?: (string | null)[];
  /** Each step's activity, so the banner tells printed paper from writing (ai_notes.create.steps). */
  activities?: (string | null)[];
};

type SlotDef = {
  id: string;
  order_index: number;
  name: string | null;
  screen_delay_secs: number;
  tablet_grouping?: string;
  host_content: SlotContent;
  screen1_content: SlotContent;
  screen2_content: SlotContent;
};

const SCREEN2_WAIT_SECS = 60;

function SlotNavBar({
  currentIndex,
  total,
  slotName,
  onPrev,
  onNext,
  onEnd,
  answers,
}: {
  currentIndex: number;
  total: number;
  slotName?: string | null;
  onPrev: () => void;
  onNext: () => void;
  onEnd: () => void;
  /** When learners answer on a step whose big screen is a slide: swap between the slide and their answers. */
  answers?: { shown: boolean; onToggle: () => void };
}) {
  // Solid and large on purpose: the tutor has to find and hit this from across
  // the room, on a projected screen. Next is the one filled button because it
  // is the one pressed all lesson; End is kept small and apart so it is not
  // caught by accident.
  return (
    <div className="mx-auto bg-card border-2 border-[color:var(--cyan)]/60 rounded-full px-3 py-2 flex items-center gap-3 shadow-[0_0_30px_rgba(0,0,0,0.6)] w-fit max-w-[92vw]">
      <Button
        variant="outline"
        onClick={onPrev}
        disabled={currentIndex <= 0 || total === 0}
        className="h-11 px-5 text-sm font-bold rounded-full disabled:opacity-30"
      >
        ← Previous
      </Button>
      <span className="font-mono font-bold text-sm text-foreground tabular-nums px-1 truncate max-w-[28vw]">
        {total === 0
          ? "0/0"
          : slotName
            ? `${currentIndex + 1}/${total} · ${slotName}`
            : `${currentIndex + 1}/${total}`}
      </span>
      {answers && (
        <Button
          onClick={answers.onToggle}
          aria-pressed={answers.shown}
          className="h-11 px-5 text-sm font-extrabold rounded-full"
          style={answers.shown ? { background: "#f4f1ff", color: "#021841" } : { background: "#fd9404", color: "#021841" }}
        >
          {answers.shown ? "◀ Back to the slide" : "Show answers ▶"}
        </Button>
      )}
      {/* On the last slide Next becomes End, so ending is the natural last press
          (and a tablet class gets its end-of-class questions every time). */}
      {total > 0 && currentIndex >= total - 1 ? (
        <Button
          onClick={onEnd}
          className="h-12 px-8 text-base font-extrabold uppercase tracking-widest rounded-full bg-[color:var(--success)] text-black hover:bg-[color:var(--success)]/90"
        >
          End the session ■
        </Button>
      ) : (
        <Button
          onClick={onNext}
          disabled={total === 0}
          className="h-12 px-8 text-base font-extrabold uppercase tracking-widest rounded-full disabled:opacity-30"
        >
          Next slide →
        </Button>
      )}
      <div className="flex items-center gap-1 ml-1 pl-2 border-l border-border">
        <span className="text-xs" aria-hidden>⏱</span>
        <Button
          size="sm"
          variant="outline"
          onClick={() => hostTimer({ add: 10 })}
          className="h-8 px-2 text-xs rounded-full"
          title="Add 10 seconds to the timer"
        >
          +10s
        </Button>
        <Button
          size="sm"
          variant="ghost"
          onClick={() => hostTimer({ clear: true })}
          className="h-8 px-2 text-xs rounded-full"
          title="Clear the timer"
        >
          ✕
        </Button>
      </div>
      <Button
        size="sm"
        variant="destructive"
        onClick={onEnd}
        className="h-8 px-3 ml-2 text-xs rounded-full"
      >
        End
      </Button>
    </div>
  );
}

/** Quiet looping track under a lesson. Stands aside while a clip or sound file plays. */
const AMBIENT_VOLUME = 0.22;
const MEDIA_TYPES = new Set(["youtube", "video", "audio"]);

/** A designed cover carries the full logo itself, so it gets no corner mark. */
function isCoverSlide(c: unknown): boolean {
  const x = c as { type?: string; layout?: string } | null | undefined;
  return x?.type === "designed_slide" && x.layout === "cover";
}

function ambientUrlOf(notes: unknown): string | undefined {
  const u = (notes as { ambient_url?: unknown } | null)?.ambient_url;
  return typeof u === "string" && u ? u : undefined;
}

function AmbientMusic({ url, hostType }: { url?: string; hostType?: string }) {
  const ref = useRef<HTMLAudioElement | null>(null);
  const wanted = !!url && !(hostType && MEDIA_TYPES.has(hostType));

  useEffect(() => {
    const a = ref.current;
    if (!a) return;
    if (!wanted) { a.pause(); return; }
    a.volume = AMBIENT_VOLUME;
    const start = () => { a.play().catch(() => {}); };
    start();
    // Browsers hold sound back until the page has been touched once.
    window.addEventListener("pointerdown", start, { once: true });
    window.addEventListener("keydown", start, { once: true });
    return () => {
      window.removeEventListener("pointerdown", start);
      window.removeEventListener("keydown", start);
    };
  }, [wanted, url]);

  if (!url) return null;
  return <audio ref={ref} src={url} loop preload="auto" />;
}

function HostScreen() {
  const me = useSignedIn();
  const { session: sessionParam, preview } = Route.useSearch();
  const inPreview = preview === "1";
  const navigate = useNavigate();
  const [session, setSession] = useState<SessionRow | null>(null);
  const [lessonMeta, setLessonMeta] = useState<LessonMeta | null>(null);
  // "Show answers": the big screen shows what learners sent instead of its slide. Back to the slide on every move.
  const [showAnswers, setShowAnswers] = useState(false);
  const answersSlot = session?.current_slot_index;
  useEffect(() => setShowAnswers(false), [answersSlot]);
  const [slots, setSlots] = useState<SlotDef[]>([]);
  const channelRef = useRef<RealtimeChannel | null>(null);
  const pollerRef = useRef<SessionPoller | null>(null);

  // Step 13: 60-second countdown before one-screen mode prompt
  const [countdownSecs, setCountdownSecs] = useState(SCREEN2_WAIT_SECS);
  const [countdownDone, setCountdownDone] = useState(false);
  const countdownIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Fullscreen prompt — shown when session is active but the host PC isn't fullscreen
  // (happens when teacher launches from their phone — no gesture on the host).
  const [needsFullscreenClick, setNeedsFullscreenClick] = useState(false);
  useEffect(() => {
    if (session?.status !== "active") {
      setNeedsFullscreenClick(false);
      return;
    }
    const check = () => setNeedsFullscreenClick(!document.fullscreenElement);
    check();
    document.addEventListener("fullscreenchange", check);
    return () => document.removeEventListener("fullscreenchange", check);
  }, [session?.status]);
  const enterFullscreen = () => {
    document.documentElement.requestFullscreen().catch(() => {});
  };

  // ── Load or create session ─────────────────────

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (sessionParam) {
        const { data, error } = await supabase
          .from("sessions")
          .select("*")
          .eq("id", sessionParam)
          .single();
        if (cancelled) return;
        if (error) {
          console.error(error);
          return;
        }
        setSession(data as SessionRow);
      } else {
        // Sessions are started from a lesson (the launcher, Plan the day). A bare
        // /host used to create an empty session on every visit, which filled the
        // table and the reports with sessions that never ran.
        navigate({ to: "/" });
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionParam]);

  // ── Load lesson metadata + slots when session has lesson_id ─

  useEffect(() => {
    if (!session?.lesson_id) return;
    let cancelled = false;
    (async () => {
      const [{ data: lesson }, { data: slotRows }] = await Promise.all([
        supabase.from("lessons").select("title, ms_form_url, ai_notes").eq("id", session.lesson_id!).single(),
        supabase
          .from("slots")
          .select("id, order_index, name, screen_delay_secs, tablet_grouping, host_content, screen1_content, screen2_content" as "id, order_index, name, screen_delay_secs, host_content, screen1_content, screen2_content")
          .eq("lesson_id", session.lesson_id!)
          .is("session_id", null)
          .order("order_index"),
      ]);
      if (cancelled) return;
      const loadedSlots = (slotRows ?? []) as SlotDef[];
      setSlots(loadedSlots);
      if (lesson) {
        setLessonMeta({
          title: (lesson as { title: string; ms_form_url: string | null }).title,
          ms_form_url: (lesson as { title: string; ms_form_url: string | null }).ms_form_url,
          slot_count: loadedSlots.length,
          ambient_url: ambientUrlOf((lesson as { ai_notes?: unknown }).ai_notes),
          kinds: ((lesson as { ai_notes?: { create?: { steps?: { kind?: string | null }[] } } }).ai_notes?.create?.steps ?? []).map((x) => x?.kind ?? null),
          activities: ((lesson as { ai_notes?: { create?: { steps?: { activity?: string | null }[] } } }).ai_notes?.create?.steps ?? []).map((x) => x?.activity ?? null),
        });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [session?.lesson_id]);

  // ── Realtime subscription ───────────────────────

  const activeSessionId = session?.id;
  const activeSessionStatus = session?.status;

  useEffect(() => {
    if (!activeSessionId) return;
    const sessionId = activeSessionId;
    const ch = sessionChannel(sessionId);
    channelRef.current = ch;

    ch.on(
      "postgres_changes",
      { event: "UPDATE", schema: "public", table: "sessions", filter: `id=eq.${sessionId}` },
      (payload) => {
        const next = payload.new as SessionRow;
        pollerRef.current?.seen(next);
        setSession((prev) => {
          if (prev && !prev.screen1_connected && next.screen1_connected) sounds.connect();
          if (prev && !prev.screen2_connected && next.screen2_connected) sounds.connect();
          return next;
        });
      },
    );
    ch.subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
  }, [activeSessionId]);

  // Realtime can miss updates, and some networks (college ones especially)
  // drop or block its websocket. Poll as a fallback in the lobby and while a
  // lesson runs, so a slide moved from the preview or the remote still shows.
  // The poll asks only for the row's rev and reads the whole row when it moved
  // (src/lib/sessionSync.ts).
  useEffect(() => {
    if (!activeSessionId || (activeSessionStatus !== "waiting" && activeSessionStatus !== "active"))
      return;
    const poller = pollSession<SessionRow>(
      activeSessionId,
      (data) =>
        setSession((prev) =>
          prev && JSON.stringify(prev) === JSON.stringify(data) ? prev : data,
        ),
      activeSessionStatus === "active" ? 2000 : 3000,
    );
    pollerRef.current = poller;
    return () => {
      pollerRef.current = null;
      poller.stop();
    };
  }, [activeSessionId, activeSessionStatus]);

  // ── Step 13: 60s countdown ─────────────────────

  useEffect(() => {
    if (!session || session.status !== "waiting" || session.screen2_connected) return;

    // Reset and start countdown
    setCountdownSecs(SCREEN2_WAIT_SECS);
    setCountdownDone(false);

    const startTime = Date.now();
    countdownIntervalRef.current = setInterval(() => {
      const elapsed = Math.floor((Date.now() - startTime) / 1000);
      const remaining = Math.max(0, SCREEN2_WAIT_SECS - elapsed);
      setCountdownSecs(remaining);
      if (remaining === 0) {
        clearInterval(countdownIntervalRef.current!);
        setCountdownDone(true);
      }
    }, 1000);

    return () => {
      if (countdownIntervalRef.current) clearInterval(countdownIntervalRef.current);
    };
    // Restart only when session id changes or screen2 connects (to cancel)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session?.id]);

  // Cancel countdown when screen2 connects
  useEffect(() => {
    if (session?.screen2_connected) {
      if (countdownIntervalRef.current) clearInterval(countdownIntervalRef.current);
      setCountdownDone(false);
    }
  }, [session?.screen2_connected]);

  // ── Broadcast host visibility to student screens ────────────────

  useEffect(() => {
    if (!session?.id || session.status !== "active") return;
    const ch = channelRef.current;
    if (!ch) return;

    const handleVisibility = () => {
      ch.send({
        type: "broadcast",
        event: "host_visibility",
        payload: { visible: document.visibilityState === "visible" },
      });
    };

    document.addEventListener("visibilitychange", handleVisibility);
    return () => document.removeEventListener("visibilitychange", handleVisibility);
  }, [session?.id, session?.status]);

  // ── Warn teacher before navigating away while session is active ──

  useEffect(() => {
    if (session?.status !== "active") return;
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "Leaving this page will pause the session for all students.";
      return e.returnValue;
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [session?.status]);

  // ── Session actions ─────────────────────────────

  const initialState = (idx: number) => slideState(slots[idx], idx);

  // Tablets do not watch the session row; the Host tells them each new slide
  // on the session channel, with the rev so a late message is ignored.
  // (They also poll play_rev, so a missed message only delays them.)
  const tellTablets = (row: Partial<SessionRow> | null | undefined) => {
    if (!row || session?.mode !== "tablet") return;
    void channelRef.current?.send({ type: "broadcast", event: "slide", payload: slidePayload(row) });
  };
  const SLIDE_COLS = "rev, status, current_slot_index, state" as "status, current_slot_index, state";

  // Tablet activities step on (reveal, next question) through `live` on both
  // learner sides of this slide (lib/tablet.ts HostClass). Reset by the next slide.
  const setLive = async (live: Record<string, unknown>) => {
    if (!session || session.mode !== "tablet") return;
    const st = (session.state ?? {}) as SessionRow["state"];
    const slot = (st?.slot ?? {}) as { screen1?: object; screen2?: object };
    await supabase
      .from("sessions")
      .update({
        state: { ...st, slot: { ...slot, screen1: { ...(slot.screen1 ?? {}), live }, screen2: { ...(slot.screen2 ?? {}), live } } } as never,
      })
      .eq("id", session.id)
      .select(SLIDE_COLS)
      .single()
      .then((r) => {
        tellTablets(r.data as Partial<SessionRow> | null);
        if (r.data) setSession((s) => (s ? ({ ...s, ...(r.data as Partial<SessionRow>) } as SessionRow) : s));
        return r;
      });
  };

  const launch = async () => {
    if (!session) return;
    sounds.launch();
    // Go fullscreen — must be called within the user gesture (click) chain
    document.documentElement.requestFullscreen().catch(() => {});
    await supabase
      .from("sessions")
      .update({
        status: "active",
        current_slot_index: 0,
        state: initialState(0) as never,
      })
      .eq("id", session.id)
      .select(SLIDE_COLS)
      .single()
      .then((r) => {
        tellTablets(r.data as Partial<SessionRow> | null);
        return r;
      });
  };

  const startOneScreen = async () => {
    if (!session) return;
    sounds.launch();
    document.documentElement.requestFullscreen().catch(() => {});
    await supabase
      .from("sessions")
      .update({
        one_screen_mode: true,
        status: "active",
        current_slot_index: 0,
        state: initialState(0) as never,
      })
      .eq("id", session.id)
      .select(SLIDE_COLS)
      .single()
      .then((r) => {
        tellTablets(r.data as Partial<SessionRow> | null);
        return r;
      });
  };


  const pushSlot = async (index: number) => {
    if (!session || index < 0 || index >= slots.length) return;
    sounds.slotAdvance();
    await supabase
      .from("sessions")
      .update({
        current_slot_index: index,
        state: initialState(index) as never,
      })
      .eq("id", session.id)
      .select(SLIDE_COLS)
      .single()
      .then((r) => {
        tellTablets(r.data as Partial<SessionRow> | null);
        return r;
      });
  };

  // Keyboard / clicker support on the main screen: arrow keys, PageUp/PageDown, space.
  const pushSlotRef = useRef(pushSlot);
  pushSlotRef.current = pushSlot;
  const currentIdx = session?.current_slot_index ?? 0;

  // A video that plays to its end moves the lesson on by itself, so the tutor
  // is not left hunting for Next over YouTube's end screen. The short pause
  // lets the last frame land; it is dropped if the tutor moves first.
  const autoAdvanceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    return () => {
      if (autoAdvanceTimer.current) clearTimeout(autoAdvanceTimer.current);
      autoAdvanceTimer.current = null;
    };
  }, [currentIdx]);
  const advanceAfterVideo = () => {
    if (autoAdvanceTimer.current) return;
    const from = currentIdx;
    autoAdvanceTimer.current = setTimeout(() => {
      autoAdvanceTimer.current = null;
      pushSlotRef.current(from + 1);
    }, 1500);
  };
  const isActive = session?.status === "active";
  useEffect(() => {
    if (!isActive) return;
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable)) return;
      if (["ArrowRight", "PageDown"].includes(e.key)) {
        e.preventDefault();
        pushSlotRef.current(currentIdx + 1);
      } else if (["ArrowLeft", "PageUp"].includes(e.key)) {
        e.preventDefault();
        pushSlotRef.current(currentIdx - 1);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isActive, currentIdx]);

  const keepWaiting = () => {
    setCountdownDone(false);
    setCountdownSecs(SCREEN2_WAIT_SECS);
    const startTime = Date.now();
    countdownIntervalRef.current = setInterval(() => {
      const elapsed = Math.floor((Date.now() - startTime) / 1000);
      const remaining = Math.max(0, SCREEN2_WAIT_SECS - elapsed);
      setCountdownSecs(remaining);
      if (remaining === 0) {
        clearInterval(countdownIntervalRef.current!);
        setCountdownDone(true);
      }
    }, 1000);
  };

  // Move this same session onto another lesson's first slide. The touch screens
  // follow the session row, so they switch too without re-entering codes.
  const switchToLesson = async (lessonId: string): Promise<boolean> => {
    if (!session) return false;
    const { data: rows, error } = await supabase
      .from("slots")
      .select("id, order_index, name, screen_delay_secs, tablet_grouping, host_content, screen1_content, screen2_content" as "id, order_index, name, screen_delay_secs, host_content, screen1_content, screen2_content")
      .eq("lesson_id", lessonId)
      .is("session_id", null)
      .order("order_index");
    const next = (rows ?? []) as SlotDef[];
    if (error || next.length === 0) return false;
    const { error: upErr } = await supabase
      .from("sessions")
      .update({
        lesson_id: lessonId,
        status: "active",
        ended_at: null,
        current_slot_index: 0,
        // A handover starts its first slide with no touch screen delay.
        state: { ...slideState(next[0], 0), screen_delay_secs: 0 } as never,
      })
      .eq("id", session.id)
      .select(SLIDE_COLS)
      .single()
      .then((r) => {
        tellTablets(r.data as Partial<SessionRow> | null);
        return r;
      });
    if (upErr) return false;
    setSlots(next);
    return true;
  };

  // A planned day can launch its first lesson by itself at its start time.
  const [dayStart, setDayStart] = useState<{ at: string; title?: string } | null>(null);
  useEffect(() => {
    if (session?.status !== "waiting") return setDayStart(null);
    const id = session.id;
    const read = () => {
      const p = readDayPlan(id);
      setDayStart(p?.startAt ? { at: p.startAt, title: p.firstTitle } : null);
    };
    read();
    // The control room may change the plan (useDayPlanSync below).
    window.addEventListener("day-plan-changed", read);
    return () => window.removeEventListener("day-plan-changed", read);
  }, [session?.id, session?.status]);

  // The day plan is also kept in the database so the control room can see and
  // change it; this page stays the clock (components/SessionHandover.tsx).
  const running = !!session && session.status !== "ended";
  useDayPlanSync(session?.id, running);

  // "Host page open" for the control room, every 30 seconds. Its own table, so
  // it never touches the session row the screens follow.
  useEffect(() => {
    if (!session?.id || !running) return;
    const beat = () => void db().rpc("host_heartbeat", { p_session: session.id }).then(() => {}, () => {});
    beat();
    const id = window.setInterval(beat, 30_000);
    return () => window.clearInterval(id);
  }, [session?.id, running]);
  const autoLaunchRef = useRef<() => void>(() => {});
  autoLaunchRef.current = () => {
    if (!session || session.status !== "waiting") return;
    if (session.screen1_connected && session.screen2_connected) launch();
    // Give Touch Screen 2 a minute to join before going one-screen.
    else if (session.screen1_connected && dayStart && Date.now() >= atToday(dayStart.at) + 60_000)
      startOneScreen();
    else return; // keep trying until the screens are there
    const p = readDayPlan(session.id);
    if (p) writeDayPlan(session.id, { ...p, startAt: undefined });
  };
  useEffect(() => {
    if (!dayStart) return;
    const id = window.setInterval(() => {
      if (Date.now() >= atToday(dayStart.at)) autoLaunchRef.current();
    }, 1000);
    return () => window.clearInterval(id);
  }, [dayStart]);

  // The waiting-room game on the tablets (components/LobbyGames.tsx), kept in
  // the session's state until Start replaces it.
  const setLobbyGame = async (game: LobbyGame, resetScores = false) => {
    if (!session) return;
    const st = (session.state ?? {}) as SessionRow["state"] & { lobby_round?: number };
    if (resetScores) {
      const { error } = await db().rpc("reset_lobby_scores", { p_session: session.id });
      if (error) return toast.error("Scores could not be reset. Has script 09 been run?");
    }
    await supabase
      .from("sessions")
      .update({ state: { ...st, lobby_game: game, ...(resetScores ? { lobby_round: (st.lobby_round ?? 0) + 1 } : {}) } as never })
      .eq("id", session.id)
      .select(SLIDE_COLS)
      .single()
      .then((r) => {
        tellTablets(r.data as Partial<SessionRow> | null);
        if (r.data) setSession((s) => (s ? ({ ...s, ...(r.data as Partial<SessionRow>) } as SessionRow) : s));
        return r;
      });
  };

  // Still teaching? (see IDLE_MINS above)
  const showIdle = useContext(IdleContext);
  const lastActive = useRef(Date.now());
  const [idleSince, setIdleSince] = useState<number | null>(null);
  useEffect(() => {
    const touch = () => { lastActive.current = Date.now(); };
    window.addEventListener("pointerdown", touch);
    window.addEventListener("keydown", touch);
    return () => { window.removeEventListener("pointerdown", touch); window.removeEventListener("keydown", touch); };
  }, []);
  useEffect(() => { lastActive.current = Date.now(); }, [session?.current_slot_index, session?.status, session?.state?.end_check]);
  const idleWatch = !!session && session.status !== "ended" && !inPreview;
  useEffect(() => {
    if (!idleWatch || !session) return;
    const id = window.setInterval(() => {
      const plan = readDayPlan(session.id);
      const planned = !!plan && (plan.steps.length > 0 || !!plan.startAt);
      if (!planned && Date.now() - lastActive.current > IDLE_MINS * 60_000) setIdleSince((v) => v ?? Date.now());
    }, 15_000);
    return () => window.clearInterval(id);
  }, [idleWatch, session]);
  const autoEndRef = useRef<() => void>(() => {});
  useEffect(() => {
    if (idleSince === null) return showIdle(null);
    const keep = () => { lastActive.current = Date.now(); setIdleSince(null); };
    const tick = () => {
      const left = Math.max(0, IDLE_WARN_SECS - Math.floor((Date.now() - idleSince) / 1000));
      if (left === 0) { setIdleSince(null); autoEndRef.current(); return; }
      showIdle({ secsLeft: left, onKeep: keep, onEnd: () => { setIdleSince(null); autoEndRef.current(); } });
    };
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [idleSince, showIdle]);
  autoEndRef.current = () => {
    showIdle(null);
    if (!session || session.status === "ended") return;
    if (session.mode === "tablet" && session.status === "active" && !session.state?.end_check) {
      // Let the class answer the end questions, then finish by itself.
      void setEndCheck(true);
      const sid = session.id;
      window.setTimeout(() => {
        void supabase.from("sessions").update({ status: "ended", ended_at: new Date().toISOString() }).eq("id", sid).neq("status", "ended");
      }, AUTO_FINISH_SECS * 1000);
      return;
    }
    void endNow();
  };

  // In a tablet class End first asks the class two quick questions (how much
  // they learned, how it was), kept in the session summary for impact reports.
  const setEndCheck = async (on: boolean) => {
    if (!session) return;
    await supabase
      .from("sessions")
      .update({ state: { ...session.state, end_check: on } as never })
      .eq("id", session.id)
      .select(SLIDE_COLS)
      .single()
      .then((r) => {
        tellTablets(r.data as Partial<SessionRow> | null);
        return r;
      });
  };

  const endSession = async () => {
    if (!session) return;
    if (session.mode === "tablet" && !session.state?.end_check) return setEndCheck(true);
    // With a next session planned, ending would send every screen home and
    // nobody would be there to start the next one. Offer to move on instead.
    const next = readDayPlan(session.id)?.steps[0];
    if (next && !next.end) {
      if (
        window.confirm(
          `"${next.lessonTitle}" is set to start at ${fmtTime(next.at)}.

OK: move all screens to it now.
Cancel: keep this lesson running until then.`,
        )
      ) {
        const plan = readDayPlan(session.id)!;
        if (await switchToLesson(next.lessonId)) writeDayPlan(session.id, { ...plan, steps: plan.steps.slice(1) });
        window.dispatchEvent(new Event("day-plan-changed"));
      }
      return;
    }
    await endNow();
  };

  const endNow = async () => {
    if (!session) return;
    await supabase
      .from("sessions")
      .update({ status: "ended", ended_at: new Date().toISOString() })
      .eq("id", session.id)
      .select(SLIDE_COLS)
      .single()
      .then((r) => {
        tellTablets(r.data as Partial<SessionRow> | null);
        return r;
      });
  };

  // Resolve origin AFTER hydration to avoid SSR/CSR mismatch
  // Tablet class: who has joined, the class code, misuse, and Pause sending.
  const isTablet = session?.mode === "tablet";
  // The step's learner side is one of our own activity pages: show the tutor how the class is getting on.
  const learnerSide = session?.state?.slot?.screen1 as { type?: string; url?: string } | undefined;
  const activityPage = learnerSide?.type === "embed" && isActivityPage(learnerSide.url) ? learnerSide.url : null;
  const roster = useRoster(session?.id ?? "", session?.status === "active", isTablet);
  const setPaused = async (paused: boolean) => {
    if (!session) return;
    await supabase
      .from("sessions")
      .update({ state: { ...session.state, input_paused: paused } as never })
      .eq("id", session.id)
      .select(SLIDE_COLS)
      .single()
      .then((r) => {
        tellTablets(r.data as Partial<SessionRow> | null);
        return r;
      });
  };

  const [origin, setOrigin] = useState("");
  useEffect(() => {
    // The college address (lib/siteAddress.ts), so codes and QR codes match what people type.
    setOrigin(publicOrigin());
  }, []);
  // One box for every code (script 11): the touch screens, or a phone standing in
  // for one, type their code at /join. Bookmarks of /screen/1 and /screen/2 still work.
  // One code for the room (docs/sql/phase2/20-one-room-code.sql): the session's
  // class code, typed at /join; the first touch screen in is Screen 1, the second
  // Screen 2. Shown only once screen_join exists (it answers {error: 'no_code'}
  // to an empty call); before script 20, or in a session with no class code
  // (a preview), the two screen codes show instead.
  const [roomCode, setRoomCode] = useState<string | null>(null);
  const waitingRoomId = session?.status === "waiting" && session.mode !== "tablet" ? session.id : null;
  useEffect(() => {
    if (!waitingRoomId) return;
    let live = true;
    void (async () => {
      const [{ data: j }, ready] = await Promise.all([
        db().from("session_join").select("class_code").eq("session_id", waitingRoomId).maybeSingle(),
        db().rpc("screen_join", { p_code: null }).then((r: { error: unknown }) => !r.error),
      ]);
      if (live) setRoomCode(ready ? ((j as { class_code?: string } | null)?.class_code ?? null) : null);
    })();
    return () => {
      live = false;
    };
  }, [waitingRoomId]);
  const bothConnected = !!session?.screen1_connected && !!session?.screen2_connected;

  if (session?.owner_id && session.owner_id !== me.account.id && !me.isAdmin) {
    return <Notice title="This lesson was started by someone else">Sign in as the tutor who started it, or start your own from My lessons.</Notice>;
  }

  // ── Ended ──────────────────────────────────────

  if (session?.status === "ended") {
    return (
      <SessionEndScreen
        screen="host"
        lessonTitle={lessonMeta?.title ?? null}
        slotsCompleted={session.current_slot_index}
        slotsTotal={lessonMeta?.slot_count ?? 0}
        createdAt={session.created_at}
        endedAt={session.ended_at}
        msFeedbackUrl={lessonMeta?.ms_form_url ?? null}
        channel={channelRef.current ?? undefined}
        onDismiss={() => navigate({ to: "/" })}
      />
    );
  }

  // ── Tablet class waiting to start ───────────────
  if (isTablet && session?.status === "waiting") {
    return (
      <TabletLobby
        roster={roster}
        lessonTitle={lessonMeta?.title}
        startedAt={session.created_at}
        onStart={launch}
        onEnd={endNow}
        game={isLobbyGame((session.state as { lobby_game?: string } | null)?.lobby_game) ? ((session.state as { lobby_game?: LobbyGame }).lobby_game as LobbyGame) : "star"}
        onPickGame={(g) => void setLobbyGame(g)}
        onResetScores={() => void setLobbyGame(isLobbyGame((session.state as { lobby_game?: string } | null)?.lobby_game) ? ((session.state as { lobby_game?: LobbyGame }).lobby_game as LobbyGame) : "star", true)}
      />
    );
  }

  // ── Active (one_screen_mode split) ─────────────

  if (session?.status === "active" && session.one_screen_mode) {
    const hostContent = session.state?.slot?.host ?? { type: "waiting" };
    const screen2Content = session.state?.slot?.screen2 ?? { type: "waiting" };
    return (
      <div className="relative h-screen flex flex-col overflow-hidden">
        {/* One-screen mode banner */}
        <div className="shrink-0 bg-[color:var(--orange)]/20 border-b border-[color:var(--orange)]/40 px-6 py-2 flex items-center justify-between">
          <span className="text-xs uppercase tracking-widest text-[color:var(--orange)] font-bold">
            One-screen mode
          </span>
          <Button size="sm" variant="destructive" onClick={endSession}>
            End session
          </Button>
        </div>
        <AmbientMusic url={lessonMeta?.ambient_url} hostType={(hostContent as { type?: string }).type} />
        {/* Top 60% — host content */}
        <div className="relative" style={{ flex: "0 0 60%" }}>
          <SlotRenderer
            content={hostContent}
            screen="host"
            muted={false}
            sessionId={session.id}
            channel={channelRef.current ?? undefined}
            onMediaEnded={advanceAfterVideo}
          />
          {!isCoverSlide(hostContent) && <ScreendCorner fixed={false} />}
        </div>
        {/* Bottom 40% — screen2 content */}
        <div
          className="relative border-t-2 border-[color:var(--cyan)]/30"
          style={{ flex: "0 0 40%" }}
        >
          <div className="absolute top-2 left-3 text-[9px] uppercase tracking-widest text-[color:var(--cyan)] opacity-60 z-10">
            Touch Screen 2 view
          </div>
          <SlotRenderer
            content={screen2Content}
            screen="screen2"
            muted={true}
            sessionId={session.id}
            channel={channelRef.current ?? undefined}
          />
        </div>
        {/* Floating slot navigation bar */}
        <div className={`fixed bottom-4 left-1/2 -translate-x-1/2 z-50 ${inPreview ? "hidden" : ""}`}>
          <SlotNavBar
            currentIndex={Math.min(session.current_slot_index, Math.max(0, slots.length - 1))}
            total={slots.length}
            slotName={slots[session.current_slot_index]?.name}
            onPrev={() => pushSlot(session.current_slot_index - 1)}
            onNext={() => pushSlot(session.current_slot_index + 1)}
            onEnd={endSession}
          />
        </div>
        <HostTimerOverlay channel={channelRef.current} slotIndex={session.current_slot_index} autoSeconds={(session.state?.slot?.host as { timer_secs?: number } | undefined)?.timer_secs} />
        <SessionHandover
          sessionId={session.id}
          channel={channelRef.current}
          currentLessonId={session.lesson_id}
          onSwitch={switchToLesson}
          onEnd={endNow}
          hidden={inPreview}
        />
        {needsFullscreenClick && !inPreview && <FullscreenPrompt onClick={enterFullscreen} />}
      </div>
    );
  }

  // ── Active (normal full-screen) ─────────────────

  if (session?.status === "active") {
    const own = session.state?.slot?.host ?? { type: "waiting" };
    // A slide on the big screen while learners answer: the tutor can swap in their answers.
    const learnerAnswers = answersToShow(session.state?.slot);
    const content = showAnswers && learnerAnswers ? (learnerAnswers as SlotContent) : own;
    // Paper or talk: say so in big letters.
    const away = offScreen(session.state?.slot, lessonMeta?.kinds?.[session.current_slot_index], lessonMeta?.activities?.[session.current_slot_index]);
    // The same choices asked earlier in the lesson: results show before and after.
    const before = earlierAsk(slots, session.current_slot_index);
    return (
      <div className="relative">
        <AmbientMusic url={lessonMeta?.ambient_url} hostType={(content as { type?: string }).type} />
        <EarlierAskContext.Provider value={before}>
        <HostClassContext.Provider
          value={{
            mode: session.mode === "tablet" ? "tablet" : "room",
            live: ((session.state?.slot?.screen1 ?? null) as { live?: Record<string, unknown> } | null)?.live ?? null,
            setLive,
          }}
        >
          <SlotRenderer
            content={content}
            screen="host"
            muted={false}
            sessionId={session.id}
            channel={channelRef.current ?? undefined}
            onMediaEnded={advanceAfterVideo}
          />
        </HostClassContext.Provider>
        </EarlierAskContext.Provider>
        {!isCoverSlide(content) && <ScreendCorner />}
        {away && !showAnswers && <OffScreenBanner kind={away} />}
        {/* Floating slot navigation bar */}
        <div className={`fixed bottom-4 left-1/2 -translate-x-1/2 z-50 ${inPreview ? "hidden" : ""}`}>
          <SlotNavBar
            currentIndex={Math.min(session.current_slot_index, Math.max(0, slots.length - 1))}
            total={slots.length}
            slotName={slots[session.current_slot_index]?.name}
            onPrev={() => pushSlot(session.current_slot_index - 1)}
            onNext={() => pushSlot(session.current_slot_index + 1)}
            onEnd={endSession}
            answers={learnerAnswers ? { shown: showAnswers, onToggle: () => setShowAnswers((v) => !v) } : undefined}
          />
        </div>
        <HostTimerOverlay channel={channelRef.current} slotIndex={session.current_slot_index} autoSeconds={(session.state?.slot?.host as { timer_secs?: number } | undefined)?.timer_secs} />
        {isTablet && !inPreview && activityPage && (
          <ActivityProgress sessionId={session.id} pageUrl={activityPage} joined={roster.people.filter((p) => !p.removed).length} />
        )}
        {isTablet && !inPreview && (
          <TabletPanel roster={roster} paused={!!session.state?.input_paused} onPause={(v) => void setPaused(v)} />
        )}
        {isTablet && session.state?.end_check && (
          <EndCheckHost
            sessionId={session.id}
            joined={roster.people.filter((p) => !p.removed).length}
            onFinish={endNow}
            onBack={() => void setEndCheck(false)}
          />
        )}
        <SessionHandover
          sessionId={session.id}
          channel={channelRef.current}
          currentLessonId={session.lesson_id}
          onSwitch={switchToLesson}
          onEnd={endNow}
          hidden={inPreview}
        />
        {needsFullscreenClick && !inPreview && <FullscreenPrompt onClick={enterFullscreen} />}
      </div>
    );
  }

  // ── Waiting (the room's 2 touch screens) ───────
  // The same look as the tablet waiting room: one code, a QR, and each screen's
  // team and whether it is in. The phone remote stays small, top right.
  const joinHost = origin ? origin.replace(/^https?:\/\//, "") : SITE_HOST;
  const screenChip = (n: 1 | 2, on: boolean) => {
    const team = n === 1 ? TEAM_TONES.blue : TEAM_TONES.red;
    return (
      <div className="flex items-center gap-3 rounded-full py-2 pl-2 pr-5" style={{ background: on ? team.bg : "rgba(2,24,65,0.86)", border: `3px solid ${team.bg}` }}>
        <span className="grid h-9 w-9 place-items-center rounded-full text-lg font-extrabold" style={{ background: on ? "#fff" : team.bg, color: on ? team.bg : "#fff" }}>
          {on ? "✓" : n}
        </span>
        <span className="text-xl font-extrabold text-white">
          Screen {n} · {team.name}
          <span className="ml-2 font-semibold" style={{ color: on ? "#fff" : team.hi }}>{on ? "in" : "waiting"}</span>
        </span>
      </div>
    );
  };

  return (
    <div className="relative h-screen w-full overflow-hidden bg-immersive flex flex-col items-center justify-center gap-5 p-5 text-center">
      {session?.id && origin && me.isStaff && (
        <a
          href={`/remote/${session.id}`}
          target="_blank"
          rel="noopener"
          className="absolute right-4 top-4 flex items-center gap-2 rounded-2xl p-2 no-underline"
          style={{ background: "rgba(2,24,65,0.86)" }}
          title="Scan with your phone to drive the lesson"
        >
          <span className="bg-white rounded-lg p-1"><QRCodeSVG value={`${origin}/remote/${session.id}`} size={64} /></span>
          <span className="text-left text-xs font-bold leading-tight text-white">Your phone<br />remote</span>
        </a>
      )}
      <div className="flex flex-col items-center gap-4 rounded-[36px] px-10 py-7" style={{ background: "rgba(2,24,65,0.86)" }}>
        {lessonMeta?.title && <div className="text-lg" style={{ color: BRAND.blueHi }}>{lessonMeta.title}</div>}
        <div className="text-2xl md:text-4xl font-extrabold text-white">
          Touch screens: join at <span style={{ color: BRAND.amber }}>{joinHost}/join</span>
        </div>
        {roomCode ? (
          <div className="flex items-center gap-6">
            <div className="font-extrabold tabular-nums leading-none" style={{ color: BRAND.amber, fontSize: "min(13vw, 15vh)", letterSpacing: "0.08em" }}>
              {roomCode}
            </div>
            {origin && (
              <div className="bg-white rounded-2xl p-2 shrink-0">
                <QRCodeSVG value={`${origin}/join?code=${roomCode}`} size={150} />
              </div>
            )}
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-center gap-14">
            {([1, 2] as const).map((n) => (
              <div key={n}>
                <div className="text-sm font-bold uppercase tracking-[0.2em]" style={{ color: (n === 1 ? TEAM_TONES.blue : TEAM_TONES.red).hi }}>Screen {n}</div>
                <div className="font-extrabold tabular-nums leading-none" style={{ color: BRAND.amber, fontSize: "min(7vw, 10vh)" }}>
                  {(n === 1 ? session?.screen1_code : session?.screen2_code) ?? "······"}
                </div>
              </div>
            ))}
          </div>
        )}
        {roomCode && <div className="text-lg font-semibold" style={{ color: BRAND.blueHi }}>The first screen in is Screen 1 (Blue), the second Screen 2 (Red).</div>}
        <div className="flex flex-wrap justify-center gap-3">
          {screenChip(1, !!session?.screen1_connected)}
          {screenChip(2, !!session?.screen2_connected)}
        </div>
      </div>

      {/* Step 13: timeout banner or normal launch button */}
      <div className="flex flex-col items-center gap-3">
        {dayStart && (
          <div className="flex flex-col items-center gap-2 rounded-2xl px-6 py-3 text-white" style={{ background: "rgba(2,24,65,0.86)" }}>
            <div className="text-base">
              <span className="font-extrabold" style={{ color: BRAND.amber }}>Day planned · </span>
              {dayStart.title ?? "The first lesson"} starts by itself at {fmtTime(dayStart.at)}.
            </div>
            <button type="button" onClick={enterFullscreen} className="rounded-full border-2 border-white/60 px-4 py-1.5 text-sm font-bold">
              ⛶ Go fullscreen now (before you leave)
            </button>
          </div>
        )}
        {countdownDone && !session?.screen2_connected ? (
          // ── Screen 2 timeout ──
          <div className="flex flex-col items-center gap-3 rounded-[28px] px-8 py-5" style={{ background: "rgba(2,24,65,0.86)" }}>
            <div className="text-2xl font-extrabold" style={{ color: TEAM_TONES.red.hi }}>Screen 2 hasn't joined</div>
            <div className="flex items-center justify-center gap-3">
              <button type="button" onClick={keepWaiting} className="rounded-full border-2 border-white/70 px-7 py-3 text-lg font-extrabold text-white">
                Keep waiting
              </button>
              <button type="button" onClick={startOneScreen} disabled={!session?.screen1_connected}
                className="rounded-full px-7 py-3 text-lg font-extrabold disabled:opacity-35" style={{ background: BRAND.amber, color: BRAND.navy }}>
                Start with one screen
              </button>
            </div>
          </div>
        ) : (
          // ── Launch ──
          <>
            <button type="button" onClick={launch} disabled={!bothConnected}
              className="rounded-full px-14 py-5 text-3xl font-extrabold transition-all active:scale-[0.97] disabled:opacity-40"
              style={{ background: bothConnected ? BRAND.orange : BRAND.navy3, color: "#fff" }}>
              {bothConnected ? "▶ Start the lesson" : "Waiting for both screens…"}
            </button>
            {!session?.screen2_connected && !countdownDone && session?.status === "waiting" && (
              <div className="rounded-full px-4 py-1 text-sm font-semibold text-white" style={{ background: "rgba(2,24,65,0.86)" }}>
                One screen only? That option opens in {countdownSecs}s
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

function FullscreenPrompt({ onClick }: { onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="fixed top-4 right-4 z-[100] bg-[color:var(--cyan)] text-black px-5 py-3 rounded-full font-bold uppercase tracking-widest text-xs shadow-2xl hover:scale-105 transition-transform animate-pulse"
    >
      ⛶ Click to go fullscreen
    </button>
  );
}

