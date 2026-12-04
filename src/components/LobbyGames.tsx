// The waiting room on a learner's tablet or phone, before the lesson starts.
//
// First, always: "How confident do you feel about today's topic?" (1-5). It
// cannot be skipped; the same question is asked again at End, so the impact
// report can show distance travelled. Then the game the tutor chose on the
// Host: tap the star, This or That, Snake, Dino jump or Flappy.
//
// Everything is sent through send_lobby (docs/sql/phase2/09-lobby-games-and-
// auto-end.sql): small numbers and picks only, never free text. The arcade
// games run on the device and only send a best score when a round ends, so they
// use almost no data.

import { useCallback, useEffect, useRef, useState } from "react";
import { db } from "@/lib/account";

export type LobbyGame = "star" | "tot" | "snake" | "dino" | "flappy" | "none";
export type Lobby = { conf?: number; tot?: Record<string, "a" | "b">; snake?: number; dino?: number; flappy?: number };

export const LOBBY_GAMES: { id: LobbyGame; icon: string; name: string; hint: string }[] = [
  { id: "star", icon: "⭐", name: "Tap the star", hint: "Everyone fills the class goal" },
  { id: "tot", icon: "🤔", name: "This or that", hint: "Quick picks, the room's split on screen" },
  { id: "snake", icon: "🐍", name: "Snake", hint: "Top scores on screen" },
  { id: "dino", icon: "🦖", name: "Dino jump", hint: "Jump the cactus; top scores on screen" },
  { id: "flappy", icon: "🐤", name: "Flappy", hint: "Fly through the gaps; top scores on screen" },
  { id: "none", icon: "⏸", name: "No game", hint: "Just the confidence question, then wait" },
];

export const isLobbyGame = (g: unknown): g is LobbyGame => LOBBY_GAMES.some((x) => x.id === g);

/** This or That: fun, neutral picks. The index is what is stored, so only add to the end. */
export const THIS_OR_THAT: [string, string][] = [
  ["🍕 Pizza", "🍔 Burger"],
  ["🐶 Dogs", "🐱 Cats"],
  ["☀️ Summer", "❄️ Winter"],
  ["🌅 Early bird", "🦉 Night owl"],
  ["🎬 Films", "📺 Series"],
  ["🏖️ Beach", "🏔️ Mountains"],
  ["🍫 Chocolate", "🍓 Sweets"],
  ["🎧 Music", "🎮 Games"],
  ["☕ Tea", "🧃 Juice"],
  ["🏙️ City", "🌳 Countryside"],
  ["📞 Call", "💬 Text"],
  ["🍝 Pasta", "🍛 Curry"],
];

export const CONF_FACES = [
  { n: 1, face: "😟", label: "Not at all" },
  { n: 2, face: "😕", label: "A little" },
  { n: 3, face: "😐", label: "Some" },
  { n: 4, face: "🙂", label: "Quite" },
  { n: 5, face: "😎", label: "Very" },
];

export const confKey = (sessionId: string) => `tablet:conf:${sessionId}`;
export function readLocalConf(sessionId: string): number | null {
  try {
    const v = Number(localStorage.getItem(confKey(sessionId)));
    return v >= 1 && v <= 5 ? v : null;
  } catch {
    return null;
  }
}

/** Sends lobby changes, merged and at most about once a second (the database refuses faster). */
export function useLobbySender(secret: string) {
  const pending = useRef<Lobby>({});
  const timer = useRef<number | null>(null);
  const flush = useCallback(async () => {
    timer.current = null;
    const patch = pending.current;
    if (!Object.keys(patch).length) return;
    pending.current = {};
    const { data, error } = await db().rpc("send_lobby", { p_secret: secret, p_patch: patch });
    // Too fast: put it back and try again shortly. Anything else: drop it quietly.
    if (!error && data === "wait") {
      pending.current = { ...patch, ...pending.current, tot: { ...(patch.tot ?? {}), ...(pending.current.tot ?? {}) } };
      timer.current = window.setTimeout(() => void flush(), 800);
    }
  }, [secret]);
  useEffect(() => () => { if (timer.current) window.clearTimeout(timer.current); }, []);
  return useCallback(
    (patch: Lobby) => {
      const cur = pending.current;
      pending.current = { ...cur, ...patch, ...(patch.tot || cur.tot ? { tot: { ...(cur.tot ?? {}), ...(patch.tot ?? {}) } } : {}) };
      if (!timer.current) timer.current = window.setTimeout(() => void flush(), 700);
    },
    [flush],
  );
}

