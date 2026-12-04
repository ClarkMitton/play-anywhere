// The screens a learner sees on a tablet or phone around the lesson itself:
// the waiting room (with a tap game), the two end-of-class questions, and the
// "lesson finished" screen. All are sized to the visible screen (dvh, vmin) so
// nothing scrolls, in portrait or landscape, on a phone or a tablet.

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { db } from "@/lib/account";
import { checkProfanity, PROFANITY_MESSAGE } from "@/lib/profanity";
import { iconFor, sendMessage, submitResponse, TEAM, type Me, type PairRole } from "@/lib/tablet";
import { ArcadeGame, CONF_FACES, ConfidenceStart, confKey, readLocalConf, ThisOrThatGame, type Lobby, type LobbyGame } from "@/components/LobbyGames";

/** Holds a lesson slide on a learner's screen, fitted to the visible area (styles.css .tablet-fit). */
export function TabletStage({ children }: { children: ReactNode }) {
  // A phone held sideways is under 480 px high: too short for most activities
  // to fit without scrolling, so ask for it upright. Tablets are never this short.
  const [short, setShort] = useState(false);
  useEffect(() => {
    const check = () => setShort(window.innerHeight < 480 && window.innerWidth > window.innerHeight);
    check();
    window.addEventListener("resize", check);
    return () => window.removeEventListener("resize", check);
  }, []);
  return (
    <div className="tablet-fit">
      {children}
      {short && (
        <div className="fixed inset-0 z-[60] bg-immersive bg-grid flex flex-col items-center justify-center gap-2 text-center p-4">
          <div className="text-5xl">📱</div>
          <div className="text-2xl font-extrabold text-glow">Turn your phone upright</div>
          <div className="text-muted-foreground">It fits better that way.</div>
        </div>
      )}
    </div>
  );
}

/** A full-screen, no-scroll, centred stage on the room's dark grid. */
export function Centre({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <div className={`h-dvh w-full overflow-hidden bg-immersive bg-grid flex items-center justify-center p-4 text-center ${className}`}>
      <div className="w-full max-w-xl max-h-full">{children}</div>
    </div>
  );
}

// ── Waiting room ───────────────────────────────────────────────────────────

const TAP_REPORT_MS = 4000;

/**
 * Before the lesson starts: who you are, a way to change your name, and a tap
 * game. Each tablet counts its own taps and tells the database every few
 * seconds (send_lobby_taps); the Host shows the top few on the big screen.
 */
