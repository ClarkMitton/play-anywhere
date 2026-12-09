/**
 * Game feel shared by the solo activities (and the answer screens): confetti,
 * short sounds, a count-up score, stars, and a pointer helper so every card
 * can be dragged OR tapped then tapped where it goes (big fingers, no fiddly
 * dragging needed). Animations are CSS classes in styles.css (.fx-*).
 */
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent as RPointerEvent, type ReactNode } from "react";
import { BRAND, BrandButton } from "@/components/BrandKit";

const COLOURS = [BRAND.blue, BRAND.orange, BRAND.amber, BRAND.magenta, BRAND.bulb];

/** Confetti from the middle of its box (or the whole screen with fixed). */
export function Burst({ count = 18, fixed = false, spread = 1 }: { count?: number; fixed?: boolean; spread?: number }) {
  const pieces = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => {
        const a = Math.random() * Math.PI * 2;
        const d = (fixed ? 160 + Math.random() * 360 : 40 + Math.random() * 90) * spread;
        return {
          dx: Math.cos(a) * d,
          dy: Math.sin(a) * d + (fixed ? 220 : 40),
          rot: Math.random() * 720 - 360,
          dur: fixed ? 1.3 + Math.random() * 1.3 : 0.7 + Math.random() * 0.5,
          c: COLOURS[i % COLOURS.length],
          delay: Math.random() * 0.12,
        };
      }),
    [count, fixed, spread],
  );
  return (
    <div className={`pointer-events-none ${fixed ? "fixed" : "absolute"} inset-0 z-[70] overflow-visible`} aria-hidden>
      {pieces.map((p, i) => (
        <span key={i} className="confetti-piece" style={{
          left: "50%", top: fixed ? "40%" : "50%", background: p.c,
          width: fixed ? 10 : 7, height: fixed ? 14 : 9,
          ["--dx" as string]: `${p.dx}px`, ["--dy" as string]: `${p.dy}px`, ["--rot" as string]: `${p.rot}deg`,
          ["--dur" as string]: `${p.dur}s`, animationDelay: `${p.delay}s`,
        }} />
      ))}
    </div>
  );
}

// ── Sounds: short, quiet, made in the browser (no files). Off on tablets:
// thirty of them chiming at once is noise, not fun. ─────────────────────────

