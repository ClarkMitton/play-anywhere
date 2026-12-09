// A learner's lesson on a tablet — /play
//
// Follows the class the tablet joined on /join. Two ways of hearing about a
// new slide, so a dropped connection never leaves a tablet behind:
//   - the Host broadcasts each slide on the session's channel (instant);
//   - a small poll of play_rev, every 10 s while the channel is up and every
//     3 s while it is not, with a random delay so 40 tablets do not ask at once.
// Tablets never write to the session row and never use postgres_changes.

import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { db } from "@/lib/account";
import { fetchSessionRev } from "@/lib/sessionSync";
import { SlotRenderer, type SlotContent } from "@/components/SlotRenderer";
import { offScreen } from "@/lib/hostAnswers";
import { OffScreenBanner } from "@/components/OffScreenBanner";
import { TablePhotoButton } from "@/components/TablePhoto";
import {
  engineTooOld,
  iconFor,
  readPairRole,
  savePairRole,
  readToken,
  saveToken,
  TabletContext,
  type JoinToken,
  type Me,
  type PairRole,
} from "@/lib/tablet";
import { ROOM_ONLY_TYPES } from "@/lib/tabletCheck";
import { ConfidenceStart, isLobbyGame, readLocalConf, type Lobby } from "@/components/LobbyGames";
import { sendConfidence, useConfidence } from "@/components/TabletScreens";
import { ChoosePartner, Centre, EndCheck, endCheckKey, Finished, GroupBanner, TabletStage, Thanks, WaitingRoom } from "@/components/TabletScreens";

export const Route = createFileRoute("/play")({
  head: () => ({ meta: [{ title: "My lesson · SCREEN'D" }] }),
  component: PlayPage,
});

type PlayState = {
  session_id: string;
  rev: number;
  status: "waiting" | "active" | "ended";
  current_slot_index: number;
  screen1: SlotContent | null;
  screen2: SlotContent | null;
  host_type: string | null;
  grouping: "everyone" | "teams" | "pairs";
  input_paused: boolean;
  end_check?: boolean;
  lobby_taps?: number;
  /** The waiting-room game the tutor chose, and what this learner did there (script 09). */
  lobby_game?: string | null;
  lobby_round?: number;
  lobby?: Lobby | null;
  lesson_title?: string | null;
  names_mode?: "choose" | "auto" | null;
  me: Me;
};

/** Activities that need the room's two touch screens (see lib/tabletCheck.ts). */
const ROOM_ONLY = ROOM_ONLY_TYPES;

const jitter = () => Math.random() * 2000;