export function WaitingRoom({
  lessonTitle,
  me,
  namesMode,
  secret,
  initialTaps = 0,
  onRenamed,
  sessionId,
  game = "star",
  lobby,
  round = 0,
}: {
  lessonTitle?: string | null;
  me: Me;
  namesMode?: "choose" | "auto" | null;
  secret: string;
  initialTaps?: number;
  onRenamed: (name: string) => void;
  sessionId?: string;
  /** The game the tutor chose on the Host (components/LobbyGames.tsx). */
  game?: LobbyGame;
  lobby?: Lobby | null;
  /** Goes up when the tutor resets the scores: games start again from nothing. */
  round?: number;
}) {
  // Confidence comes first and cannot be skipped (it is asked again at End).
  const [conf, setConf] = useState<number | null>(() => lobby?.conf ?? (sessionId ? readLocalConf(sessionId) : null));
  const answerConf = useConfidence(secret, sessionId, setConf);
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
    <div className="h-dvh w-full overflow-hidden bg-immersive bg-grid flex flex-col landscape:flex-row gap-3 p-4 text-center">
      {!conf ? (
        // Until the confidence question is answered the question is the whole job:
        // who you are is one quiet line.
        <div className="shrink-0 landscape:w-1/5 flex landscape:flex-col items-center justify-center gap-2 text-[clamp(1rem,2.6vmin,1.4rem)] font-bold">
          <span className="leading-none" style={{ fontSize: "clamp(1.8rem, 6vmin, 3rem)" }}>{iconFor(me.icon)}</span>
          <span>{me.name}</span>
        </div>
      ) : (
      <div className="flex flex-col items-center justify-center landscape:w-2/5 shrink-0 gap-1">
        <div className="text-[clamp(0.6rem,1.6vmin,0.8rem)] uppercase tracking-[0.35em] text-[color:var(--cyan)] truncate max-w-full">
          {lessonTitle ?? "You're in"}
        </div>
        <div className="leading-none" style={{ fontSize: "clamp(3rem, 14vmin, 7rem)" }}>{iconFor(me.icon)}</div>
        <div className="text-[clamp(0.8rem,2vmin,1rem)] text-muted-foreground">You are</div>
        <h1 className="font-extrabold text-glow leading-tight" style={{ fontSize: "clamp(1.6rem, 6.5vmin, 3.2rem)" }}>{me.name}</h1>
        {editing ? (
          <div className="space-y-2 w-full max-w-xs mt-1">
            <Input autoFocus maxLength={20} value={name} onChange={(e) => setName(e.target.value)} placeholder="Your first name" className="h-12 text-xl text-center" />
            {error && <p className="text-[color:var(--orange)] text-sm">{error}</p>}
            <div className="flex gap-2 justify-center">
              <Button variant="outline" onClick={() => setEditing(false)}>Keep {me.name.split(" ")[0]}</Button>
              <Button disabled={busy || !name.trim()} onClick={() => void save()}>Save</Button>
            </div>
          </div>
        ) : (
          namesMode !== "auto" && (
            <button type="button" className="mt-1 min-h-11 px-3 text-sm underline text-muted-foreground" onClick={() => setEditing(true)}>
              Use my first name instead
            </button>
          )
        )}
      </div>
      )}
      <div className="flex-1 min-h-0 min-w-0 flex flex-col gap-2">
      {!conf ? (
        <div className="relative flex-1 min-h-0 min-w-0 rounded-3xl border-2 border-[color:var(--cyan)]/50 bg-[#0b1020]/95 overflow-hidden">
          <ConfidenceStart topic={lessonTitle} onAnswer={answerConf} />
        </div>
      ) : game === "none" ? (
        <div className="flex-1 min-h-0 min-w-0 rounded-3xl border-2 border-[color:var(--cyan)]/30 bg-[#0b1020]/95 flex flex-col items-center justify-center text-center p-4 gap-2">
          <div className="text-[clamp(40px,12vmin,100px)] leading-none">✅</div>
          <div className="font-extrabold text-[clamp(20px,4.6vmin,40px)]">You're in</div>
          <div className="text-muted-foreground text-[clamp(14px,2.8vmin,24px)]">Your tutor will start soon.</div>
        </div>
      ) : game === "tot" ? (
        <ThisOrThatGame key={round} secret={secret} lobby={round ? undefined : (lobby ?? undefined)} />
      ) : game === "snake" || game === "dino" || game === "flappy" ? (
        <ArcadeGame key={`${game}-${round}`} game={game} secret={secret} lobby={round ? undefined : (lobby ?? undefined)} />
      ) : (
        <TapGame key={round} secret={secret} initial={round ? 0 : initialTaps} />
      )}
      {conf && (
        <p className="shrink-0 text-[clamp(0.8rem,2vmin,1.05rem)] text-muted-foreground">
          The lesson starts when your tutor presses Start.
        </p>
      )}
      </div>
    </div>
  );
}

/** Records a confidence answer: on this tablet at once (so it is never asked twice) and in the database. */
export function useConfidence(secret: string, sessionId: string | undefined, onSet: (n: number) => void) {
  return (n: number) => {
    try {
      if (sessionId) localStorage.setItem(confKey(sessionId), String(n));
    } catch {
      /* fine */
    }
    onSet(n);
    void sendConfidence(secret, n);
  };
}

/**
 * Sends a confidence answer until the database takes it. The tablet moves on at
 * once, so a lost send (wifi blip, or "wait" because another lobby write was
 * under 500 ms ago) would otherwise never reach the tutor's count. Gives up on a
 * final refusal (session ended, tablet removed) or after about a minute.
 */
export async function sendConfidence(secret: string, n: number, tries = 0): Promise<void> {
  if (!secret) return;
  const { data, error } = await db().rpc("send_lobby", { p_secret: secret, p_patch: { conf: n } });
  if (!error && data !== "wait") return; // "ok", or refused for good
  if (tries >= 8) return;
  await new Promise((r) => window.setTimeout(r, 1000 + tries * 1000));
  return sendConfidence(secret, n, tries + 1);
}

