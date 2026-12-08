// The library sheet's clock, step card and list. They mirror the Create page
// (components/create/SessionStage.tsx) so a saved session looks the way it did
// when it was made (Clark, 8 Dec 2026: "clock as USP"): one slice per step,
// sized by minutes and coloured by kind, LEAD round the outside; choosing a
// slice pops out its card. Read-only: swaps and edits happen in the designer.

import type { KeyboardEvent } from "react";
import type { ContentDef } from "@/types/slot";
import type { StepKind } from "@/lib/shapedSession";
import { DISPLAY, KIND_COLOUR, KIND_NAME, PHASES } from "@/components/create/CreateParts";
import { learnersDo } from "@/lib/library";
import { LessonThumb } from "./LibraryCard";

/** One step as the sheet draws it. */
export type ClockStep = {
  id: string;
  index: number;
  phase: string;
  mins: number;
  kind: StepKind;
  name: string;
  /** The activity's name from the Create bank, when the session was made there. */
  activity: string | null;
  host: ContentDef;
  learner: ContentDef;
  teacherSays: string;
};

const phaseOf = (phase: string) => PHASES.find((p) => p[0] === phase);

/** The clock. Each slice is a button; the chosen one pops out. */
export function LibraryClock({ steps, selected, onSelect }: { steps: ClockStep[]; selected: number; onSelect: (i: number) => void }) {
  const total = steps.reduce((n, s) => n + s.mins, 0) || 1;
  const R = 150;
  const W = 54;
  const C = 2 * Math.PI * R;
  let t = 0;
  const sel = steps[selected] ?? steps[0];
  const key = (e: KeyboardEvent, i: number) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      onSelect(i);
    } else if (e.key === "ArrowRight" || e.key === "ArrowDown") {
      e.preventDefault();
      onSelect((i + 1) % steps.length);
      focusSlice((i + 1) % steps.length);
    } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
      e.preventDefault();
      onSelect((i - 1 + steps.length) % steps.length);
      focusSlice((i - 1 + steps.length) % steps.length);
    }
  };
  const slices = steps.map((s, n) => {
    const len = Math.max(2, (s.mins / total) * C - 5);
    const start = (t / total) * 360 - 90;
    const mid = ((t + s.mins / 2) / total) * 2 * Math.PI - Math.PI / 2;
    t += s.mins;
    const on = n === selected;
    const out = on ? 12 : 0;
    const dx = Math.cos(mid) * out;
    const dy = Math.sin(mid) * out;
    return (
      <g
        key={s.id}
        id={`lib-slice-${n}`}
        role="button"
        tabIndex={on ? 0 : -1}
        aria-pressed={on}
        aria-label={`Step ${n + 1}: ${s.name}, ${s.mins} minutes`}
        onClick={() => onSelect(n)}
        onKeyDown={(e) => key(e, n)}
        className="cursor-pointer outline-none [&:focus-visible_circle]:stroke-[#ffd30c]"
        style={{ transform: `translate(${dx}px, ${dy}px)`, transition: "transform .35s cubic-bezier(.2,1.6,.4,1)" }}
      >
        <title>{s.name}</title>
        <circle
          className="cr-arc"
          cx="200"
          cy="200"
          r={R}
          fill="none"
          stroke={KIND_COLOUR[s.kind]}
          strokeWidth={on ? W + 14 : W}
          strokeDasharray={`${len.toFixed(1)} 2000`}
          transform={`rotate(${start.toFixed(1)} 200 200)`}
          style={{ animationDelay: `${n * 55}ms`, opacity: on ? 1 : 0.9 }}
        />
        {len > 18 && (
          <text
            x={200 + R * Math.cos(mid)}
            y={200 + R * Math.sin(mid) + 5}
            textAnchor="middle"
            fontSize="14"
            fontWeight="800"
            fill="#021841"
            style={{ pointerEvents: "none" }}
          >
            {n + 1}
          </text>
        )}
      </g>
    );
  });
  let p = 0;
  const lead = PHASES.map(([name, letter, colour]) => {
    const m = steps.filter((s) => s.phase === name).reduce((n, s) => n + s.mins, 0);
    if (!m) return null;
    const r = 196;
    const c2 = 2 * Math.PI * r;
    const len = (m / total) * c2 - 10;
    const ang = (p / total) * 360 - 90;
    const mid = ((p + m / 2) / total) * 2 * Math.PI - Math.PI / 2;
    p += m;
    const x = 200 + r * Math.cos(mid);
    const y = 200 + r * Math.sin(mid);
    return (
      <g key={name} aria-hidden="true">
        <circle
          cx="200"
          cy="200"
          r={r}
          fill="none"
          stroke={colour}
          strokeWidth="6"
          strokeLinecap="round"
          strokeDasharray={`${len.toFixed(1)} 2000`}
          transform={`rotate(${ang.toFixed(1)} 200 200)`}
        />
        <circle cx={x} cy={y} r="13" fill={colour} />
        <text x={x} y={y + 5} textAnchor="middle" fontSize="13" fontWeight="800" fill="#021841">
          {letter}
        </text>
      </g>
    );
  });
  return (
    <div className="flex flex-col items-center justify-center gap-2">
      <div className="relative aspect-square w-full max-w-[min(100%,460px,58vh)]">
        <svg
          viewBox="-12 -12 424 424"
          role="group"
          aria-label="The session as a clock. Each slice is a step: choose one to see it. Arrow keys move between steps."
          className="block h-full w-full overflow-visible"
        >
          {lead}
          {slices}
        </svg>
        <div className="pointer-events-none absolute inset-[30%] flex flex-col items-center justify-center text-center">
          <small className="text-[11px] uppercase tracking-[0.14em] text-[#9fb0d6]">Step {selected + 1}</small>
          <b style={DISPLAY} className="text-[clamp(28px,4vw,48px)] leading-none">
            {sel?.mins}
            <span className="text-[0.4em]"> min</span>
          </b>
          <span className="mt-1 line-clamp-2 text-[13px] leading-tight text-[#f4f1ff]">{sel?.name}</span>
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-center gap-x-3.5 gap-y-1 text-xs text-[#9fb0d6]">
        <span>
          {steps.length} steps · {total} minutes · click a slice
        </span>
        {(Object.keys(KIND_NAME) as StepKind[])
          .filter((k) => steps.some((s) => s.kind === k))
          .map((k) => (
            <span key={k} className="inline-flex items-center gap-1.5">
              <i className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: KIND_COLOUR[k] }} />
              {KIND_NAME[k]}
            </span>
          ))}
      </div>
    </div>
  );
}

