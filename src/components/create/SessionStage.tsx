// The Create page after the topic and mode are chosen: the building screen,
// and the finished session. The clock is the page (Clark, 8 Dec 2026): it fills
// the window with no scrolling, every slice is a step, and clicking one pops
// out its card, with its three activities to choose between. The full list
// and the printed resources are tabs of their own.

import { Link } from "@tanstack/react-router";
import { PreClockBubbles, PreStoryCard, storyPieces } from "./PreClock";
import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { LessonThumb } from "@/components/library/LibraryCard";
import type { ContentDef } from "@/types/slot";
import {
  activityById,
  planSession,
  type CreateReply,
  type ShapeId,
  type StepKind,
  type TopicType,
} from "@/lib/shapedSession";
import { choicesOf, isOfferedSwap, printablesFor, type Picks } from "@/lib/createSession";
import type { SessionPlan } from "../../../supabase/functions/_shared/sessionPlan";
import { ownChoice, PROTECTED_STEPS, readLink, readTime } from "@/lib/createEdits";
import type { checkWithPicks } from "@/lib/createSession";
import { DISPLAY, KIND_COLOUR, KIND_NAME, MODES, PHASES } from "./CreateParts";
import { MadePages } from "./MadePages";

// ── Sound ─────────────────────────────────────────────────────────────────
// A short synthesised pop (no sound files). Off switch remembered per browser.

const SOUND_KEY = "create:sound";
let audio: AudioContext | null = null;

export function soundOn(): boolean {
  try {
    return localStorage.getItem(SOUND_KEY) !== "off";
  } catch {
    return true;
  }
}

export function setSound(on: boolean) {
  try {
    localStorage.setItem(SOUND_KEY, on ? "on" : "off");
  } catch {
    /* not remembered */
  }
}

/** A cartoon pop: a quick rise in pitch, then a drop, with a soft click. `n` nudges the pitch up. */
export function playPop(n = 0) {
  if (typeof window === "undefined" || !soundOn()) return;
  try {
    const Ctx =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    audio ??= new Ctx();
    if (audio.state === "suspended") void audio.resume();
    const t = audio.currentTime + 0.01;
    const base = 300 * Math.pow(2, Math.min(n, 16) / 24);
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(base * 0.6, t);
    osc.frequency.exponentialRampToValueAtTime(base * 2.6, t + 0.035);
    osc.frequency.exponentialRampToValueAtTime(base * 1.1, t + 0.13);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.22, t + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
    osc.connect(gain).connect(audio.destination);
    osc.start(t);
    osc.stop(t + 0.18);
  } catch {
    /* no sound available */
  }
}

export function SoundToggle() {
  const [on, setOn] = useState(true);
  useEffect(() => setOn(soundOn()), []);
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={() => {
        setSound(!on);
        setOn(!on);
        if (!on) setTimeout(() => playPop(4), 30);
      }}
      title={on ? "Sound on" : "Sound off"}
      className="rounded-full px-3 py-1.5 text-[13px] text-[#9fb0d6] hover:text-[#f4f1ff]"
    >
      {on ? "🔊 Sound" : "🔈 Muted"}
    </button>
  );
}

// ── Building ──────────────────────────────────────────────────────────────

export type BuildPhase = "clip" | "writing" | "swaps" | "finishing";
export type BuildProgress = { phase: BuildPhase; steps: number; note: string; swapsLeft: number };

/** What a server activity line means for the building screen. */
export function readActivity(text: string, p: BuildProgress): BuildProgress {
  if (/^swaps:(\d+)/.test(text)) return { ...p, phase: "swaps", swapsLeft: Number(RegExp.$1) };
  if (/^Looking for a clip/.test(text))
    return { ...p, phase: "clip", note: "Looking for a short video…" };
  if (
    /Supadata|transcript service|No clip|Nothing found|not set up|search failed|read 0 transcripts/i.test(
      text,
    )
  )
    return { ...p, note: "No usable video this time, so the session teaches without one." };
  const m = /read (\d+) transcript/.exec(text);
  if (m) return { ...p, note: `Found ${m[1]} video${m[1] === "1" ? "" : "s"} it can use.` };
  return p;
}