function TapGame({ secret, initial }: { secret: string; initial: number }) {
  const [taps, setTaps] = useState(initial);
  const [pos, setPos] = useState({ x: 50, y: 50 });
  const sent = useRef(initial);
  const tapsRef = useRef(initial);

  useEffect(() => {
    const id = window.setInterval(async () => {
      if (tapsRef.current === sent.current) return;
      const { data, error } = await db().rpc("send_lobby_taps", { p_secret: secret, p_total: tapsRef.current });
      if (!error && typeof data === "number") sent.current = data;
    }, TAP_REPORT_MS);
    return () => window.clearInterval(id);
  }, [secret]);

  const hit = () => {
    tapsRef.current += 1;
    setTaps(tapsRef.current);
    // Jump somewhere new, away from where it just was.
    setPos((p) => {
      let x = p.x;
      let y = p.y;
      for (let i = 0; i < 5 && Math.hypot(x - p.x, y - p.y) < 25; i++) {
        x = 12 + Math.random() * 76;
        y = 14 + Math.random() * 72;
      }
      return { x, y };
    });
  };

  return (
    <div className="relative flex-1 min-h-0 min-w-0 rounded-3xl border-2 border-[color:var(--cyan)]/30 bg-card/30 overflow-hidden touch-none select-none">
      <div className="absolute top-3 inset-x-0 text-center pointer-events-none">
        <div className="text-[clamp(0.9rem,2.4vmin,1.2rem)] font-bold">Tap the star while you wait</div>
        <div className="text-[clamp(1.4rem,4.5vmin,2.4rem)] font-extrabold tabular-nums text-[color:var(--orange)]">{taps}</div>
      </div>
      <button
        type="button"
        aria-label="Tap the star"
        onPointerDown={hit}
        className="absolute -translate-x-1/2 -translate-y-1/2 leading-none transition-all duration-150 ease-out active:scale-90"
        style={{ left: `${pos.x}%`, top: `${pos.y}%`, fontSize: "clamp(3.5rem, 13vmin, 6.5rem)", padding: "0.4rem" }}
      >
        ⭐
      </button>
      <div className="absolute bottom-2 inset-x-0 text-center text-[clamp(0.7rem,1.8vmin,0.9rem)] text-muted-foreground pointer-events-none">
        Your tutor can see who sends what
      </div>
    </div>
  );
}

// ── After an answer, on a tablet ───────────────────────────────────────────

/** "Your answer is in", with a way to change it (the Host counts each tablet's latest answer). */
export function TabletThanks({ detail, onChange }: { detail?: string; onChange?: () => void }) {
  return (
    <Centre>
      <div className="leading-none text-[color:var(--success)]" style={{ fontSize: "clamp(3rem, 14vmin, 6rem)" }}>✓</div>
      <h1 className="font-extrabold text-glow mt-2" style={{ fontSize: "clamp(1.8rem, 7vmin, 3.4rem)" }}>Thank you!</h1>
      {detail && <p className="mt-2 text-muted-foreground" style={{ fontSize: "clamp(1rem, 3vmin, 1.5rem)" }}>{detail}</p>}
      <div className="mt-5 flex gap-2 justify-center">
        <span className="w-2 h-2 rounded-full bg-[color:var(--cyan)] animate-pulse" />
        <span className="w-2 h-2 rounded-full bg-[color:var(--cyan)] animate-pulse [animation-delay:200ms]" />
        <span className="w-2 h-2 rounded-full bg-[color:var(--cyan)] animate-pulse [animation-delay:400ms]" />
      </div>
      <p className="mt-3 text-muted-foreground" style={{ fontSize: "clamp(0.8rem, 2vmin, 1rem)" }}>Waiting for your tutor</p>
      {onChange && (
        <button type="button" onClick={onChange} className="mt-4 text-sm underline text-muted-foreground">Change my answer</button>
      )}
    </Centre>
  );
}

// ── End of class: two quick questions ──────────────────────────────────────

const LEARNED = [
  { n: 1, face: "😕" },
  { n: 2, face: "🙂" },
  { n: 3, face: "😊" },
  { n: 4, face: "😄" },
  { n: 5, face: "🤩" },
];
const ENJOYED = [
  { n: 1, face: "😞", label: "Not great" },
  { n: 2, face: "😐", label: "OK" },
  { n: 3, face: "😀", label: "Great" },
];

export const endCheckKey = (sessionId: string) => `tablet:endcheck:${sessionId}`;

