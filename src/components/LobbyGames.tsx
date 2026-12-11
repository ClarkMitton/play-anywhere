// The waiting room on a learner's tablet or phone, before the lesson starts.
//
// First, always: "How confident do you feel about today's topic?" (1-5). It
// cannot be skipped; the same question is asked again at End, so the impact
// report can show distance travelled. Then the game the tutor chose on the
// Host: tap the clapperboard, This or That (Bradford picks first), Wool snake,
// Bull run or Flappy Bantam (Bradford's own: BradfordArt.tsx).
//
// Everything is sent through send_lobby (docs/sql/phase2/09-lobby-games-and-
// auto-end.sql): small numbers and picks only, never free text. The arcade
// games run on the device and only send a best score when a round ends, so they
// use almost no data.

import { useCallback, useEffect, useRef, useState } from "react";
import { db } from "@/lib/account";
import { BLOB_RADIUS, BRAND, BrandButton, optionTone } from "@/components/BrandKit";
import { drawBale, drawBantam, drawBobbin, drawBull, drawChimney, drawSkylineBack } from "@/components/BradfordArt";

export type LobbyGame = "star" | "tot" | "snake" | "dino" | "flappy" | "none";
export type Lobby = { conf?: number; tot?: Record<string, "a" | "b">; snake?: number; dino?: number; flappy?: number };

export const LOBBY_GAMES: { id: LobbyGame; icon: string; name: string; hint: string }[] = [
  { id: "star", icon: "🎬", name: "Tap the clapperboard", hint: "Everyone fills the class goal" },
  { id: "tot", icon: "🤔", name: "This or that", hint: "Quick picks, the room's split on screen" },
  { id: "snake", icon: "🧶", name: "Wool snake", hint: "Collect bobbins; top scores on screen" },
  { id: "dino", icon: "🐂", name: "Bull run", hint: "Leap the wool bales; top scores on screen" },
  { id: "flappy", icon: "🐓", name: "Flappy Bantam", hint: "Fly between the mill chimneys; top scores on screen" },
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
  // Bradford's own (added 11 Dec 2026; asked first, see TOT_ORDER)
  ["🐓 Bantams", "🐂 Bulls"],
  ["🏉 Rugby league", "⚽ Football"],
  ["🎭 Panto", "🎬 Film night"],
  ["🌳 Lister Park", "⛰️ Ilkley Moor"],
  ["☔ Rain", "🌦️ More rain"],
  ["🍟 Chippy tea", "🍳 Big breakfast"],
  ["🚶 Walk in", "🚌 Bus in"],
  ["🍵 Yorkshire tea", "☕ Coffee"],
];

/** The order the pairs are asked in: Bradford's first. The stored index is the pair's place in THIS_OR_THAT. */
export const TOT_ORDER = [...THIS_OR_THAT.keys()].slice(12).concat([...THIS_OR_THAT.keys()].slice(0, 12));

export const CONF_FACES = [
  { n: 1, face: "😟", label: "Not at all" },
  { n: 2, face: "😕", label: "A little" },
  { n: 3, face: "😐", label: "Some" },
  { n: 4, face: "🙂", label: "Quite" },
  { n: 5, face: "😎", label: "Very" },
];

/** Low to high: flame, amber, bulb, light blue, blue (never green: that is for a right answer). */
const CONF_TONES = [BRAND.orange, BRAND.amber, BRAND.bulb, BRAND.blueHi, BRAND.blue];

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
      <div className="fx-pop rounded-full px-[2.4vmin] py-[0.8vmin] font-extrabold uppercase tracking-[0.14em] text-[clamp(11px,2vmin,16px)]" style={{ background: BRAND.magenta, color: "#fff" }}>{again ? "One more" : "Before we start"}</div>
      <h1 className="font-extrabold leading-tight text-[clamp(22px,5.4vmin,48px)] max-w-[90vmin]">
        How confident do you feel about {topic ? <>“{topic}”</> : "today's topic"}{again ? " now" : ""}?
      </h1>
      <div className="grid grid-cols-5 gap-[1.6vmin] w-full max-w-[110vmin]">
        {CONF_FACES.map((f, k) => (
          <button key={f.n} type="button" onClick={() => onAnswer(f.n)}
            className="fx-pop rounded-[3vmin] py-[2.5vmin] active:scale-95 transition-transform"
            style={{ ["--i" as string]: k, background: BRAND.navy2, borderBottom: `1vmin solid ${CONF_TONES[k]}` }}>
            <div className="leading-none text-[clamp(34px,10vmin,96px)]">{f.face}</div>
            <div className="mt-[1vmin] font-bold text-[clamp(11px,2.2vmin,20px)]">{f.label}</div>
          </button>
        ))}
      </div>
      {!again && <p className="text-[clamp(12px,2.2vmin,18px)]" style={{ color: BRAND.blueHi }}>Then you can play while you wait.</p>}
    </div>
  );
}

