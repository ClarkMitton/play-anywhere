import { useEffect, useRef, useState } from "react";

/**
 * The pre-clock (Clark's design 5, 11 Dec 2026): while the plan is written
 * and before the first slide lands, bubbles inflate smoothly over the empty
 * clock and pop (no bouncing). Until the plan's story arrives they carry
 * playful lines; then they carry the story itself (the case, the key ideas,
 * the opening question), and each one popped drops its piece into the story
 * card beside the clock. When the first slide is written every bubble still
 * up pops at once and the clock takes over.
 */

export type StoryPiece = { label: string; text: string };

export type PreStory = {
  case?: string;
  key_ideas?: string[];
  opening_question?: { question?: string };
} | null;

/** The story as bubble-sized pieces, in the order they are written. */
export function storyPieces(story: PreStory): StoryPiece[] {
  if (!story) return [];
  const out: StoryPiece[] = [];
  if (story.case?.trim()) out.push({ label: "The case", text: story.case.trim() });
  for (const k of (story.key_ideas ?? []).slice(0, 3)) if (k?.trim()) out.push({ label: "Key idea", text: k.trim() });
  const q = story.opening_question?.question?.trim();
  if (q) out.push({ label: "Opening question", text: q });
  return out;
}

const FUN = [
  "Brewing the case",
  "Casting the people",
  "Hiding a twist",
  "Sharpening the questions",
  "Stirring in a game",
  "Choosing tempting wrong answers",
  "Counting the minutes",
  "Laying out the clock",
];

const LOOKS = [
  { bg: "#1b4fb5", fg: "#ffffff" },
  { bg: "#c4307d", fg: "#ffffff" },
  { bg: "#fd9404", fg: "#021841" },
  { bg: "#ffd30c", fg: "#021841" },
  { bg: "#f44614", fg: "#021841" },
];

/** Confetti in the clock's own colours (CreateParts KIND_COLOUR). */
const CONFETTI = ["#5b8ff5", "#e55aa6", "#fd9404", "#ffd30c", "#f44614", "#e9efff"];

type Bubble = {
  id: number;
  text: string;
  piece?: number;
  look: number;
  born: number;
  ms: number;
};

type Burst = { id: number; at: number; dots: { angle: number; colour: string; size: number; reach: number }[] };

const STORY_MS = 2300;
const FUN_MS = 3400;
const GAP_MS = 450;

function burstOf(id: number, count: number): Burst {
  return {
    id,
    at: Date.now(),
    dots: Array.from({ length: count }, (_, k) => ({
      angle: (360 / count) * k + Math.random() * 18,
      colour: CONFETTI[k % CONFETTI.length],
      size: 10 + Math.round(Math.random() * 10),
      reach: 80 + Math.round(Math.random() * 12),
    })),
  };
}

/**
 * One bubble at a time inflates in the middle of the (still empty) clock,
 * then bursts into confetti in the clock's colours; when the first slide is
 * written the last one bursts big and the clock takes its place (Clark,
 * 11 Dec 2026: "building in the middle of the clock then they burst confetti
 * colours that are similar to the clock").
 */
export function PreClockBubbles({
  pieces,
  done,
  onPopped,
  onPop,
}: {
  pieces: StoryPiece[];
  /** The first slide is in: the last bubble bursts big. */
  done: boolean;
  /** How many story pieces have popped into the card. */
  onPopped: (count: number) => void;
  onPop?: (n: number) => void;
}) {
  const [bubble, setBubble] = useState<Bubble | null>(null);
  const [bursts, setBursts] = useState<Burst[]>([]);
  const state = useRef({ next: 0, fun: 0, piece: 0, popped: 0, poppedAt: 0, look: 0, bubble: null as Bubble | null });
  const piecesRef = useRef(pieces);
  piecesRef.current = pieces;
  const calls = useRef({ onPopped, onPop });
  calls.current = { onPopped, onPop };

  useEffect(() => {
    const s = state.current;
    const pop = (big: boolean) => {
      const b = s.bubble;
      s.bubble = null;
      setBubble(null);
      s.poppedAt = Date.now();
      setBursts((all) => [...all.filter((x) => Date.now() - x.at < 1200), burstOf(s.next++, big ? 30 : 16)]);
      if (b?.piece !== undefined) {
        s.popped = Math.max(s.popped, b.piece + 1);
        calls.current.onPopped(s.popped);
      }
      calls.current.onPop?.(s.next);
    };
    if (done) {
      pop(true);
      return;
    }
    const tick = () => {
      const now = Date.now();
      if (s.bubble && now - s.bubble.born >= s.bubble.ms) pop(false);
      if (!s.bubble && now - s.poppedAt > GAP_MS) {
        const story = piecesRef.current;
        const isStory = s.piece < story.length;
        s.bubble = {
          id: s.next++,
          text: isStory ? `${story[s.piece].label}: ${story[s.piece].text}` : FUN[s.fun++ % FUN.length],
          piece: isStory ? s.piece++ : undefined,
          look: s.look++ % LOOKS.length,
          born: now,
          ms: isStory ? STORY_MS : FUN_MS,
        };
        setBubble(s.bubble);
      }
    };
    tick();
    const t = window.setInterval(tick, 100);
    return () => window.clearInterval(t);
  }, [done]);

  const look = bubble ? LOOKS[bubble.look] : null;
  return (
    <div className="pointer-events-none absolute inset-0" aria-hidden="true">
      {bubble && look && (
        <div className="absolute top-1/2 left-1/2 h-[48%] w-[48%] -translate-x-1/2 -translate-y-1/2">
          <div
            key={bubble.id}
            className="pc-bubble grid h-full w-full place-items-center rounded-full p-[12%] text-center text-[14px] leading-snug font-semibold sm:text-[16px]"
            style={{
              background: look.bg,
              color: look.fg,
              boxShadow: "inset -10px -12px 0 rgba(0,0,0,.14), inset 10px 10px 0 rgba(255,255,255,.22)",
              ["--d" as string]: `${bubble.ms}ms`,
            }}
          >
            <span className="line-clamp-5">{bubble.text}</span>
          </div>
        </div>
      )}
      {bursts.map((b) => (
        <div key={b.id} className="absolute inset-0">
          {b.dots.map((d, k) => (
            <div key={k} className="absolute inset-0" style={{ transform: `rotate(${d.angle}deg)` }}>
              <span
                className="pc-fly absolute top-1/2 rounded-full"
                style={{ width: d.size, height: d.size, background: d.colour, ["--reach" as string]: `${d.reach}%` }}
              />
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

/** Beside the clock while the plan is written: the story, one popped piece at a time. */
export function PreStoryCard({ pieces, shown }: { pieces: StoryPiece[]; shown: number }) {
  const out = pieces.slice(0, shown);
  return (
    <article className="flex min-h-0 flex-col gap-4 overflow-hidden rounded-[26px] bg-[#0a2456] p-5" aria-live="polite">
      <div>
        <h3 className="m-0 text-[20px] font-extrabold text-white">The story</h3>
        <p className="m-0 mt-1 text-[13px] text-[#9fb0d6]">Fills in as the plan is written</p>
      </div>
      {out.map((p, n) => (
        <div key={n} className="pc-in">
          <p className="m-0 text-[11px] font-extrabold tracking-[0.08em] text-[#fd9404] uppercase">{p.label}</p>
          <p className="m-0 mt-1 text-[15px] leading-snug text-white">{p.text}</p>
        </div>
      ))}
    </article>
  );
}
