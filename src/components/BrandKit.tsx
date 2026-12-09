// The brand kit's shared pieces for activity screens (see the brand kit note
// in AGENTS.md). Every colour comes from public/learning_background.jpg.
//
// Each kind of activity has its own colour, shown in a small label in the top
// left corner, so the room can tell what kind of moment it is before reading:
// vote royal blue, quiz flame, ideas magenta, time amber, spot-it lightbulb.
// Answers always take the same four colours in the same order (A blue,
// B flame, C amber, D magenta) on the big screen, the touch screens and the
// tablets, so "the orange one" means the same answer everywhere.

import type { CSSProperties, ReactNode } from "react";

export const BRAND = {
  navy: "#021841",
  navy2: "#0a2456",
  navy3: "#13306b",
  blue: "#1b4fb5",
  blueHi: "#8fb2ff",
  orange: "#f44614",
  orangeHi: "#ff8a66",
  amber: "#fd9404",
  magenta: "#c4307d",
  magentaHi: "#f07ab6",
  bulb: "#ffd30c",
  cream: "#fff4e3",
  ink: "#f4f1ff",
  right: "#3fbf7f",
} as const;

/** The softly uneven blob from the background, as a border radius. */
export const BLOB_RADIUS = "47% 53% 61% 39% / 45% 39% 61% 55%";

/** Answer A, B, C, D… colours: background and the text that reads on it. */
export const OPTION_TONES = [
  { bg: BRAND.blue, fg: "#ffffff", hi: BRAND.blueHi },
  { bg: BRAND.orange, fg: "#ffffff", hi: BRAND.orangeHi },
  { bg: BRAND.amber, fg: BRAND.navy, hi: BRAND.amber },
  { bg: BRAND.magenta, fg: "#ffffff", hi: BRAND.magentaHi },
] as const;
export const optionTone = (i: number) => OPTION_TONES[i % OPTION_TONES.length];
export const letter = (i: number) => String.fromCharCode(65 + i);

/** True is always royal blue and False always flame, on every screen. */
export const TF_TONES = { true: OPTION_TONES[0], false: OPTION_TONES[1] } as const;

/** Blue v Red, in the brand's blue and flame. */
export const TEAM_TONES = {
  blue: { bg: BRAND.blue, hi: BRAND.blueHi, name: "Blue team" },
  red: { bg: BRAND.orange, hi: BRAND.orangeHi, name: "Red team" },
} as const;

export type ActivityKind = "vote" | "quiz" | "ideas" | "time" | "spot" | "teach";
export const KIND_TONES: Record<ActivityKind, { bg: string; hi: string }> = {
  vote: { bg: BRAND.blue, hi: BRAND.blueHi },
  quiz: { bg: BRAND.orange, hi: BRAND.orangeHi },
  ideas: { bg: BRAND.magenta, hi: BRAND.magentaHi },
  time: { bg: BRAND.amber, hi: BRAND.amber },
  spot: { bg: BRAND.bulb, hi: BRAND.bulb },
  teach: { bg: BRAND.amber, hi: BRAND.amber },
};

/**
 * The small label in the top left corner: a blob in the activity's colour and
 * a word or two. It sits on a midnight pill so it reads over the corner blob.
 * The screen it sits on must be positioned (bg-stage and bg-focus are).
 */
export function ActivityTag({ kind, children, className = "" }: { kind: ActivityKind; children: ReactNode; className?: string }) {
  const tone = KIND_TONES[kind];
  return (
    <div
      className={`absolute z-10 flex items-center gap-[1.2vmin] rounded-full font-bold uppercase ${className}`}
      style={{
        left: "max(2.4vmin, 12px)", top: "max(2.4vmin, 12px)", background: BRAND.navy, color: tone.hi,
        padding: "0.8vmin 2vmin 0.8vmin 1vmin", fontSize: "clamp(0.7rem, 1.9vmin, 1.25rem)", letterSpacing: "0.09em",
      }}
    >
      <span aria-hidden="true" style={{ width: "1.9em", height: "1.9em", borderRadius: BLOB_RADIUS, background: tone.bg, display: "block" }} />
      {children}
    </div>
  );
}