export function Building({
  shape,
  length,
  printed,
  topicType,
  title,
  progress,
}: {
  shape: ShapeId;
  length: 30 | 45 | 60 | 90;
  printed: boolean;
  topicType?: TopicType;
  title: string;
  progress: BuildProgress;
}) {
  const plan = useMemo(
    () => planSession(shape, length, { topicType, printed }),
    [shape, length, printed, topicType],
  );
  const total = plan.length;
  const steps = Math.min(progress.steps, total);
  const [secs, setSecs] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setSecs((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, []);
  const heard = useRef(0);
  useEffect(() => {
    while (heard.current < steps) playPop(heard.current++);
  }, [steps]);
  const pct =
    progress.phase === "clip"
      ? 4
      : progress.phase === "writing"
        ? 8 + Math.round((80 * steps) / total)
        : progress.phase === "swaps"
          ? 92
          : 99;
  const label =
    progress.phase === "clip"
      ? "Looking for a short video"
      : progress.phase === "writing"
        ? steps
          ? `Writing step ${Math.min(steps + 1, total)} of ${total}`
          : "Choosing the activities"
        : progress.phase === "swaps"
          ? `Writing the last swap${progress.swapsLeft === 1 ? "" : "s"}`
          : "Putting it together";
  return (
    <section
      className="cr-in flex min-h-[560px] flex-col items-center justify-center gap-6 text-center"
      aria-live="polite"
    >
      <span
        className="rounded-full px-3 py-1 text-xs font-bold"
        style={{ background: MODES[shape].bg, color: MODES[shape].ink }}
      >
        {MODES[shape].name}
      </span>
      <h2
        style={DISPLAY}
        className="m-0 max-w-[20ch] text-[clamp(28px,4.4vw,52px)] leading-[1.05] text-balance"
      >
        {title}
      </h2>
      <ol className="m-0 flex max-w-[860px] list-none flex-wrap justify-center gap-3 p-0">
        {plan.map((p, i) => {
          const done = i < steps;
          const colour = PHASES.find((x) => x[0] === p.phase)?.[2];
          return (
            <li
              key={`${p.id}-${done}`}
              className={`rounded-2xl border-b-[6px] px-4 py-2.5 text-[17px] font-semibold ${done ? "cr-squeeze bg-[#13306b] text-[#f4f1ff]" : "bg-[#0a2456] text-[#9fb0d6] opacity-35"}`}
              style={{ borderColor: colour }}
            >
              {p.label}
            </li>
          );
        })}
      </ol>
      <div className="w-full max-w-[560px]">
        <div className="mb-2 flex items-baseline justify-between text-sm">
          <b>{label}…</b>
          <span className="text-[#9fb0d6] tabular-nums">
            {pct}% · {Math.floor(secs / 60)}:{String(secs % 60).padStart(2, "0")}
          </span>
        </div>
        <div
          className="h-3 overflow-hidden rounded-full bg-[#0a2456]"
          role="progressbar"
          aria-valuenow={pct}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label={label}
        >
          <div
            className="h-full rounded-full bg-[#fd9404] transition-[width] duration-700 ease-out"
            style={{ width: `${pct}%` }}
          />
        </div>
        <p className="mt-3 mb-0 min-h-[1.4em] text-sm text-[#9fb0d6]">
          {progress.note ||
            "Usually about a minute. Each main step gets three activities to choose from."}
        </p>
      </div>
    </section>
  );
}

// ── The session ───────────────────────────────────────────────────────────

type Slot = Record<string, unknown>;
type View = "clock" | "list" | "print" | "story";

const kindOf = (c: Slot): StepKind =>
  (c.kind as StepKind) in KIND_COLOUR ? (c.kind as StepKind) : "slide";

/** What a learner screen asks them to do, in a line. */
function learnersSee(c: unknown): string {
  const s = (c ?? {}) as Record<string, unknown>;
  const names: Record<string, string> = {
    voting: "Vote",
    word_cloud: "Send a word",
    padlet: "Post on the message wall",
    whiteboard: "Draw and send",
    wheel_spinner: "The wheel",
    quiz_buzzer: "Buzzer",
    question_round: "Answer the questions",
    multiple_choice: "Answer",
    designed_slide: "Read and talk",
    match_sort: "Drag and drop",
    rank_order: "Put in order",
    closest_number: "Closest answer wins",
    pairs_game: "Pairs",
    anagram: "Anagrams",
  };
  const what = String(s.question ?? s.prompt ?? s.title ?? s.text ?? "");
  const qs = Array.isArray(s.questions) ? ` (${s.questions.length} questions)` : "";
  return `${names[String(s.type)] ?? "On screen"}${qs}${what ? `: ${what}` : ""}`;
}

export function SessionView({
  reply,
  shape,
  level,
  length,
  picks,
  setPicks,
  selected,
  setSelected,
  check,
  saving,
  saved,
  isAdmin,
  onSave,
  onRetry,
  finding = false,
  onTryPhoto,
  swapsPending = false,
  swapsFailed = false,
  writing = false,
  clipNote = null,
  edits,
  onRetryStep,
  story = null,
  nowLine = null,
}: {
  reply: CreateReply;
  shape: ShapeId;
  level: string;
  length: number;
  picks: Picks;
  setPicks: (p: Picks) => void;
  selected: string;
  setSelected: (id: string) => void;
  check: ReturnType<typeof checkWithPicks>;
  saving: string | null;
  saved: string | null;
  isAdmin: boolean;
  onSave: () => void;
  onRetry: () => void;
  /** Photos are being looked for now. */
  finding?: boolean;
  /** Look for another photo for this step's big screen (or try again after a miss). */
  onTryPhoto?: (step: string) => void;
  /** The swaps are written after the session shows (lesson-agent "swaps"). */
  swapsPending?: boolean;
  swapsFailed?: boolean;
  /** The clock is drawn from the plan; the slides are still being written. */
  writing?: boolean;
  /** Why the session has no clip (the clip search's own words). */
  clipNote?: string | null;
  /** The tutor's own changes to a step (createEdits.ts); absent in sample mode. */
  edits?: SessionEdits;
  /** Ask for one step's slide again (a step whose slide did not write). */
  onRetryStep?: (step: string) => void;
  /** The plan: the case and its people, the key ideas, the opening question (shown as "The story"). */
  story?: SessionPlan | null;
  /** What is being written now, one line, while the slides are written. */
  nowLine?: string | null;
}) {
  const [view, setView] = useState<View>("clock");
  const [bump, setBump] = useState(0);
  // The gap a "+" on the clock was pressed in (the step before it): a new step
  // of its own is drawn there and the panel becomes its blank form.
  const [addAfter, setAddAfter] = useState<string | null>(null);
  const data = reply.data as { lesson?: { title?: string; description?: string }; slots?: Slot[] };
  const slots = data.slots ?? [];
  const planOf = (id: string) => reply.plan.find((p) => p.id === id);
  const current = (s: Slot) => choicesOf(s)[picks[String(s.step)] ?? 0] ?? choicesOf(s)[0];
  const printables = printablesFor(reply.data, picks);
  const i = Math.max(
    0,
    slots.findIndex((s) => s.step === selected),
  );
  const adding = edits?.can && addAfter && slots.some((s) => String(s.step) === addAfter) ? addAfter : null;
  // The pre-clock (PreClock.tsx): while the slides are being written and none
  // has landed yet, bubbles inflate over the clock and pop; it lingers a
  // moment after the first slide so the last bubbles can pop.
  const noneWritten = slots.length > 0 && slots.every((s) => s.pending && !s.written);
  const preLive = writing && noneWritten;
  const [preShown, setPreShown] = useState(false);
  // The clock bursts out of the last pop (pc-burst), once.
  const [burst, setBurst] = useState(false);
  const [popped, setPopped] = useState(0);
  useEffect(() => {
    if (preLive) {
      setPreShown(true);
      return;
    }
    if (!preShown) return;
    const t = window.setTimeout(() => {
      setPreShown(false);
      setBurst(true);
    }, 650);
    const u = window.setTimeout(() => setBurst(false), 1300);
    return () => {
      window.clearTimeout(t);
      window.clearTimeout(u);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [preLive]);
  useEffect(() => {
    if (preLive) setPopped(0);
  }, [preLive]);
  const pieces = storyPieces(story);
  const go = (id: string) => {
    setAddAfter(null);
    if (id === selected) return;
    setSelected(id);
    setBump((b) => b + 1);
    playPop(slots.findIndex((s) => s.step === id));
  };
  const choose = (step: string, n: number) => {
    setPicks({ ...picks, [step]: n });
    setBump((b) => b + 1);
    playPop(8 + n);
  };

  if (!check.draft)
    return (
      <section className="cr-in mx-auto mt-16 max-w-[640px] text-center">
        <h2 style={DISPLAY} className="m-0 text-[34px]">
          This one did not come out right
        </h2>
        <p className="text-[#9fb0d6]">
          The AI wrote something the screens cannot show. Building it again usually works.
        </p>
        <button
          type="button"
          onClick={onRetry}
          className="cr-push mt-3 rounded-[14px] bg-[#f44614] px-6 py-3 font-bold text-white"
        >
          Build it again
        </button>
      </section>
    );

  return (
    <section className="cr-in flex min-h-0 flex-1 flex-col">
      <header className="mt-3 mb-3 flex flex-wrap items-end gap-x-5 gap-y-3">
        <div className="min-w-0 flex-1">
          <span
            className="mb-1 inline-block rounded-full px-3 py-0.5 text-xs font-bold"
            style={{ background: MODES[shape].bg, color: MODES[shape].ink }}
          >
            {MODES[shape].name} · {level} · {length} min
          </span>
          <h1
            style={DISPLAY}
            className="m-0 truncate text-[clamp(24px,3vw,38px)] leading-[1.1]"
            title={data.lesson?.title}
          >
            {data.lesson?.title}
          </h1>
          {clipNote && (
            // Staff get plain words; the search's own reason stays on hover and in ai_notes.create.clip_note.
            <p className="m-0 mt-0.5 text-[12px] text-[#ffcf86]" title={`Why: ${clipNote}`}>
              I couldn't find a clip that suits this session. If you have one, pick a step and press "Use my own link".
            </p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <div role="tablist" aria-label="Show" className="flex rounded-full bg-[#0a2456] p-1">
            {(
              [
                ["clock", "Clock"],
                ["list", "List"],
                ["print", `Printed resources${printables.length ? ` (${printables.length})` : ""}`],
                ...(story ? [["story", "The story"]] : []),
              ] as [View, string][]
            ).map(([v, name]) => (
              <button
                key={v}
                role="tab"
                type="button"
                aria-selected={view === v}
                onClick={() => setView(v)}
                className={`rounded-full px-3.5 py-1.5 text-[13px] ${view === v ? "bg-[#f4f1ff] font-bold text-[#021841]" : "text-[#9fb0d6] hover:text-[#f4f1ff]"}`}
              >
                {name}
              </button>
            ))}
          </div>
          {saved ? (
            <SavedActions id={saved} isAdmin={isAdmin} />
          ) : (
            <button
              type="button"
              onClick={onSave}
              disabled={!!saving}
              className="cr-push rounded-[14px] bg-[#f44614] px-5 py-2.5 font-bold text-white disabled:opacity-70"
            >
              {saving ?? "Save to my library"}
            </button>
          )}
        </div>
      </header>

      {nowLine && (
        <div className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl bg-[#0a2456] px-3 py-2 text-[13px]" aria-live="polite">
          <i className="cr-pulse inline-block h-2 w-2 shrink-0 rounded-full bg-[#ffd30c]" />
          <span className="min-w-0 flex-1 truncate text-[#f4f1ff]">{nowLine}</span>
          {story && view !== "story" && (
            <button type="button" onClick={() => setView("story")} className="rounded-full bg-[#1b4fb5] px-3 py-0.5 text-[12.5px] font-semibold text-white hover:bg-[#2a63d4]">
              Read the story while you wait
            </button>
          )}
        </div>
      )}

      {!nowLine && check.problems.length > 0 && (
        <details className="mb-3 rounded-xl border border-[#fd9404]/50 bg-[#2a1c05] px-3 py-1.5 text-[13px]">
          <summary className="cursor-pointer text-[#ffcf86]">
            {check.problems.length} thing{check.problems.length === 1 ? "" : "s"} to look at before
            you teach it
          </summary>
          <ul className="mt-1 mb-1 grid max-h-[18vh] gap-0.5 overflow-auto pl-5 text-[#ffe3b8]">
            {check.problems.map((p) => (
              // The rule numbers are for the test report, not for staff.
              <li key={p}>{p.replace(/ \(rules? [0-9 and]+\)$/, "")}</li>
            ))}
          </ul>
        </details>
      )}

      {view === "clock" && preShown && (
        <div className="grid min-h-0 flex-1 gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(380px,460px)]">
          <div className="flex min-h-0 items-center justify-center">
            <div className="relative aspect-square h-full max-h-[calc(100dvh-210px)] min-h-[300px] w-auto max-w-full">
              <svg viewBox="0 0 400 400" aria-hidden="true" className="block h-full w-full">
                <circle cx="200" cy="200" r="150" fill="none" stroke="#13306b" strokeWidth="10" strokeDasharray="4 14" />
              </svg>
              <PreClockBubbles pieces={pieces} done={!preLive} onPopped={setPopped} />
            </div>
          </div>
          <PreStoryCard pieces={pieces} shown={popped} />
        </div>
      )}
      {view === "clock" && !preShown && (
        <div className={`grid min-h-0 flex-1 gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(380px,460px)] ${burst ? "pc-burst" : ""}`}>
          <ClockFace
            steps={slots.map((s) => {
              const c = current(s);
              const p = planOf(String(s.step));
              return {
                id: String(s.step),
                phase: String(p?.phase ?? s.lead_phase),
                mins: p?.mins ?? 3,
                kind: kindOf(c),
                name: String(c.name ?? ""),
                waiting: !!s.pending,
                // Planned and being written: the slice grows slowly until its
                // slide arrives (Clark, 11 Dec 2026: "not just on finish").
                growing: writing && !!s.pending && !!s.planned && !s.failed,
              };
            })}
            selected={String(slots[i]?.step)}
            onSelect={go}
            hint={`${slots.length} steps · ${reply.plan.reduce((n, p) => n + p.mins, 0)} minutes`}
            onAdd={
              edits?.can
                ? (id) => {
                  setAddAfter(id);
                  playPop(5);
                }
                : undefined
            }
            adding={adding}
          />
          {adding && edits && (
            <NewStepCard
              key={`new-${adding}`}
              after={slots.findIndex((s) => String(s.step) === adding)}
              count={slots.length}
              onAdd={(c) => {
                edits.addAfter(adding, c, ADD_MINUTES);
                setAddAfter(null);
              }}
              onCancel={() => setAddAfter(null)}
            />
          )}
          {!adding && slots[i] && (
            <StepCard
              key={`${slots[i].step}-${bump}`}
              slot={slots[i]}
              index={i}
              count={slots.length}
              mins={planOf(String(slots[i].step))?.mins ?? 3}
              phase={String(planOf(String(slots[i].step))?.phase ?? slots[i].lead_phase)}
              pick={picks[String(slots[i].step)] ?? 0}
              onChoose={(n) => choose(String(slots[i].step), n)}
              onPrev={() => go(String(slots[(i - 1 + slots.length) % slots.length].step))}
              onNext={() => go(String(slots[(i + 1) % slots.length].step))}
              finding={finding}
              onTryPhoto={onTryPhoto ? () => onTryPhoto(String(slots[i].step)) : undefined}
              writing={writing}
              onRetryStep={onRetryStep ? () => onRetryStep(String(slots[i].step)) : undefined}
              edits={
                edits && {
                  can: edits.can,
                  step: String(slots[i].step),
                  minutes: planOf(String(slots[i].step))?.mins ?? 5,
                  ownLink: (c) => edits.ownLink(String(slots[i].step), c),
                  remove: () => edits.remove(String(slots[i].step)),
                  ownPhoto: (f) => edits.ownPhoto(String(slots[i].step), f),
                }
              }
              swapsNote={
                planOf(String(slots[i].step))?.swap
                  ? swapsPending
                    ? "Getting the two swaps ready…"
                    : swapsFailed
                      ? "The swaps could not be written this time. Build it again for them."
                      : null
                  : null
              }
            />
          )}
        </div>
      )}

      {view === "list" && (
        <div className="min-h-0 flex-1 overflow-y-auto pr-1">
          <ListView
            slots={slots}
            planOf={planOf}
            picks={picks}
            current={current}
            onChoose={choose}
            onOpen={(id) => {
              go(id);
              setView("clock");
            }}
          />
        </div>
      )}

      {view === "story" && story && <StoryView plan={story} slots={slots} planOf={planOf} onOpen={(id) => { go(id); setView("clock"); }} />}

      {view === "print" && (
        <div className="min-h-0 flex-1">
          <MadePages
            list={printables}
            title={data.lesson?.title ?? "Printed resources"}
            zoom={0.55}
          />
        </div>
      )}
    </section>
  );
}

type FaceStep = {
  id: string;
  phase: string;
  mins: number;
  kind: StepKind;
  name: string;
  /** Not planned yet: a thin grey slice that grows into place when it is. */
  waiting?: boolean;
  /** Its slide is being written: the slice swells slowly, in its colour, until it arrives. */
  growing?: boolean;
  /** The new step being added with a "+": a dashed slice, not a button. */
  fresh?: boolean;
};

const NEW_STEP = "__new";

/** A dashed line along an arc of this length, then nothing round the rest of the circle. */
function dashes(len: number): string {
  const n = Math.max(1, Math.floor(len / 11));
  return `${Array(n).fill("6 5").join(" ")} 0 2000`;
}

/** The big clock: slices sized by minutes, coloured by kind, LEAD round the outside. Each slice is a button. */
function ClockFace({
  steps,
  selected,
  onSelect,
  hint,
  onAdd,
  adding = null,
  overlay,
}: {
  steps: FaceStep[];
  selected: string;
  onSelect: (id: string) => void;
  hint: string;
  /** A "+" in each gap between slices adds a step after that one (absent while the session is being written). */
  onAdd?: (afterId: string) => void;
  /** A new step is being added after this one: a dashed slice of its own sits in that gap. */
  adding?: string | null;
  /** Drawn over the clock (the pre-clock bubbles). */
  overlay?: ReactNode;
}) {
  const at = adding ? steps.findIndex((s) => s.id === adding) : -1;
  if (at >= 0)
    steps = [
      ...steps.slice(0, at + 1),
      { id: NEW_STEP, phase: steps[at].phase, mins: ADD_MINUTES, kind: steps[at].kind, name: "New step", fresh: true },
      ...steps.slice(at + 1),
    ];
  if (at >= 0) selected = NEW_STEP;
  const total = steps.reduce((n, s) => n + s.mins, 0) || 1;
  const R = 150;
  const W = 54;
  const C = 2 * Math.PI * R;
  let t = 0;
  const sel = steps.find((s) => s.id === selected) ?? steps[0];
  const key = (e: KeyboardEvent, id: string) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      onSelect(id);
    }
  };
  const slices = steps.map((s, n) => {
    const len = Math.max(2, (s.mins / total) * C - 5);
    const start = (t / total) * 360 - 90;
    const mid = ((t + s.mins / 2) / total) * 2 * Math.PI - Math.PI / 2;
    t += s.mins;
    const on = s.id === sel?.id;
    if (s.fresh)
      // The step being added: a dashed yellow slice in its gap, not a button.
      return (
        <g key={s.id} aria-hidden="true" style={{ transform: `translate(${Math.cos(mid) * 12}px, ${Math.sin(mid) * 12}px)` }}>
          <circle
            cx="200"
            cy="200"
            r={R}
            fill="none"
            stroke="#ffd30c"
            strokeOpacity="0.22"
            strokeWidth={W + 14}
            strokeDasharray={`${len.toFixed(1)} 2000`}
            transform={`rotate(${start.toFixed(1)} 200 200)`}
          />
          {[R - (W + 14) / 2, R + (W + 14) / 2].map((r) => (
            <circle
              key={r}
              className="cr-pulse"
              cx="200"
              cy="200"
              r={r}
              fill="none"
              stroke="#ffd30c"
              strokeWidth="2"
              strokeDasharray={dashes((len * r) / R)}
              transform={`rotate(${start.toFixed(1)} 200 200)`}
            />
          ))}
          <text
            x={200 + R * Math.cos(mid)}
            y={200 + R * Math.sin(mid) + 7}
            textAnchor="middle"
            fontSize="22"
            fontWeight="800"
            fill="#ffd30c"
          >
            +
          </text>
        </g>
      );
    // The chosen slice pops out from the centre.
    const out = on ? 12 : 0;
    const dx = Math.cos(mid) * out;
    const dy = Math.sin(mid) * out;
    const nx = 200 + (R + 0) * Math.cos(mid) + dx;
    const ny = 200 + (R + 0) * Math.sin(mid) + dy;
    return (
      <g
        key={s.id}
        role="button"
        tabIndex={0}
        aria-pressed={on}
        aria-label={`Step ${n + 1}: ${s.name}, ${s.mins} minutes`}
        onClick={() => onSelect(s.id)}
        onKeyDown={(e) => key(e, s.id)}
        className="cursor-pointer outline-none [&:focus-visible_circle]:stroke-[#ffd30c]"
        style={{
          transform: `translate(${dx}px, ${dy}px)`,
          transition: "transform .35s cubic-bezier(.2,1.6,.4,1)",
        }}
      >
        <title>{s.name}</title>
        <circle
          className="cr-arc"
          cx="200"
          cy="200"
          r={R}
          fill="none"
          stroke={s.waiting && !s.growing ? "#13306b" : KIND_COLOUR[s.kind]}
          strokeWidth={s.growing ? W * 0.85 : s.waiting ? W * 0.4 : on ? W + 14 : W}
          strokeDasharray={`${len.toFixed(1)} 2000`}
          transform={`rotate(${start.toFixed(1)} 200 200)`}
          style={{
            animationDelay: `${n * 55}ms`,
            opacity: s.growing ? 0.55 : on ? 1 : 0.9,
            // A slice grows out like a bar when its step is planned. While its
            // slide is written it swells over about 25 s (most arrive sooner),
            // then springs to full size when it lands.
            transition: s.growing
              ? "stroke-width 25s cubic-bezier(.1,.7,.3,1), stroke 1.2s, opacity 1.2s"
              : "stroke-width .6s cubic-bezier(.2,1.8,.4,1), stroke .45s, opacity .45s",
          }}
        />
        {len > 18 && (
          <text
            x={nx - dx}
            y={ny - dy + 5}
            textAnchor="middle"
            fontSize="14"
            fontWeight="800"
            fill={s.waiting ? "#9fb0d6" : "#021841"}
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
      <g key={name}>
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
  // A "+" sits in the gap after each slice: one click, then the link box for a
  // step of your own. Drawn over the slices, small and quiet until pointed at.
  let u = 0;
  const pluses = onAdd
    ? steps.map((s, k) => {
      u += s.mins;
      if (s.fresh || s.id === adding) return null;
      const a = (u / total) * 2 * Math.PI - Math.PI / 2;
      const x = 200 + R * Math.cos(a);
      const y = 200 + R * Math.sin(a);
      return (
        <g
          key={`add-${s.id}`}
          role="button"
          tabIndex={0}
          aria-label={`Add a new step after step ${k + 1}`}
          onClick={() => onAdd(s.id)}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              onAdd(s.id);
            }
          }}
          className="cursor-copy opacity-45 outline-none transition-opacity hover:opacity-100 focus-visible:opacity-100"
        >
          <title>Add a new step here</title>
          <circle cx={x} cy={y} r="11" fill="#021841" stroke="#f4f1ff" strokeWidth="2" />
          <path d={`M${x - 5} ${y}H${x + 5}M${x} ${y - 5}V${y + 5}`} stroke="#f4f1ff" strokeWidth="2.4" strokeLinecap="round" />
        </g>
      );
    })
    : null;
  const n = steps.findIndex((s) => s.id === sel?.id);
  return (
    <div className="flex min-h-0 flex-col items-center justify-center gap-2">
      <div className="relative aspect-square h-full max-h-[calc(100dvh-210px)] min-h-[300px] w-auto max-w-full">
        <svg
          viewBox="-12 -12 424 424"
          role="group"
          aria-label="The session as a clock. Each slice is a step: choose one to see it."
          className="block h-full w-full overflow-visible"
        >
          {lead}
          {slices}
          {pluses}
        </svg>
        {overlay}
        <div className="pointer-events-none absolute inset-[30%] flex flex-col items-center justify-center text-center">
          <small className="text-[11px] tracking-[0.14em] text-[#9fb0d6] uppercase">
            Step {n + 1}
          </small>
          <b style={DISPLAY} className="text-[clamp(30px,4.4vw,52px)] leading-none">
            {sel?.mins}
            <span className="text-[0.4em]"> min</span>
          </b>
          <span className="mt-1 line-clamp-2 text-[13px] leading-tight text-[#f4f1ff]">
            {sel?.name}
          </span>
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-center gap-x-3.5 gap-y-1 text-xs text-[#9fb0d6]">
        <span>
          {hint} · click a slice{onAdd ? ", or + to add a step" : ""}
        </span>
        {(Object.keys(KIND_NAME) as StepKind[]).map((k) => (
          <span key={k} className="inline-flex items-center gap-1.5">
            <i
              className="inline-block h-2.5 w-2.5 rounded-full"
              style={{ background: KIND_COLOUR[k] }}
            />
            {KIND_NAME[k]}
          </span>
        ))}
      </div>
    </div>
  );
}

/** The card that pops out of the clock: one step, what happens, and its three choices. */
function StepCard({
  slot,
  index,
  count,
  mins,
  phase,
  pick,
  onChoose,
  onPrev,
  onNext,
  finding = false,
  onTryPhoto,
  swapsNote = null,
  writing = false,
  onRetryStep,
  edits,
}: {
  slot: Slot;
  index: number;
  count: number;
  mins: number;
  phase: string;
  pick: number;
  onChoose: (n: number) => void;
  onPrev: () => void;
  onNext: () => void;
  finding?: boolean;
  onTryPhoto?: () => void;
  /** Shown where the three choices go while the swaps are not there. */
  swapsNote?: string | null;
  /** The slide is the plan's line for now; its real slides are being written. */
  writing?: boolean;
  /** Ask for this step's slide again (shown when it did not write). */
  onRetryStep?: () => void;
  edits?: StepEdits;
}) {
  const [toolsOpen, setToolsOpen] = useState(false);
  const list = choicesOf(slot);
  const c = list[pick] ?? list[0];
  const big = (c.host ?? {}) as Record<string, unknown>;
  const wants = !!String(big.image_search ?? "").trim();
  const photo: "finding" | "missed" | "found" | null = big.image_url
    ? wants
      ? "found"
      : null
    : big.photo_missed
      ? "missed"
      : wants && finding
        ? "finding"
        : null;
  const kind = kindOf(c);
  const [, letter, colour] = PHASES.find((x) => x[0] === phase) ?? PHASES[0];
  const activity = c.activity ? activityById(String(c.activity))?.name : null;
  return (
    <article
      className="cr-squeeze flex min-h-0 flex-col gap-3 overflow-hidden rounded-[26px] border-t-[6px] bg-[#0a2456] p-4"
      style={{ borderColor: KIND_COLOUR[kind], transformOrigin: "left center" }}
      aria-live="polite"
    >
      <div className="flex items-center gap-2">
        <b
          className="grid h-7 w-7 place-items-center rounded-[9px] text-sm font-extrabold text-[#021841]"
          style={{ background: colour }}
        >
          {letter}
        </b>
        <span className="text-[13px] text-[#9fb0d6]">
          Step {index + 1} of {count} · {phase} · {mins} min
        </span>
        <span className="ml-auto flex gap-1">
          <button
            type="button"
            onClick={onPrev}
            aria-label="Step before"
            className="grid h-8 w-8 place-items-center rounded-full bg-[#13306b] hover:bg-[#1b4fb5]"
          >
            ‹
          </button>
          <button
            type="button"
            onClick={onNext}
            aria-label="Next step"
            className="grid h-8 w-8 place-items-center rounded-full bg-[#13306b] hover:bg-[#1b4fb5]"
          >
            ›
          </button>
        </span>
      </div>
      <div>
        <small
          className="flex items-center gap-1.5 text-xs font-semibold"
          style={{ color: KIND_COLOUR[kind] }}
        >
          <i
            className="inline-block h-2.5 w-2.5 rounded-full"
            style={{ background: KIND_COLOUR[kind] }}
          />
          {activity ?? KIND_NAME[kind]}
        </small>
        <h2
          style={DISPLAY}
          className="m-0 text-[clamp(20px,2.2vw,28px)] leading-[1.1] text-balance"
        >
          {String(c.name ?? "")}
        </h2>
      </div>
      <div className="mx-auto w-full max-w-[min(100%,calc((100dvh-520px)*16/9))] min-w-[200px]">
        <div className="relative">
          <LessonThumb
            content={c.host as ContentDef}
            title={String(c.name ?? "")}
            className="rounded-2xl"
          />
          {isOfferedSwap(c) && c.swap_writing ? (
            <SwapWriting name={String(c.name ?? c.activity ?? "this swap")} />
          ) : isOfferedSwap(c) ? (
            <div className="absolute bottom-2 left-2 flex items-center gap-1.5 rounded-full bg-[#021841]/90 px-2.5 py-1 text-[11.5px] font-semibold text-[#ffd30c]">
              <i className="cr-pulse inline-block h-2 w-2 rounded-full bg-[#ffd30c]" />
              Written when you pick it
            </div>
          ) : slot.failed ? (
            <div className="absolute bottom-2 left-2 flex items-center gap-2 rounded-full bg-[#021841]/90 px-2.5 py-1 text-[11.5px] font-semibold text-[#ffb3c7]">
              This step did not write.
              {onRetryStep && (
                <button type="button" onClick={onRetryStep} className="rounded-full bg-[#f44614] px-2 py-0.5 text-white hover:bg-[#ff5a2a]">
                  Try again
                </button>
              )}
            </div>
          ) : (
            (slot.retrying || (writing && !slot.written)) && (
              <div className="absolute bottom-2 left-2 flex items-center gap-1.5 rounded-full bg-[#021841]/90 px-2.5 py-1 text-[11.5px] font-semibold text-[#ffd30c]">
                <i className="cr-pulse inline-block h-2 w-2 rounded-full bg-[#ffd30c]" />
                {slot.planned || slot.retrying ? "Writing this step…" : "Planning this step…"}
              </div>
            )
          )}
          {!!photo && (
            <div className="absolute right-2 bottom-2 flex items-center gap-1.5 rounded-full bg-[#021841]/90 px-2.5 py-1 text-[11.5px] font-semibold">
              {photo === "finding" && (
                <span className="flex items-center gap-1.5 text-[#ffd30c]">
                  <i className="cr-pulse inline-block h-2 w-2 rounded-full bg-[#ffd30c]" />
                  Finding a photo…
                </span>
              )}
              {photo === "missed" && <span className="text-[#ffb3c7]">No photo found</span>}
              {photo !== "finding" && onTryPhoto && (
                <button
                  type="button"
                  onClick={onTryPhoto}
                  disabled={finding}
                  className="rounded-full bg-[#1b4fb5] px-2 py-0.5 text-white hover:bg-[#2a63d4] disabled:opacity-50"
                >
                  {photo === "missed" ? "Try again" : "Try another photo"}
                </button>
              )}
            </div>
          )}
        </div>
      </div>
      <dl className="m-0 grid gap-1.5 text-[13.5px] leading-snug">
        <div>
          <dt className="text-[11px] tracking-[0.14em] text-[#9fb0d6] uppercase">Learners</dt>
          <dd className="m-0 line-clamp-2">{learnersSee(c.screen1)}</dd>
        </div>
        <div>
          <dt className="text-[11px] tracking-[0.14em] text-[#9fb0d6] uppercase">You say</dt>
          <dd className="m-0 line-clamp-3">{String(c.teacher_says ?? "")}</dd>
        </div>
        {String(c.bring ?? "").trim() && (
          <div>
            <dt className="text-[11px] tracking-[0.14em] text-[#9fb0d6] uppercase">Bring</dt>
            <dd className="m-0 line-clamp-1">{String(c.bring)}</dd>
          </div>
        )}
      </dl>
      {edits && <StepTools edits={edits} onOpen={setToolsOpen} />}
      {!toolsOpen && list.length <= 1 && swapsNote && (
        <p className="mt-auto flex items-center gap-2 rounded-xl border-2 border-dashed border-[#27407c] px-3 py-2 text-[12.5px] text-[#9fb0d6]">
          {swapsNote.startsWith("Getting") && <i className="cr-pulse inline-block h-2 w-2 rounded-full bg-[#ffd30c]" />}
          {swapsNote}
        </p>
      )}
      {!toolsOpen && list.length > 1 && (
        <div
          role="group"
          aria-label="Ways to run this step"
          className="mt-auto grid gap-1.5"
          style={{ gridTemplateColumns: `repeat(${Math.min(list.length, 4)}, minmax(0, 1fr))` }}
        >
          {list.map((a, k) => (
            <button
              key={k}
              type="button"
              aria-pressed={k === pick}
              onClick={() => onChoose(k)}
              className={`rounded-xl border-2 px-2 py-1.5 text-left text-[12.5px] leading-tight transition-transform hover:-translate-y-0.5 ${
                k === pick
                  ? "border-[#f4f1ff] bg-[#f4f1ff] text-[#021841]"
                  : "border-[#13306b] bg-[#021841]"
              }`}
            >
              <em
                className={`block text-[11px] not-italic ${k === pick ? "text-[#44557f]" : "text-[#9fb0d6]"}`}
              >
                {k === pick ? "In the session" : "Swap in"}
              </em>
              {activityById(String(a.activity))?.name ?? String(a.name ?? "")}
            </button>
          ))}
        </div>
      )}
    </article>
  );
}

/** The tutor's changes to the session, by step (create.tsx). */
export type SessionEdits = {
  /** False while the slides or swaps are still being written. */
  can: boolean;
  ownLink: (step: string, choice: Record<string, unknown>) => void;
  addAfter: (step: string, choice: Record<string, unknown>, minutes: number) => void;
  remove: (step: string) => void;
  ownPhoto: (step: string, file: File) => Promise<void>;
};
type StepEdits = {
  can: boolean;
  step: string;
  minutes: number;
  ownLink: (choice: Record<string, unknown>) => void;
  remove: () => void;
  ownPhoto: (file: File) => Promise<void>;
};

/** Minutes an added step takes (no box to fill in; taken from the longest tasks). */
const ADD_MINUTES = 5;

/**
 * Small tools under a step: use your own YouTube clip, Edpuzzle or Wordwall here, put in
 * your own photo, or take the step out. A new step of your own is added with the
 * "+" on the clock (NewStepCard). The bookends cannot be replaced or
 * taken out (createEdits.ts PROTECTED_STEPS).
 */
function StepTools({
  edits,
  onOpen,
}: {
  edits: StepEdits;
  onOpen: (open: boolean) => void;
}) {
  const [mode, setModeState] = useState<null | "swap">(null);
  const [link, setLink] = useState("");
  const [title, setTitle] = useState("");
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [busy, setBusy] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const keep = PROTECTED_STEPS.includes(edits.step);
  const parsed = readLink(link);
  const setMode = (m: null | "swap") => {
    setModeState(m);
    onOpen(!!m);
    if (!m) {
      setLink("");
      setTitle("");
      setStart("");
      setEnd("");
    }
  };
  // Coloured pills (Clark, 11 Dec 2026: the plain links could not be seen): a solid brand colour each.
  const tool = "rounded-full px-3 py-1 font-bold shadow-sm transition-transform hover:brightness-110 active:scale-95 disabled:opacity-40 disabled:hover:brightness-100";

  if (mode) {
    const go = () => {
      if (!parsed) return;
      const choice = ownChoice(parsed, {
        title,
        start: readTime(start),
        end: readTime(end),
        minutes: edits.minutes,
      });
      edits.ownLink(choice);
      setMode(null);
    };
    return (
      <form
        className="mt-auto grid gap-1.5 rounded-xl bg-[#021841] p-2.5"
        onSubmit={(e) => {
          e.preventDefault();
          go();
        }}
      >
        <b className="text-[12.5px]">Use your own link here</b>
        <LinkFields link={link} setLink={setLink} title={title} setTitle={setTitle} start={start} setStart={setStart} end={end} setEnd={setEnd} />
        <div className="flex gap-1.5">
          <button type="submit" disabled={!parsed} className="rounded-lg bg-[#f44614] px-3 py-1 text-[13px] font-bold text-white disabled:opacity-50">
            Use it
          </button>
          <button type="button" onClick={() => setMode(null)} className="rounded-lg px-3 py-1 text-[13px] text-[#9fb0d6] hover:text-[#f4f1ff]">
            Cancel
          </button>
        </div>
      </form>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-x-1 gap-y-0.5 text-[12px]" title={edits.can ? undefined : "Ready once the session is written"}>
      {!keep && (
        <button type="button" className={`${tool} bg-[#fd9404] text-[#021841]`} disabled={!edits.can} onClick={() => setMode("swap")}>
          Use my own link
        </button>
      )}
      <button type="button" className={`${tool} bg-[#1b4fb5] text-white`} disabled={!edits.can || busy} onClick={() => file.current?.click()}>
        {busy ? "Adding photo…" : "My own photo"}
      </button>
      <input
        ref={file}
        type="file"
        accept="image/*"
        hidden
        onChange={async (e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (!f) return;
          setBusy(true);
          try {
            await edits.ownPhoto(f);
          } finally {
            setBusy(false);
          }
        }}
      />
      {!keep && (
        <button type="button" className={`${tool} ml-auto bg-[#c4307d] text-white`} disabled={!edits.can} onClick={edits.remove}>
          Remove step
        </button>
      )}
    </div>
  );
}

function ListView({
  slots,
  planOf,
  picks,
  current,
  onChoose,
  onOpen,
}: {
  slots: Slot[];
  planOf: (id: string) => { phase: string; mins: number; label: string } | undefined;
  picks: Picks;
  current: (s: Slot) => Slot;
  onChoose: (step: string, n: number) => void;
  onOpen: (id: string) => void;
}) {
  return (
    <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-4">
      {PHASES.map(([phase, letter, colour]) => {
        const inPhase = slots.filter(
          (s) => (planOf(String(s.step))?.phase ?? s.lead_phase) === phase,
        );
        if (!inPhase.length) return null;
        return (
          <section key={phase}>
            <h3 className="m-0 mb-2 flex items-center gap-2 text-[15px]">
              <b
                className="grid h-7 w-7 place-items-center rounded-[9px] font-extrabold text-[#021841]"
                style={{ background: colour }}
              >
                {letter}
              </b>
              {phase}
              <span className="text-[13px] font-normal text-[#9fb0d6]">
                {inPhase.reduce((n, s) => n + (planOf(String(s.step))?.mins ?? 0), 0)} min
              </span>
            </h3>
            <div className="grid gap-2">
              {inPhase.map((s) => {
                const id = String(s.step);
                const c = current(s);
                const kind = kindOf(c);
                const list = choicesOf(s);
                return (
                  <div
                    key={id}
                    className="rounded-2xl bg-[#0a2456] p-3"
                    style={{ borderLeft: `5px solid ${KIND_COLOUR[kind]}` }}
                  >
                    <button
                      type="button"
                      onClick={() => onOpen(id)}
                      className="w-full border-0 bg-transparent p-0 text-left"
                    >
                      <small className="block text-xs text-[#9fb0d6]">
                        {c.activity ? activityById(String(c.activity))?.name : planOf(id)?.label} ·{" "}
                        {planOf(id)?.mins} min
                      </small>
                      <b className="text-[14.5px] font-semibold">{String(c.name ?? "")}</b>
                    </button>
                    {list.length > 1 && (
                      <select
                        aria-label={`Activity for ${String(c.name ?? id)}`}
                        value={picks[id] ?? 0}
                        onChange={(e) => onChoose(id, Number(e.target.value))}
                        className="mt-2 w-full rounded-lg border border-[#27407c] bg-[#021841] px-2 py-1 text-[13px]"
                      >
                        {list.map((a, k) => (
                          <option key={k} value={k}>
                            {activityById(String(a.activity))?.name ?? String(a.name ?? "")}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}

function SavedActions({ id, isAdmin }: { id: string; isAdmin: boolean }) {
  if (id === "sample")
    return (
      <span className="rounded-[14px] bg-[#0a2456] px-4 py-2.5 font-semibold">
        ✓ Saved (sample)
      </span>
    );
  const ghost =
    "rounded-[14px] border-2 border-[#13306b] px-4 py-2.5 font-semibold no-underline hover:border-[#f4f1ff]";
  return (
    <>
      <a
        href={`/preview/${id}`}
        target="_blank"
        rel="noopener"
        className="cr-push rounded-[14px] bg-[#f44614] px-5 py-2.5 font-bold text-white no-underline"
      >
        Try it first
      </a>
      <Link to="/staff" className={ghost}>
        Open the library
      </Link>
      {isAdmin && (
        <a href={`/admin/designer/${id}`} className={ghost}>
          Edit in the designer
        </a>
      )}
    </>
  );
}

/**
 * The plan's story, readable as soon as the plan arrives (9 Dec 2026): the
 * case and its people, the key ideas every task uses, the opening question,
 * and what each step does and needs, so staff can check the thread and gather
 * things while the slides are written.
 */
function StoryView({
  plan,
  slots,
  planOf,
  onOpen,
}: {
  plan: SessionPlan;
  slots: Slot[];
  planOf: (id: string) => { label?: string; mins?: number } | undefined;
  onOpen: (id: string) => void;
}) {
  const q = plan.opening_question;
  const bring = slots.filter((s) => String(s.bring ?? "").trim());
  return (
    <div className="grid min-h-0 flex-1 gap-4 overflow-hidden lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
      <div className="flex min-h-0 flex-col gap-3 overflow-auto">
        {plan.case && (
          <section className="rounded-2xl bg-[#0a2456] p-4">
            <h3 className="m-0 mb-1 text-[11px] tracking-[0.14em] text-[#9fb0d6] uppercase">The case running through it</h3>
            <p className="m-0 text-[15px] leading-snug">{plan.case}</p>
          </section>
        )}
        {plan.key_ideas.length > 0 && (
          <section className="rounded-2xl bg-[#0a2456] p-4">
            <h3 className="m-0 mb-1 text-[11px] tracking-[0.14em] text-[#9fb0d6] uppercase">Key ideas every task uses</h3>
            <ul className="m-0 grid gap-1 pl-5 text-[14px]">
              {plan.key_ideas.map((k) => (
                <li key={k}>{k}</li>
              ))}
            </ul>
          </section>
        )}
        {q?.question && (
          <section className="rounded-2xl bg-[#0a2456] p-4">
            <h3 className="m-0 mb-1 text-[11px] tracking-[0.14em] text-[#9fb0d6] uppercase">Opening question (asked again at the end)</h3>
            <p className="m-0 mb-2 text-[15px] font-semibold">{q.question}</p>
            <div className="flex flex-wrap gap-1.5">
              {q.options.map((o, k) => (
                <span key={o} className={`rounded-full px-2.5 py-0.5 text-[12.5px] ${k === q.answer ? "bg-[#ffd30c] text-[#021841]" : "bg-[#13306b]"}`}>
                  {o}
                </span>
              ))}
            </div>
          </section>
        )}
        {bring.length > 0 && (
          <section className="rounded-2xl bg-[#0a2456] p-4">
            <h3 className="m-0 mb-1 text-[11px] tracking-[0.14em] text-[#9fb0d6] uppercase">Bring</h3>
            <ul className="m-0 grid gap-1 pl-5 text-[14px]">
              {bring.map((s) => (
                <li key={String(s.step)}>{String(s.bring)}</li>
              ))}
            </ul>
          </section>
        )}
      </div>
      <ol className="m-0 grid min-h-0 list-none content-start gap-1.5 overflow-auto p-0">
        {plan.steps.map((st, n) => {
          const slot = slots.find((x) => x.step === st.step);
          const ready = !!slot && !slot.pending;
          return (
            <li key={st.step}>
              <button type="button" onClick={() => onOpen(st.step)} className="flex w-full items-start gap-3 rounded-xl bg-[#0a2456] px-3 py-2 text-left hover:bg-[#13306b]">
                <span className="mt-0.5 w-6 shrink-0 text-[12px] text-[#9fb0d6]">{n + 1}</span>
                <span className="min-w-0 flex-1">
                  <b className="block text-[14px] font-semibold">{st.name}</b>
                  <span className="block text-[12.5px] leading-snug text-[#c9d4ef]">{st.what}</span>
                </span>
                <span className={`shrink-0 text-[11.5px] ${ready ? "text-[#f4f1ff]" : "text-[#ffd30c]"}`}>
                  {ready ? "Slide ready" : "Writing…"} · {planOf(st.step)?.mins ?? ""} min
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

const FIELD = "w-full rounded-lg border-2 border-[#27407c] bg-[#021841] px-2 py-1 text-[13px] text-[#f4f1ff] focus:border-[#ffd30c] focus:outline-none";

/** The link, what it is, and (for YouTube) start and end: shared by "Use my own link" and a new step. */
function LinkFields({
  link,
  setLink,
  title,
  setTitle,
  start,
  setStart,
  end,
  setEnd,
}: {
  link: string;
  setLink: (v: string) => void;
  title: string;
  setTitle: (v: string) => void;
  start: string;
  setStart: (v: string) => void;
  end: string;
  setEnd: (v: string) => void;
}) {
  const field = FIELD;
  const parsed = readLink(link);
  return (
    <>
        <input
          autoFocus
          className={field}
          value={link}
          onChange={(e) => setLink(e.target.value)}
          placeholder="Paste a YouTube, Edpuzzle or Wordwall link"
          aria-label="Link"
        />
        {link && (
          <small className={parsed ? "text-[#9fb0d6]" : "text-[#ffb3c7]"}>
            {!parsed
              ? "That is not a web link (it should start https://)."
              : parsed.kind === "youtube"
                ? "A YouTube clip: it plays on the big screen."
                : parsed.kind === "edpuzzle"
                  ? "An Edpuzzle video: each learner watches and answers on their own screen, with the task and a timer on the big screen."
                  : parsed.kind === "wordwall"
                  ? "A Wordwall: it plays on the learners' screens, with the task on the big screen."
                  : "A web page: it opens on the learners' screens. Check it loads there."}
          </small>
        )}
        <input className={field} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="What is it? (optional)" aria-label="Title" />
        {parsed?.kind === "youtube" && (
          <div className="grid grid-cols-2 gap-1.5">
            <input className={field} value={start} onChange={(e) => setStart(e.target.value)} placeholder="Start, e.g. 1:20" aria-label="Start time" />
            <input className={field} value={end} onChange={(e) => setEnd(e.target.value)} placeholder="End, e.g. 3:40" aria-label="End time" />
          </div>
        )}
    </>
  );
}

/**
 * The panel for a new step of your own, opened by a "+" on the clock: blank, with
 * only a link (so there is never an empty slide) and an optional title. Adding it
 * takes ADD_MINUTES from the longest tasks (createEdits.ts addOwnStep).
 */
function NewStepCard({
  after,
  count,
  onAdd,
  onCancel,
}: {
  /** Index of the step before the gap. */
  after: number;
  count: number;
  onAdd: (choice: Record<string, unknown>) => void;
  onCancel: () => void;
}) {
  const [link, setLink] = useState("");
  const [title, setTitle] = useState("");
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const parsed = readLink(link);
  return (
    <form
      className="cr-squeeze flex min-h-0 flex-col gap-3 overflow-hidden rounded-[26px] border-2 border-t-[6px] border-dashed border-[#ffd30c] bg-[#0a2456] p-4"
      style={{ transformOrigin: "left center" }}
      aria-label="New step"
      onSubmit={(e) => {
        e.preventDefault();
        if (!parsed) return;
        onAdd(ownChoice(parsed, { title, start: readTime(start), end: readTime(end), minutes: ADD_MINUTES }));
      }}
    >
      <div className="flex items-center gap-2">
        <b className="grid h-7 w-7 place-items-center rounded-[9px] bg-[#ffd30c] text-lg font-extrabold text-[#021841]">+</b>
        <span className="text-[13px] text-[#9fb0d6]">
          Step {after + 2} of {count + 1} · {ADD_MINUTES} min
        </span>
      </div>
      <div>
        <h2 style={DISPLAY} className="m-0 text-[clamp(20px,2.2vw,28px)] leading-[1.1]">
          New step
        </h2>
        <p className="m-0 mt-1 text-[13px] text-[#9fb0d6]">
          Paste a YouTube clip, an Edpuzzle video or a Wordwall. It takes {ADD_MINUTES} minutes from the longest tasks.
        </p>
      </div>
      <div className="grid gap-1.5">
        <LinkFields link={link} setLink={setLink} title={title} setTitle={setTitle} start={start} setStart={setStart} end={end} setEnd={setEnd} />
      </div>
      {parsed?.kind === "youtube" && (
        // The clip's own thumbnail from YouTube's picture server, so staff can see it is the right one.
        <img
          key={parsed.id}
          src={`https://i.ytimg.com/vi/${parsed.id}/hqdefault.jpg`}
          alt={title.trim() || "The YouTube clip"}
          className="cr-in mx-auto aspect-video w-full max-w-[min(100%,calc((100dvh-520px)*16/9))] min-w-[200px] rounded-2xl object-cover"
        />
      )}
      {parsed?.kind === "edpuzzle" && (
        // Edpuzzle gives no picture address a page may read, so its own player is
        // shown (the same embed the screens use): the video's cover and a play button.
        <iframe
          key={parsed.id}
          src={`https://edpuzzle.com/embed/media/${parsed.id}`}
          title={title.trim() || "The Edpuzzle video"}
          loading="lazy"
          allow="fullscreen"
          className="cr-in mx-auto aspect-video w-full max-w-[min(100%,calc((100dvh-520px)*16/9))] min-w-[200px] rounded-2xl border-0 bg-[#021841]"
        />
      )}
      <div className="mt-auto flex gap-1.5">
        <button type="submit" disabled={!parsed} className="rounded-lg bg-[#f44614] px-4 py-1.5 text-[14px] font-bold text-white disabled:opacity-50">
          Add
        </button>
        <button type="button" onClick={onCancel} className="rounded-lg px-3 py-1.5 text-[14px] text-[#9fb0d6] hover:text-[#f4f1ff]">
          Cancel
        </button>
      </div>
    </form>
  );
}

/**
 * A picked swap being written: the whole slide says so, with the seconds, so
 * nobody thinks the page has stuck and leaves (Clark, 11 Dec 2026). The rest
 * of the page keeps working.
 */
function SwapWriting({ name }: { name: string }) {
  const [secs, setSecs] = useState(0);
  useEffect(() => {
    const started = Date.now();
    const t = window.setInterval(() => setSecs(Math.round((Date.now() - started) / 1000)), 1000);
    return () => window.clearInterval(t);
  }, []);
  return (
    <div
      role="status"
      className="absolute inset-0 flex flex-col items-center justify-center gap-3 rounded-2xl bg-[#021841]/85 px-6 text-center"
    >
      <div className="flex gap-2" aria-hidden>
        {[0, 1, 2].map((i) => (
          <i key={i} className="cr-pulse inline-block h-3.5 w-3.5 rounded-full bg-[#ffd30c]" style={{ animationDelay: `${i * 0.2}s` }} />
        ))}
      </div>
      <p className="m-0 text-[clamp(15px,1.6vw,20px)] font-bold text-[#f4f1ff]">Writing your swap: {name}</p>
      <p className="m-0 text-[13px] text-[#9fb0d6]">
        {secs ? `${secs} s · ` : ""}You can keep working on other steps.
      </p>
    </div>
  );
}