let ctx: AudioContext | null = null;
export type Sfx = "pick" | "right" | "wrong" | "flip" | "win";
export function playSfx(kind: Sfx, on = true) {
  if (!on || typeof window === "undefined") return;
  try {
    ctx ??= new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
    const notes: Record<Sfx, [number, number, OscillatorType][]> = {
      pick: [[660, 0.06, "triangle"]],
      flip: [[520, 0.05, "triangle"]],
      right: [[660, 0.08, "triangle"], [990, 0.14, "triangle"]],
      wrong: [[220, 0.16, "sawtooth"]],
      win: [[523, 0.1, "triangle"], [659, 0.1, "triangle"], [784, 0.1, "triangle"], [1047, 0.3, "triangle"]],
    };
    let t = ctx.currentTime;
    for (const [f, d, type] of notes[kind]) {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = type;
      o.frequency.value = f;
      g.gain.setValueAtTime(kind === "wrong" ? 0.05 : 0.08, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      o.connect(g).connect(ctx.destination);
      o.start(t);
      o.stop(t + d + 0.02);
      t += d * 0.9;
    }
  } catch {
    /* no sound on this device */
  }
}

/**
 * "fx-pop" for the first second only: after that a card that wobbles or
 * bounces must not replay its entrance when the other animation ends.
 */
export function usePop(ms = 1400): string {
  const [on, setOn] = useState(true);
  useEffect(() => {
    const id = window.setTimeout(() => setOn(false), ms);
    return () => window.clearTimeout(id);
  }, [ms]);
  return on ? "fx-pop" : "";
}

/** A number that counts up to its value. */
export function useCountUp(to: number, ms = 900): number {
  const [n, setN] = useState(0);
  useEffect(() => {
    let raf = 0;
    const start = performance.now();
    const step = (now: number) => {
      const p = Math.min(1, (now - start) / ms);
      setN(Math.round(to * (1 - Math.pow(1 - p, 3))));
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [to, ms]);
  return n;
}

/** A second timer from when the game started. */
export function useElapsed(running: boolean): number {
  const [secs, setSecs] = useState(0);
  const start = useRef(Date.now());
  useEffect(() => {
    if (!running) return;
    start.current = Date.now() - secs * 1000;
    const id = window.setInterval(() => setSecs(Math.floor((Date.now() - start.current) / 1000)), 250);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running]);
  return secs;
}
export const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

/** One, two or three stars for a score. */
export const starsFor = (score: number, of: number) => (of <= 0 ? 0 : score / of >= 0.9 ? 3 : score / of >= 0.6 ? 2 : 1);

/** The finish screen: stars, a counting score, confetti and play again. */
export function WellDone({ score, of, line, extra, onAgain, children, stars: given }: {
  score: number; of: number; line?: string; extra?: ReactNode; onAgain?: () => void; children?: ReactNode; stars?: number;
}) {
  const n = useCountUp(score);
  const stars = given ?? starsFor(score, of);
  return (
    <div className="relative flex h-full w-full flex-col items-center justify-center text-center" style={{ gap: "clamp(10px, 2.4vmin, 22px)", padding: "4vmin" }}>
      <Burst fixed count={60} />
      <div className="flex" style={{ gap: "clamp(6px, 1.6vmin, 14px)" }} aria-label={`${stars} of 3 stars`}>
        {[0, 1, 2].map((i) => (
          <span key={i} className="fx-star" style={{ animationDelay: `${0.25 + i * 0.22}s`, fontSize: "clamp(2.4rem, 10vmin, 5.5rem)", lineHeight: 1,
            color: i < stars ? BRAND.bulb : "rgba(244,241,255,0.18)", filter: i < stars ? "drop-shadow(0 4px 10px rgba(255,211,12,0.45))" : "none" }}>★</span>
        ))}
      </div>
      <h1 className="font-extrabold fx-pop" style={{ fontSize: "clamp(2rem, 8vmin, 4.2rem)", lineHeight: 1 }}>
        {stars === 3 ? "Brilliant!" : stars === 2 ? "Well done!" : "Done!"}
      </h1>
      <div className="font-extrabold tabular-nums" style={{ fontSize: "clamp(1.6rem, 6vmin, 3.2rem)", color: BRAND.bulb }}>
        {n} <span style={{ color: BRAND.ink, opacity: 0.7 }}>/ {of}</span>
      </div>
      {line && <p className="font-semibold" style={{ fontSize: "clamp(0.95rem, 2.6vmin, 1.4rem)", color: "#c9d3ee" }}>{line}</p>}
      {extra}
      {children}
      {onAgain && <BrandButton onClick={onAgain}>Play again</BrandButton>}
    </div>
  );
}

/** The card look used by every game: a rounded tile in the brand. */
export function cardStyle(tone: string, fg: string = "#fff"): CSSProperties {
  return {
    background: tone, color: fg, borderRadius: "clamp(12px, 2vmin, 20px)",
    boxShadow: "0 4px 0 rgba(0,0,0,0.28), 0 8px 18px rgba(0,0,0,0.22)",
  };
}

/** A card's face: picture above words, words sized to fit. */
export function CardFace({ text, image, big = false }: { text?: string; image?: string; big?: boolean }) {
  const t = (text ?? "").trim();
  const emojiOnly = !!t && /^\p{Extended_Pictographic}[\p{Extended_Pictographic}‍️\s]*$/u.test(t);
  const size = emojiOnly ? "clamp(1.6rem, 7vmin, 3.6rem)" : t.length > 40 ? "clamp(0.7rem, 1.9vmin, 1rem)" : t.length > 18 ? "clamp(0.8rem, 2.2vmin, 1.2rem)" : big ? "clamp(1rem, 3vmin, 1.7rem)" : "clamp(0.85rem, 2.5vmin, 1.35rem)";
  return (
    <div className="flex h-full w-full min-h-0 flex-col items-center justify-center text-center" style={{ gap: "0.3em", padding: "0.35em 0.5em" }}>
      {image && <img src={image} alt={t || ""} draggable={false} className="min-h-0 flex-1 object-contain" style={{ maxHeight: t ? "70%" : "100%", maxWidth: "100%", borderRadius: 8 }} />}
      {t && <span className="font-bold leading-tight" style={{ fontSize: size, overflowWrap: "break-word", hyphens: "auto" }} lang="en-GB">{t}</span>}
    </div>
  );
}

// ── Drag or tap ───────────────────────────────────────────────────────────

type DragState = { id: string; dx: number; dy: number } | null;

/**
 * Cards can be dragged onto a target, or tapped (it lifts and bobs) and then
 * the target tapped. Targets carry data-drop="<id>". Works with mouse, pen and
 * touch through pointer events (touch never fires HTML drag events).
 */
export function useDragTap(onDrop: (item: string, target: string) => void, opts: { disabled?: (id: string) => boolean; sound?: boolean; tapLifts?: boolean } = {}) {
  const [held, setHeld] = useState<string | null>(null);
  const [drag, setDrag] = useState<DragState>(null);
  const [over, setOver] = useState<string | null>(null);
  const start = useRef<{ id: string; x: number; y: number; moved: boolean; el: HTMLElement | null } | null>(null);
  const dropRef = useRef(onDrop);
  dropRef.current = onDrop;
  const heldRef = useRef<string | null>(null);
  heldRef.current = held;

  const targetAt = (x: number, y: number, self: HTMLElement | null) => {
    if (self) self.style.visibility = "hidden";
    const el = document.elementFromPoint(x, y) as HTMLElement | null;
    if (self) self.style.visibility = "";
    return el?.closest<HTMLElement>("[data-drop]")?.dataset.drop ?? null;
  };

  useEffect(() => {
    const move = (e: PointerEvent) => {
      const s = start.current;
      if (!s) return;
      const dx = e.clientX - s.x;
      const dy = e.clientY - s.y;
      if (!s.moved && Math.hypot(dx, dy) < 10) return;
      if (!s.moved) playSfx("pick", opts.sound);
      s.moved = true;
      setDrag({ id: s.id, dx, dy });
      setOver(targetAt(e.clientX, e.clientY, s.el));
    };
    const up = (e: PointerEvent) => {
      const s = start.current;
      start.current = null;
      if (!s) return;
      if (s.moved) {
        const t = targetAt(e.clientX, e.clientY, s.el);
        setDrag(null);
        setOver(null);
        setHeld(null);
        if (t && t !== s.id) dropRef.current(s.id, t);
        return;
      }
      if (opts.tapLifts === false) return;
      // A card is lifted and another card that is also a target is tapped: put it there.
      const h = heldRef.current;
      const tappedDrop = s.el?.closest<HTMLElement>("[data-drop]")?.dataset.drop;
      if (h && h !== s.id && tappedDrop) {
        setHeld(null);
        heldRef.current = null;
        dropRef.current(h, tappedDrop);
        return;
      }
      // A tap: lift this card, or put it down if it was already lifted.
      setHeld((h) => {
        if (h === s.id) return null;
        playSfx("pick", opts.sound);
        return s.id;
      });
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
    };
  }, [opts.sound, opts.tapLifts]);

  const item = useCallback((id: string) => ({
    onPointerDown: (e: RPointerEvent<HTMLElement>) => {
      if (opts.disabled?.(id)) return;
      if (e.button !== 0) return;
      start.current = { id, x: e.clientX, y: e.clientY, moved: false, el: e.currentTarget };
    },
    className: `${drag?.id === id ? "fx-dragging" : held === id ? "fx-held" : ""}`,
    style: {
      touchAction: "none",
      cursor: "grab",
      transform: drag?.id === id ? `translate(${drag.dx}px, ${drag.dy}px) rotate(2deg) scale(1.05)` : undefined,
    } as CSSProperties,
  }), [drag, held, opts]);

  /** A target: tapping it puts the lifted card there. */
  const target = useCallback((id: string) => ({
    "data-drop": id,
    onClick: () => {
      const held = heldRef.current;
      if (held && held !== id) {
        const h = held;
        heldRef.current = null;
        setHeld(null);
        dropRef.current(h, id);
      }
    },
    className: over === id ? "fx-drop-over" : "",
  }), [held, over]);

  return { held, setHeld, item, target, dragging: drag?.id ?? null };
}

/** The blob badge in a game's top-left: what to do, in one line. */
export function GameHeader({ title, prompt, right }: { title?: string; prompt?: string; right?: ReactNode }) {
  return (
    <div className="flex w-full shrink-0 items-start justify-between" style={{ gap: "2vmin" }}>
      <div className="min-w-0">
        {title && <h1 className="font-extrabold leading-tight" style={{ fontSize: "clamp(1.05rem, 3.6vmin, 2.2rem)" }}>{title}</h1>}
        {prompt && <p className="font-semibold leading-snug" style={{ fontSize: "clamp(0.8rem, 2.3vmin, 1.25rem)", color: "#c9d3ee" }}>{prompt}</p>}
      </div>
      {right}
    </div>
  );
}

/** A small rounded counter (progress, moves, time). */
export function Pill({ children, tone = BRAND.navy3 }: { children: ReactNode; tone?: string }) {
  return (
    <span className="shrink-0 whitespace-nowrap rounded-full font-extrabold tabular-nums"
      style={{ background: tone, padding: "0.35em 0.9em", fontSize: "clamp(0.8rem, 2.2vmin, 1.2rem)" }}>
      {children}
    </span>
  );
}