// ── Confidence, before any game ─────────────────────────────────────────────

export function ConfidenceStart({ topic, onAnswer, again }: { topic?: string | null; onAnswer: (n: number) => void; again?: boolean }) {
  return (
    <div className="h-full w-full flex flex-col items-center justify-center gap-[3vmin] p-[3vmin] text-center">
      <div className="text-[clamp(12px,2vmin,16px)] uppercase tracking-[0.3em] text-[color:var(--cyan)]">{again ? "One more" : "Before we start"}</div>
      <h1 className="font-extrabold text-glow leading-tight text-[clamp(22px,5.4vmin,48px)] max-w-[90vmin]">
        How confident do you feel about {topic ? <>“{topic}”</> : "today's topic"}{again ? " now" : ""}?
      </h1>
      <div className="grid grid-cols-5 gap-[1.6vmin] w-full max-w-[110vmin]">
        {CONF_FACES.map((f) => (
          <button key={f.n} type="button" onClick={() => onAnswer(f.n)}
            className="rounded-[3vmin] border-2 border-[color:var(--cyan)]/50 bg-[#0b1020] py-[2.5vmin] active:scale-95 transition-transform">
            <div className="leading-none text-[clamp(34px,10vmin,96px)]">{f.face}</div>
            <div className="mt-[1vmin] font-bold text-[clamp(11px,2.2vmin,20px)]">{f.label}</div>
          </button>
        ))}
      </div>
      {!again && <p className="text-muted-foreground text-[clamp(12px,2.2vmin,18px)]">Then you can play while you wait.</p>}
    </div>
  );
}

// ── This or That ────────────────────────────────────────────────────────────

export function ThisOrThatGame({ secret, lobby }: { secret: string; lobby?: Lobby }) {
  const send = useLobbySender(secret);
  const [picks, setPicks] = useState<Record<string, "a" | "b">>(lobby?.tot ?? {});
  const i = THIS_OR_THAT.findIndex((_, k) => !picks[String(k)]);
  const pick = (side: "a" | "b") => {
    const k = String(i);
    setPicks((p) => ({ ...p, [k]: side }));
    send({ tot: { [k]: side } });
  };
  if (i === -1)
    return (
      <GameFrame title="This or that">
        <div className="h-full flex flex-col items-center justify-center text-center gap-2 p-4">
          <div className="text-[clamp(40px,12vmin,100px)]">🎉</div>
          <div className="font-extrabold text-[clamp(20px,4.6vmin,40px)]">All done!</div>
          <div className="text-muted-foreground text-[clamp(14px,2.8vmin,24px)]">See how the room picked on the big screen.</div>
          <button type="button" className="mt-2 underline text-muted-foreground" onClick={() => setPicks({})}>Change my picks</button>
        </div>
      </GameFrame>
    );
  const [a, b] = THIS_OR_THAT[i];
  return (
    <GameFrame title={`This or that · ${i + 1} of ${THIS_OR_THAT.length}`}>
      <div className="h-full grid grid-rows-[1fr_auto_1fr] landscape:grid-rows-1 landscape:grid-cols-[1fr_auto_1fr] gap-[2vmin] p-[2vmin]">
        <PickButton label={a} colour="#3b82f6" onPick={() => pick("a")} />
        <div className="self-center text-center font-extrabold text-muted-foreground text-[clamp(14px,3vmin,24px)]">or</div>
        <PickButton label={b} colour="#f97316" onPick={() => pick("b")} />
      </div>
    </GameFrame>
  );
}

function PickButton({ label, colour, onPick }: { label: string; colour: string; onPick: () => void }) {
  const [emoji, ...words] = label.split(" ");
  return (
    <button type="button" onClick={onPick} className="rounded-[4vmin] border-[0.6vmin] flex flex-col items-center justify-center active:scale-[0.97] transition-transform bg-[#0b1020]"
      style={{ borderColor: colour }}>
      <span className="leading-none text-[clamp(40px,12vmin,110px)]">{emoji}</span>
      <span className="font-extrabold mt-[1vmin] text-[clamp(18px,4.2vmin,40px)]" style={{ color: colour }}>{words.join(" ")}</span>
    </button>
  );
}