/** A letter or number in a small blob. */
export function BlobMark({ children, bg, fg, size = "1.9em", style }: { children?: ReactNode; bg: string; fg: string; size?: string; style?: CSSProperties }) {
  return (
    <span aria-hidden="true" className="shrink-0 grid place-items-center font-extrabold"
      style={{ width: size, height: size, borderRadius: BLOB_RADIUS, background: bg, color: fg, ...style }}>
      {children}
    </span>
  );
}

/**
 * An answer button filled in its answer colour, with its letter in a blob.
 * `big` is the tile for short answers (Yes, No, Red, Blue); otherwise a row
 * that wraps whole sentences. The chosen one gets a light ring; the others
 * fade a little so the choice is obvious.
 */
export function AnswerButton({ index, children, onClick, chosen, faded, disabled, big = false, label }: {
  index: number; children: ReactNode; onClick?: () => void; chosen?: boolean; faded?: boolean; disabled?: boolean; big?: boolean;
  /** Replaces the letter in the blob (e.g. ✓ for True). */
  label?: ReactNode;
}) {
  const tone = optionTone(index);
  return (
    <button type="button" onClick={onClick} disabled={disabled} aria-pressed={chosen}
      className={`fx-pop w-full flex items-center text-left font-bold transition-all duration-150 active:scale-[0.98] disabled:cursor-default ${big ? "flex-col justify-center text-center" : ""}`}
      style={{
        ["--i" as string]: index,
        background: tone.bg, color: tone.fg, borderRadius: "clamp(14px, 2.6vmin, 28px)",
        gap: big ? "1.4vmin" : "clamp(10px, 2vmin, 20px)",
        padding: big ? "clamp(14px, 3vmin, 30px)" : "clamp(10px, 1.8vmin, 18px) clamp(12px, 2.4vmin, 24px)",
        minHeight: big ? "clamp(6rem, 20vmin, 12rem)" : "clamp(3.4rem, 9.5vmin, 5.6rem)",
        fontSize: big ? "clamp(1.4rem, 4.6vmin, 3rem)" : "clamp(1.05rem, 3vmin, 1.8rem)",
        lineHeight: 1.25,
        boxShadow: chosen ? `0 0 0 clamp(4px, 0.8vmin, 8px) ${BRAND.ink}` : "none",
        transform: chosen ? "scale(1.02)" : undefined,
        opacity: faded ? 0.45 : 1,
      }}>
      <BlobMark bg="rgba(255,255,255,0.92)" fg={BRAND.navy} size={big ? "1.7em" : "1.9em"}>{label ?? letter(index)}</BlobMark>
      <span className="min-w-0 break-words">{children}</span>
    </button>
  );
}

/** Three pulsing dots in blue, flame and amber: "waiting for something". */
export function WaitDots() {
  return (
    <div className="flex gap-2 justify-center" aria-hidden="true">
      {[BRAND.blue, BRAND.orange, BRAND.amber].map((c, i) => (
        <span key={c} className="rounded-full animate-pulse" style={{ width: "clamp(8px, 1.4vmin, 14px)", height: "clamp(8px, 1.4vmin, 14px)", background: c, animationDelay: `${i * 200}ms` }} />
      ))}
    </div>
  );
}

/**
 * A midnight panel for the full background (waiting, thanks): the words sit
 * on it so they never cross the artwork.
 */
export function HeroPanel({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <div className={`flex flex-col items-center text-center ${className}`}
      style={{ background: "rgba(2,24,65,0.86)", borderRadius: "clamp(20px, 4vmin, 44px)", padding: "clamp(22px, 5vmin, 56px) clamp(26px, 7vmin, 80px)", gap: "clamp(12px, 2.4vmin, 24px)" }}>
      {children}
    </div>
  );
}

/** The amber pill button used to send an answer or move on. */
export function BrandButton({ children, onClick, disabled, className = "", tone = BRAND.amber, fg = BRAND.navy }: {
  children: ReactNode; onClick?: () => void; disabled?: boolean; className?: string; tone?: string; fg?: string;
}) {
  return (
    <button type="button" onClick={onClick} disabled={disabled}
      className={`rounded-full font-extrabold transition-all active:scale-[0.97] disabled:opacity-35 disabled:cursor-default ${className}`}
      style={{ background: tone, color: fg, padding: "clamp(12px, 1.8vmin, 20px) clamp(28px, 5vmin, 56px)", fontSize: "clamp(1rem, 2.6vmin, 1.6rem)" }}>
      {children}
    </button>
  );
}