function PlayPage() {
  const [token, setToken] = useState<JoinToken | null>(null);
  const [state, setState] = useState<PlayState | null>(null);
  const [gone, setGone] = useState<"removed" | "ended" | null>(null);
  const [tooOld, setTooOld] = useState(false);
  const [endCheckDone, setEndCheckDone] = useState(false);
  const [realtime, setRealtime] = useState(true);
  // Pairs: "1" or "2", chosen on the tablet (lib/tablet.ts readPairRole), and
  // whether the chooser is open again after pressing Change.
  const [pairRole, setPairRole] = useState<PairRole | null>(null);
  const [choosing, setChoosing] = useState(false);
  // Confidence given on this tablet (asked before any game, or first thing for a late joiner).
  const [conf, setConf] = useState<number | null>(null);
  const answerConf = useConfidence(token?.secret ?? "", token?.session_id, setConf);
  const revRef = useRef(-1);
  const liveRef = useRef(false);

  const apply = useCallback((s: PlayState) => {
    revRef.current = s.rev;
    setState(s);
    if (s.me?.removed) {
      saveToken(null);
      setGone("removed");
    } else if (s.status === "ended") {
      saveToken(null);
      setGone("ended");
    }
  }, []);

  const load = useCallback(
    async (secret: string) => {
      const { data, error } = await db().rpc("play_state", { p_secret: secret });
      if (error) return; // offline: the poll tries again
      const s = data as (PlayState & { error?: string }) | null;
      if (!s || s.error) {
        saveToken(null);
        window.location.replace("/join");
        return;
      }
      apply(s);
    },
    [apply],
  );

  useEffect(() => {
    if (engineTooOld()) return setTooOld(true);
    const t = readToken();
    if (!t) {
      window.location.replace("/join");
      return;
    }
    setToken(t);
    void load(t.secret);
  }, [load]);

  // Live slide changes from the Host, plus the safety-net poll.
  useEffect(() => {
    if (!token) return;
    let stopped = false;
    let timer: number | undefined;
    let ch: ReturnType<typeof supabase.channel> | null = null;

    (async () => {
      const { data: settings } = await db().from("app_settings").select("tablet_realtime_enabled").maybeSingle();
      if (stopped) return;
      if (settings?.tablet_realtime_enabled === false) return setRealtime(false);
      ch = supabase.channel(`session:${token.session_id}`, { config: { broadcast: { self: false } } });
      ch.on("broadcast", { event: "slide" }, ({ payload }) => {
        const p = payload as Omit<PlayState, "me">;
        if (typeof p?.rev !== "number" || p.rev <= revRef.current) return;
        setState((prev) => {
          if (!prev) return prev;
          const next = { ...prev, ...p };
          revRef.current = next.rev;
          if (next.status === "ended") {
            saveToken(null);
            setGone("ended");
          }
          return next;
        });
      });
      ch.subscribe((status) => {
        liveRef.current = status === "SUBSCRIBED";
        if (liveRef.current) void load(token.secret); // catch up after a (re)connect
      });
    })();

    const tick = async () => {
      if (stopped) return;
      const r = await fetchSessionRev(token.session_id);
      if (r === "unavailable" || (r && r.rev !== revRef.current)) await load(token.secret);
      timer = window.setTimeout(tick, (liveRef.current ? 10_000 : 3_000) + jitter());
    };
    timer = window.setTimeout(tick, 3_000 + jitter());

    const onWake = () => {
      if (document.visibilityState === "visible") void load(token.secret);
    };
    document.addEventListener("visibilitychange", onWake);

    return () => {
      stopped = true;
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", onWake);
      if (ch) void supabase.removeChannel(ch);
    };
  }, [token, load]);

  useEffect(() => {
    if (token) {
      setPairRole(readPairRole(token.session_id));
      setConf(readLocalConf(token.session_id));
    }
  }, [token]);
  const myConf = conf ?? state?.lobby?.conf ?? null;
  // Answered on this tablet but not in the database (an earlier send was lost):
  // send it again, once per page load, so the tutor's count catches up.
  const confHealed = useRef(false);
  useEffect(() => {
    if (confHealed.current || !token || !state || state.status === "ended") return;
    confHealed.current = true;
    const local = readLocalConf(token.session_id);
    if (local !== null && state.lobby?.conf !== local) void sendConfidence(token.secret, local);
  }, [token, state]);
  const choosePair = (r: PairRole) => {
    if (token) savePairRole(token.session_id, r);
    setPairRole(r);
    setChoosing(false);
  };

  if (tooOld)
    return (
      <Centre>
        <h1 className="text-4xl font-extrabold text-glow">This tablet needs updating</h1>
        <p className="text-xl text-muted-foreground mt-4">Tell your tutor.</p>
      </Centre>
    );

  if (gone === "removed")
    return (
      <Centre>
        <h1 className="text-4xl font-extrabold text-glow">Ask your tutor</h1>
      </Centre>
    );

  if (gone === "ended") return <Finished me={state?.me ?? null} />;

  if (!token || !state) return <Centre>Joining…</Centre>;

  if (state.status === "waiting")
    return (
      <TabletStage>
      <WaitingRoom
        lessonTitle={state.lesson_title}
        me={state.me}
        namesMode={state.names_mode}
        secret={token.secret}
        initialTaps={state.lobby_taps ?? 0}
        onRenamed={(name) => setState({ ...state, me: { ...state.me, name } })}
        sessionId={state.session_id}
        game={isLobbyGame(state.lobby_game) ? state.lobby_game : "star"}
        lobby={state.lobby}
        round={state.lobby_round ?? 0}
      />
      </TabletStage>
    );

  // The tutor has opened the two end-of-class questions.
  if (state.end_check) {
    let done = endCheckDone;
    try { done = done || localStorage.getItem(endCheckKey(state.session_id)) === "1"; } catch { /* fine */ }
    return (
      <TabletStage>
        {done ? (
          <Thanks me={state.me} />
        ) : (
          <EndCheck me={state.me} secret={token.secret} sessionId={state.session_id} onDone={() => setEndCheckDone(true)}
            askConfidence={myConf !== null} topic={state.lesson_title} />
        )}
      </TabletStage>
    );
  }

  // A learner who joined after Start gives their confidence first (one tap).
  if (myConf === null)
    return (
      <TabletStage>
        <div className="h-full bg-immersive bg-grid">
          <ConfidenceStart topic={state.lesson_title} onAnswer={answerConf} />
        </div>
      </TabletStage>
    );

  // Which side of the slide this tablet shows: Blue team and Partner 1 see the
  // Screen 1 box, Red team and Partner 2 the Screen 2 box, everyone else Screen 1.
  const side: "screen1" | "screen2" =
    (state.grouping === "teams" && state.me.team === "red") || (state.grouping === "pairs" && pairRole === "2")
      ? "screen2"
      : "screen1";
  const content = (side === "screen2" ? state.screen2 : state.screen1) ?? ({ type: "waiting" } as SlotContent);
  const type = (content as { type?: string }).type ?? "waiting";
  // The buzzer needs realtime; with it switched off it runs at the front only.
  const buzzer = type === "quiz_buzzer" || state.host_type === "quiz_buzzer";
  const roomOnly = ROOM_ONLY.has(type) || ROOM_ONLY.has(state.host_type ?? "") || (buzzer && !realtime);
  // Paper or talk: say so in big letters, so nobody waits for the tablet to do something.
  const away = roomOnly ? null : offScreen({ host: { type: state.host_type ?? undefined }, screen1: content });
  const banner: "teams" | "pairs" | null =
    roomOnly ? null : state.grouping === "pairs" ? "pairs" : state.grouping === "teams" || buzzer ? "teams" : null;

  // Pairs: choose 1 or 2 first (once per class, or again after Change).
  if (banner === "pairs" && (!pairRole || choosing))
    return (
      <TabletStage>
        <ChoosePartner current={pairRole} onChoose={choosePair} />
      </TabletStage>
    );

  return (
    <TabletContext.Provider value={{ secret: token.secret, me: state.me, inputPaused: state.input_paused, realtime }}>
      <TabletStage>
        <div className="h-full flex flex-col">
          {banner && <GroupBanner kind={banner} me={state.me} role={pairRole} onChange={() => setChoosing(true)} />}
          <div className="flex-1 min-h-0 relative">
            {roomOnly ? (
              <Centre>
                <div className="text-6xl mb-4">👀</div>
                <h1 className="text-3xl font-extrabold text-glow">Your tutor is running this one at the front</h1>
                <p className="text-lg text-muted-foreground mt-3">Work it out with the people next to you.</p>
              </Centre>
            ) : (
              <SlotRenderer key={state.current_slot_index} content={content} screen={side} sessionId={state.session_id} />
            )}
            {away && <OffScreenBanner kind={away} learner />}
            {/* Paper: one tablet per table can photograph the table's work for the big screen. */}
            {away === "paper" && <TablePhotoButton key={state.current_slot_index} sessionId={state.session_id} stepIndex={state.current_slot_index} />}
          </div>
        </div>
        {/* The learner's name, unless the step is a page of ours that needs the whole screen (it has its own controls at the bottom). */}
        {type !== "embed" && (
          <div className="fixed bottom-2 left-2 z-40 rounded-full bg-black/60 text-white text-sm px-3 py-1 pointer-events-none">
            {iconFor(state.me.icon)} {state.me.name}
          </div>
        )}
        {state.input_paused && (
          <div className="fixed top-2 left-1/2 -translate-x-1/2 z-40 rounded-full bg-[color:var(--orange)] text-black text-sm font-bold px-4 py-1">
            Sending is paused
          </div>
        )}
      </TabletStage>
    </TabletContext.Provider>
  );
}