/** The room's split for one This or That pair, from everyone's lobby picks. */
export function totSplit(people: { lobby?: Lobby | null; removed?: boolean }[], i: number) {
  let a = 0;
  let b = 0;
  for (const p of people) {
    if (p.removed) continue;
    const v = p.lobby?.tot?.[String(i)];
    if (v === "a") a++;
    else if (v === "b") b++;
  }
  return { a, b };
}

// ── Arcade games (run on the device; only the best score is sent) ───────────

type Arcade = "snake" | "dino" | "flappy";

function GameFrame({ title, children, score, best }: { title: string; children: React.ReactNode; score?: number; best?: number }) {
  return (
    <div className="relative flex-1 min-h-0 min-w-0 rounded-3xl border-2 border-[color:var(--cyan)]/30 bg-[#0b1020] overflow-hidden flex flex-col select-none">
      <div className="shrink-0 flex items-center justify-between px-[2vmin] py-[1vmin] text-[clamp(13px,2.4vmin,20px)] font-bold">
        <span>{title}</span>
        {score !== undefined && (
          <span className="tabular-nums">
            <span className="text-[color:var(--orange)]">{score}</span>
            {best ? <span className="text-muted-foreground"> · best {best}</span> : null}
          </span>
        )}
      </div>
      <div className="flex-1 min-h-0 relative">{children}</div>
    </div>
  );
}

/** A canvas that fills its box at the screen's pixel density. */
function useCanvas() {
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      const c = canvas.current;
      if (c) {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        c.width = Math.round(w * dpr);
        c.height = Math.round(h * dpr);
        c.getContext("2d")?.setTransform(dpr, 0, 0, dpr, 0, 0);
      }
      setSize({ w, h });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return { box, canvas, size };
}

const ARCADE_TITLE: Record<Arcade, string> = { snake: "Snake", dino: "Dino jump", flappy: "Flappy" };
const ARCADE_HOW: Record<Arcade, string> = {
  snake: "Swipe or use the arrows to steer. Eat the apples.",
  dino: "Tap to jump over the cactus.",
  flappy: "Tap to flap through the gaps.",
};