// ── This or That ────────────────────────────────────────────────────────────

export function ThisOrThatGame({ secret, lobby }: { secret: string; lobby?: Lobby }) {
  const send = useLobbySender(secret);
  const [picks, setPicks] = useState<Record<string, "a" | "b">>(lobby?.tot ?? {});
  const pos = TOT_ORDER.findIndex((k) => !picks[String(k)]);
  const i = pos === -1 ? -1 : TOT_ORDER[pos];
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
          <div className="text-[clamp(14px,2.8vmin,24px)]" style={{ color: BRAND.blueHi }}>See how the room picked on the big screen.</div>
          <button type="button" className="mt-2 underline" style={{ color: BRAND.blueHi }} onClick={() => setPicks({})}>Change my picks</button>
        </div>
      </GameFrame>
    );
  const [a, b] = THIS_OR_THAT[i];
  return (
    <GameFrame title={`This or that · ${pos + 1} of ${TOT_ORDER.length}`}>
      <div key={i} className="h-full grid grid-rows-[1fr_auto_1fr] landscape:grid-rows-1 landscape:grid-cols-[1fr_auto_1fr] gap-[1.6vmin] p-[2vmin]">
        <PickButton label={a} index={0} onPick={() => pick("a")} />
        <div className="self-center text-center font-extrabold text-[clamp(14px,3vmin,24px)]" style={{ color: BRAND.blueHi }}>or</div>
        <PickButton label={b} index={1} onPick={() => pick("b")} />
      </div>
    </GameFrame>
  );
}

