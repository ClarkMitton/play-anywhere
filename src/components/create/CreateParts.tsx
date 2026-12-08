// Parts of the Create page (/create): the look, the mode cards and the
// session clock. The brand kit (AGENTS.md): midnight ground, Titan One for
// the big words, Lexend for the rest, the activity colours for step kinds.

import type { ReactNode } from "react";
import { LessonThumb } from "@/components/library/LibraryCard";
import type { ContentDef } from "@/types/slot";
import type { ShapeId, StepKind } from "@/lib/shapedSession";

export const DISPLAY = {
  fontFamily: '"Titan One", "Lexend", system-ui, sans-serif',
  fontWeight: 400,
} as const;

/** The colour of each kind of step (border, dot and slice). */
export const KIND_COLOUR: Record<StepKind, string> = {
  slide: "#5b8ff5",
  talk: "#e55aa6",
  paper: "#fd9404",
  video: "#ffd30c",
  activity: "#f44614",
  check: "#e9efff",
};
export const KIND_NAME: Record<StepKind, string> = {
  slide: "Slide",
  talk: "Talk",
  paper: "Paper",
  video: "Video",
  activity: "On screens",
  check: "Check",
};
/** LEAD in the college poster's colours (on this page only; the big screen keeps green for right answers). */
export const PHASES = [
  ["Launch", "L", "#12d65a"],
  ["Establish", "E", "#2f8cff"],
  ["Apply", "A", "#a646d6"],
  ["Demonstrate", "D", "#f0312f"],
] as const;

/** What each mode is, for the cards (Clark, 8 Dec 2026). */
export const MODES: Record<
  ShapeId,
  { name: string; usp: string; goodFor: string; bg: string; ink: string }
> = {
  race: {
    name: "Head to head",
    usp: "Two teams, one scoreboard and a winner by the end.",
    goodFor: "Recaps before an assessment, flat afternoons, and topics with clear right answers.",
    bg: "#f44614",
    ink: "#ffffff",
  },
  talk: {
    name: "Talk it through",
    usp: "Learners argue it out, change their minds and explain why.",
    goodFor: "Care, ethics and customer situations, and building the confidence to speak up.",
    bg: "#c4307d",
    ink: "#ffffff",
  },
  make: {
    name: "Make and prove it",
    usp: "One real case runs the whole session, and everyone leaves having made something.",
    goodFor: "Vocational skills, procedures and safety, and work you can keep as evidence.",
    bg: "#fd9404",
    ink: "#021841",
  },
};

/** Animations and the few things Tailwind classes cannot say. Respects reduced motion. */
export function CreateStyles() {
  return (
    <style>{`
.cr-in{animation:cr-in .45s cubic-bezier(.2,.9,.2,1) both}
@keyframes cr-in{from{opacity:0;transform:translateY(18px)}}
.cr-deal{animation:cr-deal .6s cubic-bezier(.2,1.2,.3,1) both}
@keyframes cr-deal{from{opacity:0;transform:translateY(60px) rotate(var(--rot,0deg))}}
.cr-pop{animation:cr-pop .4s cubic-bezier(.2,1.4,.4,1) both}
@keyframes cr-pop{from{opacity:0;transform:scale(.6) translateY(12px)}}
.cr-squeeze{animation:cr-squeeze .75s cubic-bezier(.2,.8,.3,1) both;transform-origin:50% 100%}
@keyframes cr-squeeze{0%{opacity:0;transform:translateY(48px) scale(.22,1.9)}32%{opacity:1;transform:translateY(-26px) scale(1.32,.66)}52%{transform:translateY(8px) scale(.86,1.16)}70%{transform:translateY(-6px) scale(1.08,.93)}86%{transform:translateY(2px) scale(.98,1.02)}100%{transform:none}}
.cr-flip{animation:cr-flip .45s cubic-bezier(.2,1.2,.4,1)}
@keyframes cr-flip{from{transform:perspective(700px) rotateX(-70deg);opacity:.2}}
.cr-arc{transition:stroke-width .2s,stroke .3s;animation:cr-draw .5s ease-out both}
@keyframes cr-draw{from{stroke-dasharray:0 2000}}
.cr-blob{border-radius:58% 42% 55% 45%/48% 60% 40% 52%;animation:cr-drift 14s ease-in-out infinite alternate}
@keyframes cr-drift{to{transform:translate(24px,18px) rotate(24deg)}}
.cr-pulse{animation:cr-pulse 1.4s ease-in-out infinite}
@keyframes cr-pulse{50%{opacity:.35}}
.cr-push{box-shadow:0 5px 0 #a82c08;transition:transform .12s,box-shadow .12s}
.cr-push:hover{transform:translateY(-2px)}
.cr-push:active{transform:translateY(4px);box-shadow:0 1px 0 #a82c08}
.cr-lift{transition:transform .25s cubic-bezier(.2,1.4,.4,1)}
.cr-lift:hover{transform:translateY(-8px) rotate(-1deg)}
@media (prefers-reduced-motion: reduce){.cr-squeeze,.cr-in,.cr-deal,.cr-pop,.cr-flip,.cr-arc,.cr-blob,.cr-pulse{animation:none!important}.cr-lift:hover{transform:none}}
`}</style>
  );
}