export function ArcadeGame({ game, secret, lobby }: { game: Arcade; secret: string; lobby?: Lobby }) {
  const send = useLobbySender(secret);
  const [best, setBest] = useState(lobby?.[game] ?? 0);
  const [score, setScore] = useState(0);
  const [state, setState] = useState<"ready" | "playing" | "over">("ready");
  const { box, canvas, size } = useCanvas();
  const input = useRef<{ tap: boolean; dir: [number, number] | null }>({ tap: false, dir: null });
  const bestRef = useRef(best);
  bestRef.current = best;

  const finish = useCallback(
    (final: number) => {
      setState("over");
      if (final > bestRef.current) {
        setBest(final);
        send({ [game]: final });
      }
    },
    [game, send],
  );

  // The game loop. Each game keeps its own world in a closure; React only shows the score.
  useEffect(() => {
    if (state !== "playing" || !size.w || !size.h) return;
    const ctx = canvas.current?.getContext("2d");
    if (!ctx) return;
    const W = size.w;
    const H = size.h;
    let raf = 0;
    let last = performance.now();
    let pts = 0;
    let alive = true;
    const end = () => {
      if (!alive) return;
      alive = false;
      finish(pts);
    };
    const setPts = (n: number) => {
      pts = n;
      setScore(n);
    };
    setPts(0);
    input.current = { tap: false, dir: null };

    let step: (dt: number) => void;

    if (game === "snake") {
      const cell = Math.floor(Math.min(W, H) / 16);
      const cols = Math.floor(W / cell);
      const rows = Math.floor(H / cell);
      const ox = (W - cols * cell) / 2;
      const oy = (H - rows * cell) / 2;
      let snake = [{ x: Math.floor(cols / 2), y: Math.floor(rows / 2) }];
      let dir: [number, number] = [1, 0];
      let grow = 2;
      const place = () => {
        for (;;) {
          const a = { x: Math.floor(Math.random() * cols), y: Math.floor(Math.random() * rows) };
          if (!snake.some((s) => s.x === a.x && s.y === a.y)) return a;
        }
      };
      let apple = place();
      let acc = 0;
      step = (dt) => {
        const d = input.current.dir;
        if (d && !(d[0] === -dir[0] && d[1] === -dir[1])) dir = d;
        input.current.dir = null;
        acc += dt;
        const tick = Math.max(70, 150 - pts * 3);
        while (acc >= tick) {
          acc -= tick;
          const head = { x: snake[0].x + dir[0], y: snake[0].y + dir[1] };
          if (head.x < 0 || head.y < 0 || head.x >= cols || head.y >= rows || snake.some((s) => s.x === head.x && s.y === head.y)) return end();
          snake = [head, ...snake];
          if (head.x === apple.x && head.y === apple.y) {
            setPts(pts + 1);
            grow += 2;
            apple = place();
          }
          if (grow > 0) grow--;
          else snake.pop();
        }
        ctx.clearRect(0, 0, W, H);
        ctx.strokeStyle = "rgba(34,211,238,0.25)";
        ctx.strokeRect(ox, oy, cols * cell, rows * cell);
        ctx.font = `${cell}px serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("🍎", ox + apple.x * cell + cell / 2, oy + apple.y * cell + cell / 2);
        snake.forEach((s, k) => {
          ctx.fillStyle = k === 0 ? "#4ade80" : "#22c55e";
          ctx.fillRect(ox + s.x * cell + 1, oy + s.y * cell + 1, cell - 2, cell - 2);
        });
      };
    } else if (game === "dino") {
      const ground = H * 0.78;
      const size2 = Math.min(H * 0.16, W * 0.12);
      let y = 0; // height above ground
      let vy = 0;
      const g = H * 3.2;
      let speed = W * 0.45;
      let dist = 0;
      let obstacles: { x: number; w: number; h: number }[] = [];
      let gap = W * 0.6;
      step = (dt) => {
        const s = dt / 1000;
        if (input.current.tap && y === 0) vy = H * 1.45;
        input.current.tap = false;
        vy -= g * s;
        y = Math.max(0, y + vy * s);
        if (y === 0) vy = 0;
        speed += W * 0.012 * s;
        dist += speed * s;
        gap -= speed * s;
        if (gap <= 0) {
          const h = size2 * (0.6 + Math.random() * 0.5);
          obstacles.push({ x: W + 10, w: h * 0.55, h });
          gap = W * (0.45 + Math.random() * 0.5);
        }
        obstacles = obstacles.map((o) => ({ ...o, x: o.x - speed * s })).filter((o) => o.x + o.w > -10);
        const px = W * 0.15;
        const hit = obstacles.some((o) => o.x < px + size2 * 0.6 && o.x + o.w > px + size2 * 0.15 && y < o.h * 0.85);
        const n = Math.floor(dist / (W * 0.05));
        if (n !== pts) setPts(n);
        ctx.clearRect(0, 0, W, H);
        ctx.fillStyle = "rgba(255,255,255,0.4)";
        ctx.fillRect(0, ground, W, 2);
        ctx.textAlign = "left";
        ctx.textBaseline = "bottom";
        obstacles.forEach((o) => {
          ctx.font = `${o.h}px serif`;
          ctx.fillText("🌵", o.x - o.h * 0.2, ground + o.h * 0.08);
        });
        ctx.save();
        ctx.translate(px + size2, 0);
        ctx.scale(-1, 1); // the emoji faces left
        ctx.font = `${size2}px serif`;
        ctx.fillText("🦖", 0, ground - y + size2 * 0.08);
        ctx.restore();
        if (hit) end();
      };
    } else {
      const bird = Math.min(H * 0.09, W * 0.1);
      let y = H / 2;
      let vy = 0;
      const g = H * 2.2;
      const speed = W * 0.32;
      const gapH = Math.max(H * 0.3, bird * 3.2);
      const pipeW = Math.max(40, W * 0.12);
      let pipes: { x: number; top: number; passed: boolean }[] = [];
      let until = 0;
      step = (dt) => {
        const s = dt / 1000;
        if (input.current.tap) vy = -H * 0.75;
        input.current.tap = false;
        vy += g * s;
        y += vy * s;
        until -= s;
        if (until <= 0) {
          pipes.push({ x: W + 10, top: H * 0.1 + Math.random() * (H * 0.8 - gapH), passed: false });
          until = (W * 0.55) / speed;
        }
        pipes = pipes.map((p) => ({ ...p, x: p.x - speed * s })).filter((p) => p.x + pipeW > -10);
        const bx = W * 0.25;
        let hit = y < 0 || y > H;
        for (const p of pipes) {
          if (bx + bird * 0.35 > p.x && bx - bird * 0.35 < p.x + pipeW && (y - bird * 0.35 < p.top || y + bird * 0.35 > p.top + gapH)) hit = true;
          if (!p.passed && p.x + pipeW < bx) {
            p.passed = true;
            setPts(pts + 1);
          }
        }
        ctx.clearRect(0, 0, W, H);
        ctx.fillStyle = "#22c55e";
        pipes.forEach((p) => {
          ctx.fillRect(p.x, 0, pipeW, p.top);
          ctx.fillRect(p.x, p.top + gapH, pipeW, H - p.top - gapH);
        });
        ctx.font = `${bird}px serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("🐤", bx, y);
        if (hit) end();
      };
    }

    const loop = (t: number) => {
      const dt = Math.min(50, t - last);
      last = t;
      if (!alive) return;
      step(dt);
      if (alive) raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    // Hidden page: stop (and count it as the end of the round).
    const hide = () => document.visibilityState === "hidden" && end();
    document.addEventListener("visibilitychange", hide);
    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      document.removeEventListener("visibilitychange", hide);
    };
  }, [state, size.w, size.h, game, canvas, finish]);

  // Keys (a laptop or a tablet keyboard) and swipes.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const map: Record<string, [number, number]> = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };
      if (map[e.key]) input.current.dir = map[e.key];
      if (e.key === " " || e.key === "ArrowUp") input.current.tap = true;
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const down = (e: React.PointerEvent) => {
    touch.current = { x: e.clientX, y: e.clientY };
    if (state !== "playing") return;
    if (game !== "snake") input.current.tap = true;
  };
  const up = (e: React.PointerEvent) => {
    const t = touch.current;
    touch.current = null;
    if (!t || game !== "snake" || state !== "playing") return;
    const dx = e.clientX - t.x;
    const dy = e.clientY - t.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 20) return;
    input.current.dir = Math.abs(dx) > Math.abs(dy) ? [Math.sign(dx), 0] : [0, Math.sign(dy)];
  };

  return (
    <GameFrame title={ARCADE_TITLE[game]} score={state === "ready" ? undefined : score} best={best}>
      <div ref={box} className="absolute inset-0 touch-none" onPointerDown={down} onPointerUp={up}>
        <canvas ref={canvas} className="absolute inset-0 w-full h-full" />
        {state !== "playing" && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-[2vmin] bg-[#0b1020]/80 text-center p-4">
            <div className="text-[clamp(40px,12vmin,100px)] leading-none">{LOBBY_GAMES.find((g) => g.id === game)?.icon}</div>
            {state === "over" && <div className="font-extrabold text-[clamp(20px,4.6vmin,40px)]">You scored {score}{score >= best && score > 0 ? " · new best!" : ""}</div>}
            <div className="text-muted-foreground text-[clamp(13px,2.6vmin,22px)] max-w-[60ch]">{ARCADE_HOW[game]}</div>
            <button type="button" onPointerDown={(e) => e.stopPropagation()} onClick={() => setState("playing")}
              className="rounded-full bg-[color:var(--cyan)] text-black font-extrabold px-[5vmin] py-[1.6vmin] text-[clamp(18px,3.6vmin,32px)]">
              {state === "over" ? "Play again" : "Play"}
            </button>
          </div>
        )}
        {game === "snake" && state === "playing" && (
          <div className="absolute bottom-[1.5vmin] right-[1.5vmin] grid grid-cols-3 gap-1 opacity-80" onPointerDown={(e) => e.stopPropagation()}>
            {([[null, [0, -1], null], [[-1, 0], null, [1, 0]], [null, [0, 1], null]] as ([number, number] | null)[][]).flat().map((d, k) =>
              d ? (
                <button key={k} type="button" onPointerDown={() => { input.current.dir = d; }}
                  className="w-[9vmin] h-[9vmin] max-w-14 max-h-14 rounded-xl bg-white/15 text-[clamp(14px,3vmin,22px)] font-bold">
                  {d[0] === 1 ? "▶" : d[0] === -1 ? "◀" : d[1] === -1 ? "▲" : "▼"}
                </button>
              ) : (
                <span key={k} />
              ),
            )}
          </div>
        )}
      </div>
    </GameFrame>
  );
}