function focusSlice(i: number) {
  requestAnimationFrame(() => (document.getElementById(`lib-slice-${i}`) as unknown as HTMLElement | null)?.focus());
}

/** The card that pops out of the clock: one step, what is on the big screen, what learners do, what you say. */
export function StepPanel({ step, count, onPrev, onNext }: { step: ClockStep; count: number; onPrev: () => void; onNext: () => void }) {
  const [, letter, colour] = phaseOf(step.phase) ?? ["", "·", "#27407c"];
  return (
    <article
      className="animate-in fade-in zoom-in-95 duration-300 motion-reduce:animate-none flex min-h-0 flex-col gap-3 overflow-hidden rounded-[26px] border-t-[6px] bg-[#021841] p-4"
      style={{ borderColor: KIND_COLOUR[step.kind] }}
      aria-live="polite"
    >
      <div className="flex items-center gap-2">
        <b className="grid h-7 w-7 place-items-center rounded-[9px] text-sm font-extrabold text-[#021841]" style={{ background: colour }}>
          {letter}
        </b>
        <span className="text-[13px] text-[#9fb0d6]">
          Step {step.index + 1} of {count}
          {step.phase ? ` · ${step.phase}` : ""} · {step.mins} min
        </span>
        <span className="ml-auto flex gap-1">
          <button type="button" onClick={onPrev} aria-label="Step before" className="grid h-8 w-8 place-items-center rounded-full bg-[#13306b] hover:bg-[#1b4fb5] focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-[#ffd30c]">
            ‹
          </button>
          <button type="button" onClick={onNext} aria-label="Next step" className="grid h-8 w-8 place-items-center rounded-full bg-[#13306b] hover:bg-[#1b4fb5] focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-[#ffd30c]">
            ›
          </button>
        </span>
      </div>
      <div>
        <small className="flex items-center gap-1.5 text-xs font-semibold" style={{ color: KIND_COLOUR[step.kind] }}>
          <i className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: KIND_COLOUR[step.kind] }} />
          {step.activity ?? KIND_NAME[step.kind]}
        </small>
        <h3 style={DISPLAY} className="m-0 text-[clamp(20px,2.2vw,28px)] leading-[1.1] text-balance">
          {step.name}
        </h3>
      </div>
      <LessonThumb content={step.host} title={step.name} className="rounded-2xl" />
      <dl className="m-0 grid gap-1.5 text-[13.5px] leading-snug">
        <div>
          <dt className="text-[11px] uppercase tracking-[0.14em] text-[#9fb0d6]">Learners</dt>
          <dd className="m-0 line-clamp-2">{learnersDo(step.learner)}</dd>
        </div>
        {step.teacherSays && (
          <div>
            <dt className="text-[11px] uppercase tracking-[0.14em] text-[#9fb0d6]">You say</dt>
            <dd className="m-0 line-clamp-4">{step.teacherSays}</dd>
          </div>
        )}
      </dl>
    </article>
  );
}

/** Every step, under its LEAD phase, in four columns (as the Create page's List). */
export function StepList({ steps, onOpen }: { steps: ClockStep[]; onOpen: (i: number) => void }) {
  const known = new Set<string>(PHASES.map((p) => p[0]));
  const groups: [string, string, string][] = [...PHASES.map((p) => [...p] as [string, string, string])];
  if (steps.some((s) => !known.has(s.phase))) groups.push(["Other", "·", "#27407c"]);
  return (
    <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-4">
      {groups.map(([phase, letter, colour]) => {
        const inPhase = steps.filter((s) => (phase === "Other" ? !known.has(s.phase) : s.phase === phase));
        if (!inPhase.length) return null;
        return (
          <section key={phase}>
            <h4 className="m-0 mb-2 flex items-center gap-2 text-[15px]">
              <b className="grid h-7 w-7 place-items-center rounded-[9px] font-extrabold text-[#021841]" style={{ background: colour }}>
                {letter}
              </b>
              {phase}
              <span className="text-[13px] font-normal text-[#9fb0d6]">{inPhase.reduce((n, s) => n + s.mins, 0)} min</span>
            </h4>
            <div className="grid gap-2">
              {inPhase.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => onOpen(s.index)}
                  className="rounded-2xl bg-[#021841] p-3 text-left transition-transform hover:-translate-y-0.5 focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-[#ffd30c]"
                  style={{ borderLeft: `5px solid ${KIND_COLOUR[s.kind]}` }}
                >
                  <small className="block text-xs text-[#9fb0d6]">
                    {s.index + 1}. {s.activity ?? KIND_NAME[s.kind]} · {s.mins} min
                  </small>
                  <b className="text-[14.5px] font-semibold">{s.name}</b>
                </button>
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}