/** How much did you learn (1-5) and how was it (1-3). Kept in the session summary for impact reports. */
export function EndCheck({ me, secret, sessionId, onDone, askConfidence, topic }: {
  me: Me; secret: string; sessionId: string; onDone: () => void;
  /** The learner gave a confidence score in the waiting room: ask it again (distance travelled). */
  askConfidence?: boolean;
  topic?: string | null;
}) {
  const [learned, setLearned] = useState<number | null>(null);
  const [enjoyed, setEnjoyed] = useState<number | null>(null);
  const [confidence, setConfidence] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const send = async () => {
    if (!learned || !enjoyed || (askConfidence && !confidence)) return;
    setBusy(true);
    const r = await submitResponse({
      tablet: { secret, me, inputPaused: false },
      sessionId,
      screen: "screen1",
      type: "end_check",
      data: { learned, enjoyed, ...(askConfidence && confidence ? { confidence } : {}) },
    });
    setBusy(false);
    if (r === "ok" || r === "limit") {
      try { localStorage.setItem(endCheckKey(sessionId), "1"); } catch { /* fine */ }
      onDone();
    } else setError(sendMessage(r));
  };

  const big = "clamp(2rem, 9vmin, 4.2rem)";
  return (
    <Centre>
      <div className="flex flex-col gap-[3vmin] items-stretch" style={{ maxHeight: "100%" }}>
        <h1 className="font-extrabold text-glow leading-tight" style={{ fontSize: "clamp(1.3rem, 5vmin, 2.4rem)" }}>Before you go, {me.name.split(" ")[0]}</h1>
        <div>
          <div className="font-bold mb-2" style={{ fontSize: "clamp(1rem, 3vmin, 1.5rem)" }}>How much did you learn today?</div>
          <div className="flex justify-between gap-1">
            {LEARNED.map((o) => (
              <button key={o.n} type="button" onClick={() => setLearned(o.n)} aria-pressed={learned === o.n} aria-label={`${o.n} out of 5`}
                className={`flex-1 rounded-2xl border-2 py-2 leading-none transition-all active:scale-95 ${learned === o.n ? "border-[color:var(--cyan)] bg-[color:var(--cyan)]/20 scale-105" : "border-border bg-card/50"}`}
                >
                <div style={{ fontSize: big }}>{o.face}</div>
                <div className="font-bold mt-1" style={{ fontSize: "clamp(0.8rem, 2vmin, 1rem)" }}>{o.n}</div>
              </button>
            ))}
          </div>
          <div className="flex justify-between text-muted-foreground mt-1" style={{ fontSize: "clamp(0.75rem, 1.9vmin, 0.95rem)" }}>
            <span>1 = Not much</span><span>5 = A lot</span>
          </div>
        </div>
        <div>
          <div className="font-bold mb-2" style={{ fontSize: "clamp(1rem, 3vmin, 1.5rem)" }}>How was the session?</div>
          <div className="flex justify-between gap-2">
            {ENJOYED.map((o) => (
              <button key={o.n} type="button" onClick={() => setEnjoyed(o.n)} aria-pressed={enjoyed === o.n}
                className={`flex-1 rounded-2xl border-2 py-2 leading-none transition-all active:scale-95 ${enjoyed === o.n ? "border-[color:var(--cyan)] bg-[color:var(--cyan)]/20 scale-105" : "border-border bg-card/50"}`}>
                <div style={{ fontSize: big }}>{o.face}</div>
                <div className="mt-1 font-semibold" style={{ fontSize: "clamp(0.7rem, 1.8vmin, 0.9rem)" }}>{o.label}</div>
              </button>
            ))}
          </div>
        </div>
        {askConfidence && (
          <div>
            <div className="font-bold mb-2" style={{ fontSize: "clamp(1rem, 3vmin, 1.5rem)" }}>
              How confident do you feel now about {topic ? `“${topic}”` : "today's topic"}?
            </div>
            <div className="flex justify-between gap-1">
              {CONF_FACES.map((o) => (
                <button key={o.n} type="button" onClick={() => setConfidence(o.n)} aria-pressed={confidence === o.n} aria-label={o.label}
                  className={`flex-1 rounded-2xl border-2 py-2 leading-none transition-all active:scale-95 ${confidence === o.n ? "border-[color:var(--cyan)] bg-[color:var(--cyan)]/20 scale-105" : "border-border bg-card/50"}`}
                  >
                  <div style={{ fontSize: big }}>{o.face}</div>
                  <div className="font-bold mt-1" style={{ fontSize: "clamp(0.8rem, 2vmin, 1rem)" }}>{o.n}</div>
                </button>
              ))}
            </div>
            <div className="flex justify-between text-muted-foreground mt-1" style={{ fontSize: "clamp(0.75rem, 1.9vmin, 0.95rem)" }}>
              <span>1 = Not at all</span><span>5 = Very</span>
            </div>
          </div>
        )}
        {error && <p className="text-[color:var(--orange)]">{error}</p>}
        <Button disabled={!learned || !enjoyed || (askConfidence && !confidence) || busy} onClick={() => void send()} className="h-14 text-xl uppercase tracking-widest font-extrabold">
          {busy ? "Sending…" : "Send"}
        </Button>
        {(!learned || !enjoyed || (askConfidence && !confidence)) && (
          <p className="text-center text-muted-foreground" style={{ fontSize: "clamp(0.8rem, 2vmin, 1rem)" }}>
            Answer all {askConfidence ? 3 : 2} questions to send.
          </p>
        )}
        <button type="button" onClick={onDone} className="text-sm text-muted-foreground underline">Skip</button>
      </div>
    </Centre>
  );
}