function PickButton({ label, index, onPick }: { label: string; index: number; onPick: () => void }) {
  const [emoji, ...words] = label.split(" ");
  const tone = optionTone(index);
  return (
    <button type="button" onClick={onPick} className="fx-pop rounded-[4vmin] flex flex-col items-center justify-center active:scale-[0.97] transition-transform"
      style={{ ["--i" as string]: index, background: tone.bg, color: tone.fg }}>
      <span className="leading-none text-[clamp(40px,12vmin,110px)]">{emoji}</span>
      <span className="font-extrabold mt-[1vmin] text-[clamp(18px,4.2vmin,40px)]">{words.join(" ")}</span>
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
// Points, not counts (Clark, 11 Dec 2026): every success is worth PTS points, a
// "+10" pops up where it happened and the score rolls up to the new total.
// Each game wears Bradford: the Bantam flies between mill chimneys, the Bull
// leaps bales of wool and a strand of yarn collects bobbins (BradfordArt.tsx).

type Arcade = "snake" | "dino" | "flappy";

const PTS = 10;

function GameFrame({ title, children, score, best }: { title: string; children: React.ReactNode; score?: number; best?: number }) {
  return (
    <div className="relative flex-1 min-h-0 min-w-0 rounded-3xl overflow-hidden flex flex-col select-none"
      style={{ background: BRAND.navy, boxShadow: `0 0 0 2px ${BRAND.navy3}, 0 10px 40px rgba(0,0,0,0.35)` }}>
      <div className="shrink-0 flex items-center justify-between gap-3 px-[2.4vmin] py-[1.2vmin]" style={{ background: BRAND.navy2 }}>
        <span className="flex items-center gap-[1.2vmin] font-extrabold uppercase tracking-[0.08em] text-[clamp(12px,2.2vmin,18px)]" style={{ color: BRAND.bulb }}>
          <span aria-hidden="true" className="inline-block" style={{ width: "1.5em", height: "1.5em", borderRadius: BLOB_RADIUS, background: BRAND.orange }} />
          {title}
        </span>
        {score !== undefined && (
          <span className="flex items-baseline gap-[0.6vmin] tabular-nums">
            <span className="font-extrabold text-[clamp(20px,4.4vmin,36px)] leading-none" style={{ color: BRAND.amber }}><Pts value={score} /></span>
            <span className="text-[clamp(11px,2vmin,16px)] font-bold" style={{ color: BRAND.blueHi }}>pts</span>
            {best ? <span className="ml-2 text-[clamp(11px,2vmin,16px)]" style={{ color: BRAND.blueHi }}>best {best}</span> : null}
          </span>
        )}
      </div>
      <div className="flex-1 min-h-0 relative">{children}</div>
    </div>
  );
}

/** A number that rolls up to its new value, with a small pulse each time it changes. */
function Pts({ value }: { value: number }) {
  const [shown, setShown] = useState(value);
  const from = useRef(value);
  useEffect(() => {
    if (from.current === value) return;
    const a = from.current;
    const start = performance.now();
    let raf = 0;
    const tick = (t: number) => {
      const k = Math.min(1, (t - start) / 380);
      const v = Math.round(a + (value - a) * (1 - Math.pow(1 - k, 3)));
      from.current = v;
      setShown(v);
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value]);
  return <span key={value} className="fx-lock inline-block">{shown}</span>;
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

const ARCADE_TITLE: Record<Arcade, string> = { snake: "Wool snake", dino: "Bull run", flappy: "Flappy Bantam" };
const ARCADE_HOW: Record<Arcade, string> = {
  snake: "Swipe or use the arrows to steer the yarn. Collect the bobbins.",
  dino: "Tap to jump the bales of wool.",
  flappy: "Tap to flap between the mill chimneys.",
};

/** The game's hero, drawn once on the start and finish cards. */
function SpritePreview({ game }: { game: Arcade }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    const ctx = c?.getContext("2d");
    if (!c || !ctx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    c.width = 240 * dpr;
    c.height = 150 * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, 240, 150);
    if (game === "flappy") drawBantam(ctx, 118, 78, 92, -0.18, 0.7);
    else if (game === "dino") {
      drawBull(ctx, 36, 124, 100, 0, false);
      drawBale(ctx, 192, 124, 34, 44);
    } else {
      const cols = [BRAND.blue, BRAND.orange, BRAND.amber, BRAND.magenta, BRAND.bulb];
      for (let i = 0; i < 8; i++) {
        ctx.fillStyle = cols[i % 5];
        ctx.beginPath();
        ctx.arc(24 + i * 18, 104 - Math.sin(i * 0.9) * 14, 12, 0, Math.PI * 2);
        ctx.fill();
      }
      drawBobbin(ctx, 196, 64, 24);
    }
  }, [game]);
  return <canvas ref={ref} aria-hidden="true" className="w-[min(240px,52vmin)] aspect-[8/5]" />;
}

export function ArcadeGame({ game, secret, lobby }: { game: Arcade; secret: string; lobby?: Lobby }) {
  const send = useLobbySender(secret);
  const [best, setBest] = useState(lobby?.[game] ?? 0);
  const [score, setScore] = useState(0);
  const [state, setState] = useState<"ready" | "playing" | "over">("ready");
  const { box, canvas, size } = useCanvas();
  const input = useRef<{ tap: boolean; dir: [number, number] | null }>({ tap: false, dir: null });
  const bestRef = useRef(best);
  bestRef.current = best;
  const newBest = useRef(false);

  const finish = useCallback(
    (final: number) => {
      newBest.current = final > bestRef.current && final > 0;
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
    let clock = 0;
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

    // "+10" pops where a point was won.
    let pops: { x: number; y: number; age: number }[] = [];
    const addPop = (x: number, y: number) => pops.push({ x, y, age: 0 });
    const drawPops = (dt: number) => {
      pops = pops.filter((p) => (p.age += dt) < 850);
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = `800 ${Math.max(18, Math.min(W, H) * 0.07)}px Lexend, system-ui, sans-serif`;
      for (const p of pops) {
        ctx.globalAlpha = 1 - p.age / 850;
        ctx.fillStyle = BRAND.bulb;
        ctx.fillText(`+${PTS}`, p.x, p.y - p.age * 0.06);
      }
      ctx.globalAlpha = 1;
    };
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, BRAND.navy);
    sky.addColorStop(1, BRAND.navy3);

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
      const yarn = [BRAND.blue, BRAND.orange, BRAND.amber, BRAND.magenta, BRAND.bulb];
      const bobbinColours = [BRAND.magenta, BRAND.blue, BRAND.orange, BRAND.amber];
      let bobbinNo = 0;
      step = (dt) => {
        const d = input.current.dir;
        if (d && !(d[0] === -dir[0] && d[1] === -dir[1])) dir = d;
        input.current.dir = null;
        acc += dt;
        const tick = Math.max(70, 150 - (pts / PTS) * 3);
        while (acc >= tick) {
          acc -= tick;
          const head = { x: snake[0].x + dir[0], y: snake[0].y + dir[1] };
          if (head.x < 0 || head.y < 0 || head.x >= cols || head.y >= rows || snake.some((s) => s.x === head.x && s.y === head.y)) return end();
          snake = [head, ...snake];
          if (head.x === apple.x && head.y === apple.y) {
            setPts(pts + PTS);
            addPop(ox + head.x * cell + cell / 2, oy + head.y * cell);
            grow += 2;
            apple = place();
            bobbinNo++;
          }
          if (grow > 0) grow--;
          else snake.pop();
        }
        ctx.fillStyle = sky;
        ctx.fillRect(0, 0, W, H);
        // The board, softly checked
        for (let cx = 0; cx < cols; cx++)
          for (let cy = 0; cy < rows; cy++) {
            if ((cx + cy) % 2) continue;
            ctx.fillStyle = "rgba(255,255,255,0.035)";
            ctx.fillRect(ox + cx * cell, oy + cy * cell, cell, cell);
          }
        ctx.strokeStyle = "rgba(143,178,255,0.35)";
        ctx.lineWidth = 2;
        ctx.strokeRect(ox, oy, cols * cell, rows * cell);
        const pulse = 1 + Math.sin(clock / 160) * 0.07;
        drawBobbin(ctx, ox + apple.x * cell + cell / 2, oy + apple.y * cell + cell / 2, cell * 0.5 * pulse, bobbinColours[bobbinNo % bobbinColours.length]);
        // The yarn, tail first so the head sits on top
        for (let k = snake.length - 1; k >= 0; k--) {
          const s = snake[k];
          const cx = ox + s.x * cell + cell / 2;
          const cy = oy + s.y * cell + cell / 2;
          ctx.fillStyle = yarn[k % yarn.length];
          ctx.beginPath();
          ctx.arc(cx, cy, cell * (k === 0 ? 0.5 : 0.44), 0, Math.PI * 2);
          ctx.fill();
          if (k === 0) {
            ctx.fillStyle = "#fff";
            for (const side of [-1, 1]) {
              ctx.beginPath();
              ctx.arc(cx + dir[0] * cell * 0.12 - dir[1] * side * cell * 0.2, cy + dir[1] * cell * 0.12 + dir[0] * side * cell * 0.2, cell * 0.14, 0, Math.PI * 2);
              ctx.fill();
            }
            ctx.fillStyle = BRAND.navy;
            for (const side of [-1, 1]) {
              ctx.beginPath();
              ctx.arc(cx + dir[0] * cell * 0.18 - dir[1] * side * cell * 0.2, cy + dir[1] * cell * 0.18 + dir[0] * side * cell * 0.2, cell * 0.07, 0, Math.PI * 2);
              ctx.fill();
            }
          }
        }
        drawPops(dt);
      };
    } else if (game === "dino") {
      const ground = H * 0.8;
      const s = Math.min(H * 0.16, W * 0.1);
      const px = W * 0.14;
      let y = 0; // height above ground
      let vy = 0;
      const g = H * 3.2;
      let speed = W * 0.45;
      let dist = 0;
      let obstacles: { x: number; w: number; h: number; passed: boolean }[] = [];
      let gap = W * 0.6;
      step = (dt) => {
        const sec = dt / 1000;
        if (input.current.tap && y === 0) vy = H * 1.45;
        input.current.tap = false;
        vy -= g * sec;
        y = Math.max(0, y + vy * sec);
        if (y === 0) vy = 0;
        speed += W * 0.012 * sec;
        dist += speed * sec;
        gap -= speed * sec;
        if (gap <= 0) {
          const h = s * (0.45 + Math.random() * 0.5);
          obstacles.push({ x: W + 10, w: s * (0.42 + Math.random() * 0.2), h, passed: false });
          gap = W * (0.45 + Math.random() * 0.5);
        }
        obstacles = obstacles.map((o) => ({ ...o, x: o.x - speed * sec })).filter((o) => o.x + o.w > -10);
        let hit = false;
        for (const o of obstacles) {
          if (o.x < px + s * 1.15 && o.x + o.w > px + s * 0.15 && y < o.h * 0.88) hit = true;
          if (!o.passed && o.x + o.w < px) {
            o.passed = true;
            setPts(pts + PTS);
            addPop(px + s * 0.6, ground - s * 1.3);
          }
        }
        ctx.fillStyle = sky;
        ctx.fillRect(0, 0, W, H);
        drawSkylineBack(ctx, W, ground, H * 0.42, dist * 0.25);
        ctx.fillStyle = BRAND.navy2;
        ctx.fillRect(0, ground, W, H - ground);
        ctx.fillStyle = BRAND.amber;
        ctx.fillRect(0, ground, W, 3);
        obstacles.forEach((o) => drawBale(ctx, o.x, ground, o.w, o.h));
        drawBull(ctx, px, ground - y, s, (dist / (s * 0.18)) % (Math.PI * 2), y > 0);
        drawPops(dt);
        if (hit) end();
      };
    } else {
      const s = Math.min(H * 0.15, W * 0.2); // the Bantam's body length
      const bird = s * 0.62;
      let y = H / 2;
      let vy = 0;
      const g = H * 2.2;
      const speed = W * 0.32;
      const floorY = H * 0.94;
      const gapH = Math.max(H * 0.32, s * 2.4);
      const pipeW = Math.max(46, W * 0.13);
      let pipes: { x: number; top: number; passed: boolean }[] = [];
      let until = 0;
      let boost = 0;
      let travelled = 0;
      step = (dt) => {
        const sec = dt / 1000;
        if (input.current.tap) {
          vy = -H * 0.75;
          boost = 1;
        }
        input.current.tap = false;
        boost = Math.max(0, boost - sec * 3);
        vy += g * sec;
        y += vy * sec;
        travelled += speed * sec;
        until -= sec;
        if (until <= 0) {
          pipes.push({ x: W + 10, top: H * 0.1 + Math.random() * (H * 0.74 - gapH), passed: false });
          until = (W * 0.55) / speed;
        }
        pipes = pipes.map((p) => ({ ...p, x: p.x - speed * sec })).filter((p) => p.x + pipeW > -10);
        const bx = W * 0.27;
        let hit = y - bird * 0.5 < 0 || y + bird * 0.5 > floorY;
        for (const p of pipes) {
          if (bx + bird * 0.7 > p.x && bx - bird * 0.55 < p.x + pipeW && (y - bird * 0.42 < p.top || y + bird * 0.5 > p.top + gapH)) hit = true;
          if (!p.passed && p.x + pipeW < bx - bird * 0.6) {
            p.passed = true;
            setPts(pts + PTS);
            addPop(bx, y - s * 0.7);
          }
        }
        ctx.fillStyle = sky;
        ctx.fillRect(0, 0, W, H);
        drawSkylineBack(ctx, W, floorY, H * 0.4, travelled * 0.3);
        pipes.forEach((p) => {
          drawChimney(ctx, p.x, pipeW, p.top, floorY, true);
          drawChimney(ctx, p.x, pipeW, p.top + gapH, floorY, false);
        });
        ctx.fillStyle = BRAND.navy2;
        ctx.fillRect(0, floorY, W, H - floorY);
        ctx.fillStyle = BRAND.amber;
        ctx.fillRect(0, floorY, W, 3);
        // The Bantam faces right, tilts down as it falls and beats its wing as it flaps
        const tilt = Math.max(-0.45, Math.min(0.8, vy / (H * 1.1)));
        drawBantam(ctx, bx, y, s, tilt, clock / (70 - boost * 30));
        drawPops(dt);
        if (hit) end();
      };
    }

    const loop = (t: number) => {
      const dt = Math.min(50, t - last);
      last = t;
      clock += dt;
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
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-[1.6vmin] text-center p-4" style={{ background: "rgba(2,24,65,0.9)" }}>
            <SpritePreview game={game} />
            {state === "over" ? (
              <>
                <div className="font-extrabold text-[clamp(22px,5vmin,42px)] leading-tight">You scored <span style={{ color: BRAND.amber }}>{score}</span> pts</div>
                {newBest.current && (
                  <div className="fx-pop rounded-full px-4 py-1 font-extrabold text-[clamp(13px,2.6vmin,22px)]" style={{ background: BRAND.bulb, color: BRAND.navy }}>New best!</div>
                )}
              </>
            ) : (
              <>
                <div className="font-extrabold text-[clamp(22px,5vmin,42px)] leading-tight">{ARCADE_TITLE[game]}</div>
                <div className="max-w-[60ch] text-[clamp(13px,2.6vmin,22px)]" style={{ color: BRAND.blueHi }}>{ARCADE_HOW[game]}</div>
              </>
            )}
            {best > 0 && <div className="text-[clamp(12px,2.2vmin,18px)] font-bold" style={{ color: BRAND.blueHi }}>Your best: {best} pts</div>}
            <div onPointerDown={(e) => e.stopPropagation()}>
              <BrandButton onClick={() => setState("playing")}>{state === "over" ? "Play again" : "Play"}</BrandButton>
            </div>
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