export function ModeArt({ mode }: { mode: ShapeId }) {
  if (mode === "race")
    return (
      <svg viewBox="0 0 200 120" aria-hidden="true" className="h-[120px] w-auto">
        <rect x="8" y="46" width="70" height="66" rx="14" fill="#1b4fb5" />
        <rect x="122" y="26" width="70" height="86" rx="14" fill="#ffd30c" />
        <path d="M112 4 80 62h20l-12 52 40-68h-22z" fill="currentColor" />
      </svg>
    );
  if (mode === "talk")
    return (
      <svg viewBox="0 0 200 120" aria-hidden="true" className="h-[120px] w-auto">
        <rect x="12" y="10" width="108" height="66" rx="30" fill="currentColor" />
        <path d="M38 70 26 102l40-28z" fill="currentColor" />
        <rect x="86" y="44" width="102" height="60" rx="28" fill="#ffd30c" />
        <path d="M164 98l18 20-44-14z" fill="#ffd30c" />
      </svg>
    );
  return (
    <svg viewBox="0 0 200 120" aria-hidden="true" className="h-[120px] w-auto">
      <rect x="34" y="6" width="96" height="108" rx="10" fill="#f4f1ff" />
      <rect x="48" y="24" width="66" height="10" rx="5" fill="currentColor" />
      <rect x="48" y="46" width="52" height="8" rx="4" fill="currentColor" opacity=".45" />
      <rect x="48" y="62" width="62" height="8" rx="4" fill="currentColor" opacity=".45" />
      <circle cx="142" cy="78" r="36" fill="#c4307d" />
      <path
        d="m126 78 12 12 22-24"
        fill="none"
        stroke="#fff"
        strokeWidth="10"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** A row of choices: one pressed. */
export function Seg<T extends string>({
  label,
  value,
  options,
  onChange,
  names,
}: {
  label: string;
  value: T;
  options: readonly T[];
  onChange: (v: T) => void;
  names?: Partial<Record<T, string>>;
}) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap rounded-full bg-[#0a2456] p-1">
      {options.map((o) => (
        <button
          key={o}
          type="button"
          aria-pressed={value === o}
          onClick={() => onChange(o)}
          className={`rounded-full px-3.5 py-1.5 text-[13px] transition-colors focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-[#ffd30c] ${
            value === o
              ? "bg-[#f4f1ff] font-bold text-[#021841]"
              : "text-[#9fb0d6] hover:text-[#f4f1ff]"
          }`}
        >
          {names?.[o] ?? o}
        </button>
      ))}
    </div>
  );
}

export type ClockStep = { id: string; phase: string; mins: number; kind: StepKind; name: string };

/** The session as a clock: one slice per step, sized by minutes and coloured by kind, LEAD round the outside. */
export function SessionRing({
  steps,
  selected,
  onSelect,
}: {
  steps: ClockStep[];
  selected: string;
  onSelect: (id: string) => void;
}) {
  const total = steps.reduce((n, s) => n + s.mins, 0) || 1;
  const R = 140;
  const C = 2 * Math.PI * R;
  let t = 0;
  const arcs = steps.map((s, i) => {
    const len = Math.max(2, (s.mins / total) * C - 4);
    const ang = (t / total) * 360 - 90;
    t += s.mins;
    return (
      <circle
        key={s.id}
        className="cr-arc cursor-pointer"
        cx="190"
        cy="190"
        r={R}
        fill="none"
        stroke={KIND_COLOUR[s.kind]}
        strokeWidth={selected === s.id ? 52 : 38}
        strokeDasharray={`${len.toFixed(1)} 2000`}
        transform={`rotate(${ang.toFixed(1)} 190 190)`}
        style={{ animationDelay: `${i * 60}ms` }}
        onClick={() => onSelect(s.id)}
      >
        <title>{s.name}</title>
      </circle>
    );
  });
  let p = 0;
  const outer = PHASES.map(([name, letter, colour]) => {
    const m = steps.filter((s) => s.phase === name).reduce((n, s) => n + s.mins, 0);
    if (!m) return null;
    const r = 178;
    const c2 = 2 * Math.PI * r;
    const len = (m / total) * c2 - 8;
    const ang = (p / total) * 360 - 90;
    const mid = ((p + m / 2) / total) * 2 * Math.PI - Math.PI / 2;
    p += m;
    const x = 190 + r * Math.cos(mid);
    const y = 190 + r * Math.sin(mid);
    return (
      <g key={name}>
        <circle
          cx="190"
          cy="190"
          r={r}
          fill="none"
          stroke={colour}
          strokeWidth="7"
          strokeDasharray={`${len.toFixed(1)} 2000`}
          transform={`rotate(${ang.toFixed(1)} 190 190)`}
        />
        <circle cx={x} cy={y} r="11" fill={colour} />
        <text x={x} y={y + 4} textAnchor="middle" fontSize="11" fontWeight="800" fill="#021841">
          {letter}
        </text>
      </g>
    );
  });
  const i = Math.max(
    0,
    steps.findIndex((s) => s.id === selected),
  );
  return (
    <div className="relative mx-auto w-full max-w-[280px]">
      <svg
        viewBox="0 0 380 380"
        role="img"
        aria-label="The session as a clock: each slice is a step, sized by its minutes"
        className="block h-auto w-full"
      >
        {outer}
        {arcs}
      </svg>
      <div className="pointer-events-none absolute inset-[28%] flex flex-col items-center justify-center text-center">
        <b style={DISPLAY} className="text-[34px] leading-none">
          {steps[i]?.mins ?? total}
        </b>
        <small className="text-[11px] text-[#9fb0d6]">
          minutes · step {i + 1} of {steps.length}
        </small>
      </div>
    </div>
  );
}

/** The big screen at 16:9, drawn the way the library draws first slides. */
export function ScreenPreview({ content, label }: { content: unknown; label: string }) {
  return (
    <figure className="m-0 grid gap-1.5">
      <LessonThumb content={content as ContentDef} title={label} className="rounded-2xl" />
      <figcaption className="text-center text-[11px] uppercase tracking-[0.14em] text-[#9fb0d6]">
        {label}
      </figcaption>
    </figure>
  );
}

export function Panel({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-2xl bg-[#0a2456] p-4 ${className}`}>{children}</div>;
}