export function Thanks({ me }: { me: Me }) {
  return (
    <Centre>
      <div style={{ fontSize: "clamp(4rem, 18vmin, 8rem)" }} className="leading-none">{iconFor(me.icon)}</div>
      <h1 className="font-extrabold text-glow mt-2" style={{ fontSize: "clamp(1.6rem, 6vmin, 3rem)" }}>Thank you!</h1>
      <p className="text-muted-foreground mt-2" style={{ fontSize: "clamp(1rem, 3vmin, 1.4rem)" }}>Your tutor will finish the session now.</p>
    </Centre>
  );
}

export function Finished({ me }: { me: Me | null }) {
  return (
    <Centre>
      <div style={{ fontSize: "clamp(4rem, 18vmin, 8rem)" }} className="leading-none">{me ? iconFor(me.icon) : "⭐"}</div>
      <h1 className="font-extrabold text-glow mt-2" style={{ fontSize: "clamp(1.8rem, 7vmin, 3.4rem)" }}>Lesson finished</h1>
      <p className="text-muted-foreground mt-2" style={{ fontSize: "clamp(1rem, 3vmin, 1.5rem)" }}>Well done{me ? `, ${me.name}` : ""}!</p>
      <Button className="mt-6 h-14 px-8 text-lg" onClick={() => window.location.replace("/join")}>Join another class</Button>
    </Centre>
  );
}

// ── Teams and pairs ──────────────────────────────────────────────────────

/** A thin strip above the slide: which team, or which partner (with a way to change it). */
export function GroupBanner({ kind, me, role, onChange }: {
  kind: "teams" | "pairs"; me: Me; role?: PairRole | null; onChange?: () => void;
}) {
  if (kind === "teams") {
    const t = TEAM[me.team];
    return (
      <div className="shrink-0 text-center font-extrabold text-white py-[1.2dvh] text-[clamp(14px,2.6vmin,24px)] tracking-wide"
        style={{ background: t.colour }}>
        You are on the {t.name}
      </div>
    );
  }
  return (
    <div className="shrink-0 flex items-center justify-center gap-3 py-[1vh] px-3 text-[clamp(14px,2.6vmin,24px)] font-extrabold bg-[color:var(--cyan)] text-black">
      <span>You are Partner {role ?? "?"}</span>
      {onChange && (
        <button type="button" onClick={onChange}
          className="rounded-full bg-black/80 text-white px-[2vmin] py-[0.6vmin] text-[clamp(12px,2vmin,18px)] font-bold">
          Change
        </button>
      )}
    </div>
  );
}

/**
 * Pair work: the learner and the person they sit with decide who is 1 and who
 * is 2, and each presses their number. Shown on the first Pairs slide and
 * whenever they press Change. Partner 1 and 2 see different things.
 */
export function ChoosePartner({ current, onChoose }: { current: PairRole | null; onChoose: (r: PairRole) => void }) {
  return (
    <Centre>
      <div className="text-[clamp(12px,2vmin,16px)] uppercase tracking-[0.4em] text-[color:var(--cyan)]">Pair work</div>
      <h1 className="text-[clamp(26px,5.5vmin,52px)] font-extrabold text-glow mt-2 leading-tight">
        Work with the person next to you
      </h1>
      <p className="text-[clamp(15px,2.8vmin,24px)] text-muted-foreground mt-[2dvh]">
        Decide who is 1 and who is 2. You will each see different things, so talk to each other.
      </p>
      <div className="mt-[4dvh] grid grid-cols-2 gap-[3vmin] max-w-[70vmin] mx-auto">
        {(["1", "2"] as const).map((r) => (
          <button key={r} type="button" onClick={() => onChoose(r)}
            className={`rounded-[4vmin] border-[0.8vmin] py-[4vmin] font-black transition-transform active:scale-95 ${
              current === r ? "bg-[color:var(--cyan)] text-black border-[color:var(--cyan)]" : "bg-[#0b1020] border-[color:var(--cyan)]/60 text-[color:var(--cyan)]"
            }`}>
            <div className="text-[clamp(14px,2.6vmin,22px)] font-bold">I'm</div>
            <div className="text-[clamp(56px,14vmin,140px)] leading-none">{r}</div>
          </button>
        ))}
      </div>
    </Centre>
  );
}
