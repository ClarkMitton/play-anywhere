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
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  engineTooOld,
  iconFor,
  readToken,
  saveToken,
  TabletContext,
  type JoinToken,
  type Me,
} from "@/lib/tablet";
import { checkProfanity, PROFANITY_MESSAGE } from "@/lib/profanity";

export const Route = createFileRoute("/play")({
  head: () => ({ meta: [{ title: "My lesson · Digital Learning Portal" }] }),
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
  lesson_title?: string | null;
  names_mode?: "choose" | "auto" | null;
  me: Me;
};

/** Activities that need the room's two touch screens; tablets support them in a later step. */
const ROOM_ONLY = new Set(["quiz_buzzer", "rotation_timer", "hazard_hotspots", "spot_difference", "questions_answers"]);

const jitter = () => Math.random() * 2000;

function PlayPage() {
  const [token, setToken] = useState<JoinToken | null>(null);
  const [state, setState] = useState<PlayState | null>(null);
  const [gone, setGone] = useState<"removed" | "ended" | null>(null);
  const [tooOld, setTooOld] = useState(false);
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
      if (stopped || settings?.tablet_realtime_enabled === false) return;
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

  if (gone === "ended")
    return (
      <Centre>
        <div className="text-7xl mb-4">{state ? iconFor(state.me.icon) : "⭐"}</div>
        <h1 className="text-4xl font-extrabold text-glow">Lesson finished</h1>
        <p className="text-xl text-muted-foreground mt-4">Well done{state ? `, ${state.me.name}` : ""}!</p>
        <Button className="mt-10 h-14 px-8 text-lg" onClick={() => window.location.replace("/join")}>
          Join another class
        </Button>
      </Centre>
    );

  if (!token || !state) return <Centre>Joining…</Centre>;

  if (state.status === "waiting") return <Lobby state={state} secret={token.secret} onRenamed={(name) => setState({ ...state, me: { ...state.me, name } })} />;

  // Which side of the slide this tablet shows. Teams and pairs come later;
  // until then every tablet shows the Screen 1 side.
  const side: "screen1" | "screen2" =
    (state.grouping === "teams" && state.me.team === "red") || (state.grouping === "pairs" && state.me.pair_role === "b")
      ? "screen2"
      : "screen1";
  const content = (side === "screen2" ? state.screen2 : state.screen1) ?? ({ type: "waiting" } as SlotContent);
  const type = (content as { type?: string }).type ?? "waiting";
  const roomOnly = ROOM_ONLY.has(type) || ROOM_ONLY.has(state.host_type ?? "");

  return (
    <TabletContext.Provider value={{ secret: token.secret, me: state.me, inputPaused: state.input_paused }}>
      <div className="relative min-h-screen">
        {roomOnly ? (
          <Centre>
            <div className="text-6xl mb-4">👀</div>
            <h1 className="text-3xl font-extrabold text-glow">Your tutor is running this one at the front</h1>
            <p className="text-lg text-muted-foreground mt-3">Work it out with the people next to you.</p>
          </Centre>
        ) : (
          <SlotRenderer key={state.current_slot_index} content={content} screen={side} sessionId={state.session_id} />
        )}
        <div className="fixed bottom-2 left-2 z-40 rounded-full bg-black/60 text-white text-sm px-3 py-1 pointer-events-none">
          {iconFor(state.me.icon)} {state.me.name}
        </div>
        {state.input_paused && (
          <div className="fixed top-2 left-1/2 -translate-x-1/2 z-40 rounded-full bg-[color:var(--orange)] text-black text-sm font-bold px-4 py-1">
            Sending is paused
          </div>
        )}
      </div>
    </TabletContext.Provider>
  );
}

function Lobby({ state, secret, onRenamed }: { state: PlayState; secret: string; onRenamed: (name: string) => void }) {
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const save = async () => {
    const n = name.trim();
    if (!n) return;
    if (!checkProfanity(n).ok) return setError(PROFANITY_MESSAGE);
    setBusy(true);
    const { data } = await db().rpc("rename_participant", { p_secret: secret, p_name: n });
    setBusy(false);
    const r = data as { name?: string; error?: string } | null;
    if (r?.name) {
      onRenamed(r.name);
      setEditing(false);
      setError(null);
    } else
      setError(
        r?.error === "blocked"
          ? PROFANITY_MESSAGE
          : r?.error === "auto_only"
            ? "Your tutor has turned off changing names."
            : "Use letters only.",
      );
  };

  return (
    <Centre>
      <div className="text-xs uppercase tracking-[0.4em] text-[color:var(--cyan)] mb-4">{state.lesson_title ?? "You're in"}</div>
      <div className="text-8xl mb-2">{iconFor(state.me.icon)}</div>
      <div className="text-lg text-muted-foreground">You are</div>
      <h1 className="text-5xl font-extrabold text-glow mb-6">{state.me.name}</h1>
      {editing ? (
        <div className="space-y-3 max-w-xs mx-auto">
          <Input
            autoFocus
            maxLength={20}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Your first name"
            className="h-14 text-2xl text-center"
          />
          {error && <p className="text-[color:var(--orange)]">{error}</p>}
          <div className="flex gap-3 justify-center">
            <Button variant="outline" onClick={() => setEditing(false)}>
              Keep {state.me.name}
            </Button>
            <Button disabled={busy || !name.trim()} onClick={() => void save()}>
              Save
            </Button>
          </div>
        </div>
      ) : (
        state.names_mode !== "auto" && (
          <Button variant="outline" className="h-12 px-6" onClick={() => setEditing(true)}>
            Use my first name instead
          </Button>
        )
      )}
      <p className="mt-10 text-xl">Waiting for your tutor to start…</p>
      <p className="mt-6 text-sm text-muted-foreground">Your tutor can see who sends what.</p>
    </Centre>
  );
}

function Centre({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-immersive bg-grid flex items-center justify-center p-6 text-center">
      <div className="w-full max-w-lg">{children}</div>
    </div>
  );
}
