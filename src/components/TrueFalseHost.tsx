// True or false on the big screen, the big way (Clark, 9 Dec 2026: "Reveal
// true or false"). Two huge halves, True in blue and False in flame (the
// answer colours on every screen). While the class answers only the number in
// shows, so nobody follows the crowd; Reveal fills each half to its share and
// lights the right one green (green is only ever the revealed right answer).

import type { ReactNode } from "react";
import { ActivityTag, BrandButton, BRAND, TF_TONES } from "@/components/BrandKit";
import { trueFalseSplit } from "@/lib/hostAnswers";

type Row = { participant_id?: string | null; screen_role?: string; response_data: { answer: number | string } };

const TITAN = { fontFamily: '"Titan One", "Lexend", sans-serif', fontWeight: 400 } as const;

export function TrueFalseHost({ text, correct, rows, revealed, onReveal }: {
  text?: string;
  /** The right answer, when the slide has one. */
  correct?: boolean;
  rows: Row[];
  revealed: boolean;
  onReveal: () => void;
}) {
  const { yes, no, total } = trueFalseSplit(rows);
  const right = typeof correct === "boolean" ? correct : null;
  const pct = (n: number) => (total ? Math.round((n / total) * 100) : 0);
  const gotIt = right === null ? null : right ? yes : no;

  const half = (side: boolean, n: number): ReactNode => {
    const tone = side ? TF_TONES.true : TF_TONES.false;
    const isRight = revealed && right === side;
    const dim = revealed && right !== null && right !== side;
    return (
      <div
        className="relative overflow-hidden flex flex-col items-center justify-center text-center transition-[opacity,transform] duration-500"
        style={{
          background: BRAND.navy2,
          borderRadius: "clamp(20px, 3vmin, 40px)",
          border: `clamp(4px, 0.7vmin, 9px) solid ${isRight ? BRAND.right : tone.bg}`,
          boxShadow: isRight ? `0 0 0 clamp(4px,0.6vmin,8px) ${BRAND.right}55, 0 0 6vmin ${BRAND.right}66` : undefined,
          opacity: dim ? 0.45 : 1,
          transform: isRight ? "scale(1.03)" : undefined,
        }}
      >
        {/* The class's share fills the half from the bottom, only once revealed. */}
        <div
          aria-hidden="true"
          className="absolute inset-x-0 bottom-0 transition-[height] duration-[1200ms] ease-out"
          style={{ height: revealed ? `${pct(n)}%` : "0%", background: isRight ? BRAND.right : tone.bg, opacity: isRight ? 0.95 : 0.85 }}
        />
        <div className="relative z-10 flex flex-col items-center gap-[1.2vmin] px-[2vmin]">
          <span
            className="grid place-items-center rounded-full"
            style={{ width: "clamp(56px, 11vmin, 140px)", height: "clamp(56px, 11vmin, 140px)", background: tone.bg, color: tone.fg, fontSize: "clamp(2rem, 6.4vmin, 5.4rem)", ...TITAN, lineHeight: 1 }}
          >
            {side ? "✓" : "✕"}
          </span>
          <span style={{ ...TITAN, fontSize: "clamp(2.6rem, 9vmin, 8rem)", lineHeight: 1, color: BRAND.ink, textShadow: `0 4px 0 ${BRAND.navy}` }}>
            {side ? "True" : "False"}
          </span>
          {revealed && (
            <span className="animate-slot-in font-extrabold tabular-nums" style={{ fontSize: "clamp(1.3rem, 4.2vmin, 3.4rem)", color: BRAND.ink, textShadow: `0 3px 0 ${BRAND.navy}` }}>
              {pct(n)}% · {n}
            </span>
          )}
          {isRight && (
            <span className="animate-slot-in rounded-full font-extrabold uppercase" style={{ background: BRAND.navy, color: BRAND.right, padding: "0.6vmin 2.4vmin", letterSpacing: ".08em", fontSize: "clamp(0.9rem, 2.4vmin, 1.8rem)" }}>
              ✓ The answer
            </span>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="h-screen w-full bg-stage flex flex-col items-center px-[6vw] pt-[11vh] pb-[14vh] gap-[3vh] overflow-hidden animate-slot-in">
      <ActivityTag kind="quiz">{revealed ? "True or false · The answer" : "True or false · Live"}</ActivityTag>
      {text && (
        <div className="shrink-0 font-extrabold text-center max-w-6xl leading-tight" style={{ fontSize: "clamp(1.5rem, 4.2vmin, 3.6rem)", textWrap: "balance" }}>
          {text}
        </div>
      )}
      <div className="grid min-h-0 w-full max-w-6xl flex-1 grid-cols-2 gap-[3vw]">
        {half(true, yes)}
        {half(false, no)}
      </div>
      <div className="flex shrink-0 items-center gap-[2vw]">
        {!revealed ? (
          <>
            <span className="font-extrabold tabular-nums" style={{ fontSize: "clamp(1.2rem, 3.4vmin, 2.6rem)" }}>
              {total} answer{total === 1 ? "" : "s"} in
            </span>
            <BrandButton onClick={onReveal} disabled={total === 0}>Reveal the answer</BrandButton>
          </>
        ) : (
          gotIt !== null && total > 0 && (
            <span className="animate-slot-in rounded-full font-extrabold" style={{ background: BRAND.right, color: BRAND.navy, padding: "1vmin 3vmin", fontSize: "clamp(1.2rem, 3.4vmin, 2.6rem)" }}>
              {pct(gotIt)}% got it right
            </span>
          )
        )}
      </div>
    </div>
  );
}
