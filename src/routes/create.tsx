// Create — /create (docs/create-handover.md)
//
// One box: what are we teaching today? Then the kind of session (three
// modes), then the session drawn as a clock with every step's activity and
// two more ready to swap in, then save it to the library. Staff and admins.
//
// Two AI calls: "outline" (fast: title, aims, how the topic looks in each
// mode) and "create" (the session in the chosen mode, from the activity bank).
// Everything after that (swaps, saving) needs no AI.
//
// Development only: /create?sample=1 runs the whole page on three saved
// kitchen-hygiene sessions (src/dev/createSamples.json), with no sign-in and
// no AI, so the page can be checked and tried.

import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { RequireAccess, useSignedIn } from "@/components/RequireAccess";
import { ScreendLogo } from "@/components/ScreendLogo";
import {
  CreateStyles,
  DISPLAY,
  KIND_COLOUR,
  KIND_NAME,
  MODES,
  ModeArt,
  PHASES,
  Panel,
  ScreenPreview,
  Seg,
  SessionRing,
  type ClockStep,
} from "@/components/create/CreateParts";
import {
  createShapedSession,
  outlineSession,
  saveCreatedSession,
  type LiveEvent,
} from "@/lib/lessonAgent";
import {
  activityById,
  planSession,
  type CreateReply,
  type SessionLength,
  type SessionOutline,
  type ShapeId,
  type StepKind,
} from "@/lib/shapedSession";
import {
  checkWithPicks,
  choicesOf,
  CREATE_LEVELS,
  ESOL_LEVELS,
  levelText,
  printablesFor,
  withPicks,
  type CreateLevel,
  type Picks,
} from "@/lib/createSession";

export const Route = createFileRoute("/create")({
  head: () => ({ meta: [{ title: "Create a session · SCREEN'D" }] }),
  component: CreateRoute,
});

function CreateRoute() {
  // Decided after the first paint, so the server and the browser draw the same thing.
  const [mode, setMode] = useState<"sample" | "real" | null>(null);
  useEffect(() => {
    setMode(
      import.meta.env.DEV && new URLSearchParams(window.location.search).has("sample")
        ? "sample"
        : "real",
    );
  }, []);
  if (mode === null) return <div className="min-h-screen bg-[#021841]" />;
  if (mode === "sample") return <CreatePage who={{ id: "sample", isAdmin: true }} sample />;
  return (
    <RequireAccess role="staff">
      <SignedIn />
    </RequireAccess>
  );
}

function SignedIn() {
  const { account, isAdmin } = useSignedIn();
  return <CreatePage who={{ id: account.id, isAdmin }} />;
}

type Who = { id: string; isAdmin: boolean };
type Stage = "ask" | "outlining" | "pick" | "building" | "session";
type Input = {
  topic: string;
  level: CreateLevel;
  esol: boolean;
  length: SessionLength;
  printed: boolean;
};

const LAST_KEY = "create:last";
const LENGTH_OPTIONS = ["30", "45", "60", "90"] as const;
const EXAMPLES = [
  "Fire safety at work",
  "Asking for an appointment at the GP",
  "Adding and subtracting fractions",
  "Dealing with a customer complaint",
];

function readLast(): Input {
  const fallback: Input = { topic: "", level: "Level 1", esol: false, length: 60, printed: true };
  try {
    const v = JSON.parse(localStorage.getItem(LAST_KEY) ?? "null");
    if (!v) return fallback;
    return {
      topic: "",
      level: CREATE_LEVELS.includes(v.level) ? v.level : fallback.level,
      esol: v.esol === true,
      length: [30, 45, 60, 90].includes(v.length) ? v.length : 60,
      printed: v.printed !== false,
    };
  } catch {
    return fallback;
  }
}

function CreatePage({ who, sample = false }: { who: Who; sample?: boolean }) {
  const [stage, setStage] = useState<Stage>("ask");
  const [input, setInput] = useState<Input>(() => ({
    ...readLast(),
    topic: sample ? "Stopping cross-contamination in a kitchen" : "",
  }));
  const [outline, setOutline] = useState<SessionOutline | null>(null);
  const [aims, setAims] = useState<string[]>([]);
  const [shape, setShape] = useState<ShapeId>("make");
  const [reply, setReply] = useState<CreateReply | null>(null);
  const [picks, setPicks] = useState<Picks>({});
  const [selected, setSelected] = useState("A1");
  const [progress, setProgress] = useState({ steps: 0, note: "" });
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);
  const [view, setView] = useState<"session" | "print">("session");
  const stop = useRef<AbortController | null>(null);
  useEffect(() => {
    return () => stop.current?.abort();
  }, []);
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [stage]);

  const level = levelText(input.level, input.esol);

  const begin = async () => {
    const topic = input.topic.trim();
    if (topic.length < 3) return setError("Say what the session is about first.");
    try {
      localStorage.setItem(LAST_KEY, JSON.stringify({ ...input, topic: "" }));
    } catch {
      /* not remembered */
    }
    setError(null);
    setStage("outlining");
    if (sample) {
      await new Promise((r) => setTimeout(r, 900));
      setOutline(SAMPLE_OUTLINE);
      setAims(SAMPLE_OUTLINE.aims);
      return setStage("pick");
    }
    stop.current = new AbortController();
    const res = await outlineSession(
      { topic, level, length: input.length, printed: input.printed },
      undefined,
      stop.current.signal,
    );
    if (!res.ok) {
      setError(res.error);
      return setStage("ask");
    }
    setOutline(res.outline);
    setAims(res.outline.aims);
    setStage("pick");
  };

  const build = async (mode: ShapeId) => {
    if (!outline) return;
    setShape(mode);
    setPicks({});
    setSaved(null);
    setReply(null);
    setError(null);
    setView("session");
    setProgress({ steps: 0, note: "" });
    setStage("building");
    if (sample) {
      const all = (await import("@/dev/createSamples.json")).default as unknown as Record<
        ShapeId,
        { data: unknown }
      >;
      const flags = {
        topicType: "judgement" as const,
        noVideo: true,
        safetyCritical: true,
        printed: true,
      };
      const plan = planSession(mode, 60, flags);
      for (let i = 1; i <= plan.length; i++) {
        await new Promise((r) => setTimeout(r, 140));
        setProgress({ steps: i, note: "" });
      }
      setReply({ data: all[mode].data, plan, flags, videos: [] });
      setSelected("A1");
      return setStage("session");
    }
    stop.current = new AbortController();
    const onEvent = (e: LiveEvent) => {
      if (e.type === "progress") setProgress((p) => ({ ...p, steps: e.steps }));
      if (e.type === "activity") setProgress((p) => ({ ...p, note: e.text }));
      if (e.type === "retry")
        setProgress({ steps: 0, note: "That took too long, so it is trying again." });
    };
    const res = await createShapedSession(
      {
        input: { topic: input.topic.trim(), level, length: input.length, printed: input.printed },
        shape: mode,
        aims: aims
          .map((a) => a.trim())
          .filter(Boolean)
          .slice(0, 3),
        flags: outline.flags,
        topic_type: outline.topic_type,
        video_search: outline.video_search,
      },
      onEvent,
      stop.current.signal,
    );
    if (!res.ok) {
      setError(res.error);
      return setStage("pick");
    }
    setReply({ data: res.data, plan: res.plan, flags: res.flags, videos: res.videos });
    setSelected("A1");
    setStage("session");
  };

  const check = useMemo(() => (reply ? checkWithPicks(reply, picks) : null), [reply, picks]);
  const chosen = useMemo(() => (reply ? withPicks(reply.data, picks) : null), [reply, picks]);

  const save = async () => {
    if (!reply || !check?.draft || !chosen) return;
    if (sample) {
      toast.success("Saved (sample: nothing was written).");
      return setSaved("sample");
    }
    setSaving("Saving…");
    try {
      const res = await saveCreatedSession({
        draft: check.draft,
        chosen,
        shape,
        topicType: outline?.topic_type ?? "judgement",
        level: input.level,
        esol: input.esol && ESOL_LEVELS.includes(input.level),
        printables: printablesFor(reply.data, picks),
        userId: who.id,
        isAdmin: who.isAdmin,
        onPhotos: (done, total) => setSaving(`Finding photos ${done} of ${total}…`),
      });
      setSaved(res.id);
      toast.success(
        who.isAdmin
          ? "Saved to the library."
          : "Saved. Only you and the admin team can see it until it is published.",
      );
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setSaving(null);
    }
  };

  return (
    <div
      className="min-h-screen bg-[#021841] text-[#f4f1ff]"
      style={{ fontFamily: "Lexend, system-ui, sans-serif" }}
    >
      <CreateStyles />
      <div className="mx-auto max-w-[1180px] px-4 pt-4 pb-16 sm:px-6">
        <nav className="flex flex-wrap items-center gap-3">
          <Link to="/staff" aria-label="Back to the library" className="no-underline">
            <ScreendLogo layout="inline" size="1rem" />
          </Link>
          <Steps
            stage={stage}
            onGo={(s) => setStage(s)}
            hasOutline={!!outline}
            hasSession={!!reply}
          />
          <Link to="/staff" className="ml-auto text-sm text-[#9fb0d6] hover:text-[#f4f1ff]">
            Library
          </Link>
        </nav>
        {sample && (
          <p className="mt-2 text-xs text-[#9fb0d6]">
            Sample mode (development only): three saved kitchen-hygiene sessions, no AI, nothing
            saved.
          </p>
        )}

        {stage === "ask" && <Ask input={input} setInput={setInput} onGo={begin} error={error} />}
        {stage === "outlining" && (
          <Waiting
            title="Reading your topic"
            lines={[
              "Writing three learning aims",
              "Working out the best way in",
              "Checking it against LEAD",
            ]}
          />
        )}
        {stage === "pick" && outline && (
          <Pick outline={outline} aims={aims} setAims={setAims} onPick={build} error={error} />
        )}
        {stage === "building" && (
          <Building
            shape={shape}
            input={input}
            outline={outline}
            steps={progress.steps}
            note={progress.note}
          />
        )}
        {stage === "session" && reply && check && (
          <SessionView
            reply={reply}
            shape={shape}
            level={level}
            length={input.length}
            picks={picks}
            setPicks={setPicks}
            selected={selected}
            setSelected={setSelected}
            check={check}
            view={view}
            setView={setView}
            saving={saving}
            saved={saved}
            isAdmin={who.isAdmin}
            onSave={save}
            onOtherMode={() => setStage("pick")}
            onRetry={() => build(shape)}
          />
        )}
      </div>
    </div>
  );
}

function Steps({
  stage,
  onGo,
  hasOutline,
  hasSession,
}: {
  stage: Stage;
  onGo: (s: Stage) => void;
  hasOutline: boolean;
  hasSession: boolean;
}) {
  const at = stage === "outlining" ? "ask" : stage === "building" ? "pick" : stage;
  const items: [Stage, string, boolean][] = [
    ["ask", "Topic", true],
    ["pick", "Kind of session", hasOutline],
    ["session", "Your session", hasSession],
  ];
  return (
    <ol className="m-0 flex list-none gap-1 p-0" aria-label="Steps">
      {items.map(([s, label, ok], i) => (
        <li key={s}>
          <button
            type="button"
            disabled={!ok || stage === "outlining" || stage === "building"}
            aria-current={at === s ? "step" : undefined}
            onClick={() => onGo(s)}
            className={`rounded-full px-3 py-1.5 text-[13px] ${at === s ? "bg-[#0a2456] text-[#f4f1ff]" : "text-[#9fb0d6] disabled:opacity-40"}`}
          >
            {i + 1}. {label}
          </button>
        </li>
      ))}
    </ol>
  );
}

function Ask({
  input,
  setInput,
  onGo,
  error,
}: {
  input: Input;
  setInput: (i: Input) => void;
  onGo: () => void;
  error: string | null;
}) {
  const set = (patch: Partial<Input>) => setInput({ ...input, ...patch });
  const entry = ESOL_LEVELS.includes(input.level);
  return (
    <section className="cr-in relative isolate flex min-h-[560px] flex-col items-center justify-center gap-6 text-center">
      <div
        aria-hidden="true"
        className="cr-blob absolute top-6 -left-10 -z-10 h-56 w-56 bg-[#1b4fb5]"
      />
      <div
        aria-hidden="true"
        className="cr-blob absolute -right-6 bottom-4 -z-10 h-44 w-44 bg-[#c4307d]"
        style={{ animationDelay: "-7s" }}
      />
      <h1
        style={DISPLAY}
        className="m-0 max-w-[14ch] text-[clamp(36px,6.4vw,76px)] leading-none text-balance"
      >
        What are we <span className="text-[#fd9404]">teaching</span> today?
      </h1>
      <form
        className="flex w-full max-w-[760px] gap-2.5 rounded-[22px] bg-[#f4f1ff] p-2.5 shadow-[0_14px_0_#1b4fb5]"
        onSubmit={(e) => {
          e.preventDefault();
          onGo();
        }}
      >
        <label htmlFor="create-topic" className="sr-only">
          What is the session about?
        </label>
        <input
          id="create-topic"
          autoFocus
          value={input.topic}
          onChange={(e) => set({ topic: e.target.value })}
          placeholder="e.g. Fire safety at work"
          maxLength={300}
          className="min-w-0 flex-1 border-0 bg-transparent px-3 text-[19px] font-medium text-[#021841] outline-none placeholder:text-[#6b7aa3]"
        />
        <button
          type="submit"
          className="cr-push rounded-[14px] bg-[#f44614] px-6 py-3 font-bold text-white"
        >
          Make it
        </button>
      </form>
      <div className="flex flex-wrap justify-center gap-2">
        {EXAMPLES.map((ex) => (
          <button
            key={ex}
            type="button"
            onClick={() => set({ topic: ex })}
            className="rounded-full border border-[#27407c] px-3 py-1 text-[13px] text-[#9fb0d6] hover:border-[#f4f1ff] hover:text-[#f4f1ff]"
          >
            {ex}
          </button>
        ))}
      </div>
      <div className="mt-2 flex flex-wrap items-center justify-center gap-3">
        <Seg
          label="Level"
          value={input.level}
          options={CREATE_LEVELS}
          onChange={(level) => set({ level })}
        />
        {entry && (
          <button
            type="button"
            aria-pressed={input.esol}
            onClick={() => set({ esol: !input.esol })}
            className={`rounded-full px-4 py-2 text-[13px] font-bold ${input.esol ? "bg-[#c4307d] text-white" : "bg-[#0a2456] text-[#9fb0d6] hover:text-[#f4f1ff]"}`}
            title="Adults learning English: the session leans to speaking, pictures and plain words"
          >
            {input.esol ? "✓ ESOL" : "ESOL"}
          </button>
        )}
      </div>
      <div className="flex flex-wrap items-center justify-center gap-3">
        <Seg
          label="Length"
          value={String(input.length) as (typeof LENGTH_OPTIONS)[number]}
          options={LENGTH_OPTIONS}
          names={{ "30": "30 min", "45": "45 min", "60": "60 min", "90": "90 min" }}
          onChange={(v) => set({ length: Number(v) as SessionLength })}
        />
        <Seg
          label="Printed resources"
          value={input.printed ? "yes" : "no"}
          options={["yes", "no"] as const}
          names={{ yes: "Printed resources", no: "No printing" }}
          onChange={(v) => set({ printed: v === "yes" })}
        />
      </div>
      {error && (
        <p role="alert" className="m-0 rounded-xl bg-[#3a0f22] px-4 py-2 text-sm text-[#ffb3c7]">
          {error}
        </p>
      )}
    </section>
  );
}

function Waiting({ title, lines }: { title: string; lines: string[] }) {
  return (
    <section
      className="cr-in flex min-h-[460px] flex-col items-center justify-center gap-4 text-center"
      aria-live="polite"
    >
      <h2 style={DISPLAY} className="m-0 text-[clamp(26px,4vw,44px)]">
        {title}
        <span className="cr-pulse">…</span>
      </h2>
      <ul className="m-0 flex list-none flex-wrap justify-center gap-2 p-0">
        {lines.map((l, i) => (
          <li
            key={l}
            className="cr-pop rounded-xl bg-[#0a2456] px-3 py-2 text-sm text-[#9fb0d6]"
            style={{ animationDelay: `${i * 500}ms` }}
          >
            {l}
          </li>
        ))}
      </ul>
    </section>
  );
}

function Pick({
  outline,
  aims,
  setAims,
  onPick,
  error,
}: {
  outline: SessionOutline;
  aims: string[];
  setAims: (a: string[]) => void;
  onPick: (s: ShapeId) => void;
  error: string | null;
}) {
  const ids = Object.keys(MODES) as ShapeId[];
  return (
    <section className="cr-in mt-8">
      <h2 style={DISPLAY} className="m-0 text-center text-[clamp(26px,4vw,44px)] text-balance">
        What kind of session do you want to run?
      </h2>
      <p className="mt-1 mb-7 text-center text-[#9fb0d6]">{outline.title}</p>
      {error && (
        <p
          role="alert"
          className="mx-auto mb-5 max-w-[640px] rounded-xl bg-[#3a0f22] px-4 py-2 text-center text-sm text-[#ffb3c7]"
        >
          {error}
        </p>
      )}
      <div className="grid gap-5 md:grid-cols-3">
        {ids.map((id, i) => {
          const m = MODES[id];
          const fit = outline.shapes[id];
          const not = fit?.fit === "not_recommended";
          return (
            <button
              key={id}
              type="button"
              onClick={() => onPick(id)}
              className={`cr-deal cr-lift relative flex min-h-[380px] flex-col gap-2.5 overflow-hidden rounded-[28px] p-6 text-left ${not ? "opacity-55 saturate-50" : ""}`}
              style={{
                background: m.bg,
                color: m.ink,
                animationDelay: `${i * 120}ms`,
                ["--rot" as string]: `${(i - 1) * 8}deg`,
              }}
            >
              <ModeArt mode={id} />
              <h3 style={DISPLAY} className="m-0 text-[30px] leading-[1.05]">
                {m.name}
              </h3>
              <p className="m-0 text-[17px] leading-snug font-semibold">{m.usp}</p>
              <p className="m-0 text-[13.5px] leading-normal">
                <b className="block text-[11px] tracking-[0.14em] uppercase">Good for</b>
                {m.goodFor}
              </p>
              {fit?.line && (
                <p className="m-0 rounded-xl bg-black/15 px-3 py-2 text-[13px] leading-snug">
                  <b className="block text-[11px] tracking-[0.14em] uppercase">For this topic</b>
                  {not ? `Not recommended: ${fit.why || "it does not suit this topic"}.` : fit.line}
                </p>
              )}
              <span className="mt-auto border-t-2 border-current pt-3 font-bold">
                Build this one →
              </span>
            </button>
          );
        })}
      </div>
      <details className="mx-auto mt-8 max-w-[760px] rounded-2xl bg-[#0a2456] p-4">
        <summary className="cursor-pointer font-semibold">
          Learning aims (change them before you build)
        </summary>
        <ol className="mt-3 grid gap-2 pl-5">
          {aims.map((a, i) => (
            <li key={i}>
              <label className="sr-only" htmlFor={`aim-${i}`}>
                Aim {i + 1}
              </label>
              <input
                id={`aim-${i}`}
                value={a}
                maxLength={200}
                onChange={(e) => setAims(aims.map((x, j) => (j === i ? e.target.value : x)))}
                className="w-full rounded-xl border-2 border-[#27407c] bg-[#021841] px-3 py-2 text-[#f4f1ff] focus:border-[#ffd30c] focus:outline-none"
              />
            </li>
          ))}
        </ol>
      </details>
    </section>
  );
}

function Building({
  shape,
  input,
  outline,
  steps,
  note,
}: {
  shape: ShapeId;
  input: Input;
  outline: SessionOutline | null;
  steps: number;
  note: string;
}) {
  const plan = useMemo(
    () =>
      planSession(shape, input.length, { topicType: outline?.topic_type, printed: input.printed }),
    [shape, input.length, input.printed, outline?.topic_type],
  );
  return (
    <section
      className="cr-in flex min-h-[480px] flex-col items-center justify-center gap-5 text-center"
      aria-live="polite"
    >
      <span
        className="rounded-full px-3 py-1 text-xs font-bold"
        style={{ background: MODES[shape].bg, color: MODES[shape].ink }}
      >
        {MODES[shape].name}
      </span>
      <h2 style={DISPLAY} className="m-0 text-[clamp(26px,4vw,44px)] text-balance">
        Building {outline?.title ?? "your session"}
      </h2>
      <ol className="m-0 flex max-w-[680px] list-none flex-wrap justify-center gap-1.5 p-0">
        {plan.map((p, i) => (
          <li
            key={p.id}
            className={`rounded-[10px] border-l-[5px] px-3 py-1.5 text-[13px] transition-opacity duration-300 ${i < steps ? "cr-pop bg-[#13306b]" : "bg-[#0a2456] opacity-40"}`}
            style={{ borderColor: PHASES.find((x) => x[0] === p.phase)?.[2] }}
          >
            {p.label}
          </li>
        ))}
      </ol>
      <p className="m-0 min-h-[1.5em] text-sm text-[#9fb0d6]">
        {note || (steps ? `${steps} of ${plan.length} steps written` : "Choosing the activities…")}
      </p>
      <p className="m-0 text-xs text-[#9fb0d6]">
        This takes about a minute. Each main step gets three activities to choose from.
      </p>
    </section>
  );
}

function SessionView({
  reply,
  shape,
  level,
  length,
  picks,
  setPicks,
  selected,
  setSelected,
  check,
  view,
  setView,
  saving,
  saved,
  isAdmin,
  onSave,
  onOtherMode,
  onRetry,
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
  view: "session" | "print";
  setView: (v: "session" | "print") => void;
  saving: string | null;
  saved: string | null;
  isAdmin: boolean;
  onSave: () => void;
  onOtherMode: () => void;
  onRetry: () => void;
}) {
  const data = reply.data as {
    lesson?: { title?: string; description?: string };
    slots?: Record<string, unknown>[];
  };
  const slots = data.slots ?? [];
  const [flipped, setFlipped] = useState<string | null>(null);
  const stepOf = (id: string) => reply.plan.find((p) => p.id === id);
  const current = (slot: Record<string, unknown>) =>
    choicesOf(slot)[picks[String(slot.step)] ?? 0] ?? choicesOf(slot)[0];
  const kindOf = (c: Record<string, unknown>): StepKind =>
    (c.kind as StepKind) in KIND_COLOUR ? (c.kind as StepKind) : "slide";
  const clock: ClockStep[] = slots.map((s) => {
    const c = current(s);
    return {
      id: String(s.step),
      phase: String(stepOf(String(s.step))?.phase ?? s.lead_phase),
      mins: stepOf(String(s.step))?.mins ?? 3,
      kind: kindOf(c),
      name: String(c.name ?? ""),
    };
  });
  const sel = slots.find((s) => s.step === selected) ?? slots[0];
  const selChoice = sel ? current(sel) : null;
  const printables = printablesFor(reply.data, picks);
  const choose = (step: string, n: number) => {
    setPicks({ ...picks, [step]: n });
    setSelected(step);
    setFlipped(`${step}:${n}`);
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
    <section className="cr-in">
      <header className="mt-6 mb-5 flex flex-wrap items-end gap-4">
        <div className="min-w-0 flex-1">
          <span
            className="mb-1.5 inline-block rounded-full px-3 py-0.5 text-xs font-bold"
            style={{ background: MODES[shape].bg, color: MODES[shape].ink }}
          >
            {MODES[shape].name} · {level} · {length} min
          </span>
          <h1
            style={DISPLAY}
            className="m-0 text-[clamp(26px,3.6vw,42px)] leading-[1.05] text-balance"
          >
            {data.lesson?.title}
          </h1>
          <p className="mt-1 mb-0 max-w-[62ch] text-[#9fb0d6]">{data.lesson?.description}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <div role="tablist" aria-label="Show" className="flex rounded-full bg-[#0a2456] p-1">
            {(["session", "print"] as const).map((v) => (
              <button
                key={v}
                role="tab"
                type="button"
                aria-selected={view === v}
                onClick={() => setView(v)}
                className={`rounded-full px-3.5 py-1.5 text-[13px] ${view === v ? "bg-[#f4f1ff] font-bold text-[#021841]" : "text-[#9fb0d6]"}`}
              >
                {v === "session"
                  ? "Session"
                  : `Printed resources${printables.length ? ` (${printables.length})` : ""}`}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={onOtherMode}
            className="rounded-[14px] border-2 border-[#13306b] px-4 py-2.5 font-semibold hover:border-[#f4f1ff]"
          >
            Try another kind
          </button>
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

      {check.problems.length > 0 && (
        <details className="mb-5 rounded-2xl border-2 border-[#fd9404]/50 bg-[#2a1c05] px-4 py-3 text-sm">
          <summary className="cursor-pointer font-semibold text-[#ffcf86]">
            {check.problems.length} thing{check.problems.length === 1 ? "" : "s"} to look at before
            you teach it
          </summary>
          <ul className="mt-2 mb-0 grid gap-1 pl-5 text-[#ffe3b8]">
            {check.problems.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
        </details>
      )}

      {view === "print" ? (
        <PrintPreview printables={printables} />
      ) : (
        <div className="grid items-start gap-6 lg:grid-cols-[360px_minmax(0,1fr)]">
          <div className="grid min-w-0 gap-3 lg:sticky lg:top-2 lg:max-h-[100vh] lg:overflow-x-hidden lg:overflow-y-auto lg:py-1.5">
            <SessionRing steps={clock} selected={String(sel?.step)} onSelect={setSelected} />
            {selChoice && (
              <div
                key={`${sel?.step}:${picks[String(sel?.step)] ?? 0}`}
                className="cr-flip grid gap-3"
              >
                <ScreenPreview content={selChoice.host} label="Big screen" />
                <Panel className="text-sm">
                  <h4 className="m-0 mb-1 text-[11px] tracking-[0.14em] text-[#9fb0d6] uppercase">
                    You say
                  </h4>
                  <p className="m-0 mb-2.5">{String(selChoice.teacher_says ?? "")}</p>
                  <h4 className="m-0 mb-1 text-[11px] tracking-[0.14em] text-[#9fb0d6] uppercase">
                    Watch for
                  </h4>
                  <p className="m-0">{String(selChoice.watch_for ?? "")}</p>
                </Panel>
              </div>
            )}
            <div className="flex flex-wrap justify-center gap-x-3.5 gap-y-1.5 text-xs text-[#9fb0d6]">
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
          <div>
            {PHASES.map(([phase, letter, colour]) => {
              const inPhase = slots.filter(
                (s) => (stepOf(String(s.step))?.phase ?? s.lead_phase) === phase,
              );
              if (!inPhase.length) return null;
              const mins = inPhase.reduce((n, s) => n + (stepOf(String(s.step))?.mins ?? 0), 0);
              return (
                <section key={phase} className="mb-5">
                  <h3 className="m-0 mb-2 flex items-center gap-2.5 text-[15px]">
                    <b
                      className="grid h-7 w-7 place-items-center rounded-[9px] font-extrabold text-[#021841]"
                      style={{ background: colour }}
                    >
                      {letter}
                    </b>
                    {phase}
                    <span className="text-[13px] font-normal text-[#9fb0d6]">{mins} min</span>
                  </h3>
                  {inPhase.map((s) => {
                    const id = String(s.step);
                    const list = choicesOf(s);
                    const n = picks[id] ?? 0;
                    const c = list[n] ?? list[0];
                    const kind = kindOf(c);
                    const on = id === String(sel?.step);
                    return (
                      <div
                        key={id}
                        className={`mb-2 rounded-[18px] border-2 bg-[#0a2456] px-3.5 py-3 transition-colors ${on ? "border-[#ffd30c]" : "border-transparent"}`}
                      >
                        <button
                          type="button"
                          onClick={() => setSelected(id)}
                          className="flex w-full items-center gap-3 border-0 bg-transparent p-0 text-left"
                        >
                          <span
                            className="h-11 w-3 flex-none rounded-full transition-colors duration-300"
                            style={{ background: KIND_COLOUR[kind] }}
                          />
                          <span className="min-w-0 flex-1">
                            <small className="block text-xs text-[#9fb0d6]">
                              {c.activity
                                ? activityById(String(c.activity))?.name
                                : stepOf(id)?.label}{" "}
                              · {KIND_NAME[kind]}
                            </small>
                            <b className="text-[15.5px] font-semibold">{String(c.name ?? "")}</b>
                          </span>
                          <span className="text-[13px] whitespace-nowrap text-[#9fb0d6] tabular-nums">
                            {stepOf(id)?.mins} min
                          </span>
                        </button>
                        {list.length > 1 && (
                          <div
                            role="group"
                            aria-label={`Three choices for ${stepOf(id)?.label ?? id}`}
                            className="mt-2.5 grid gap-1.5 sm:grid-cols-3"
                          >
                            {list.map((a, k) => (
                              <button
                                key={k}
                                type="button"
                                aria-pressed={k === n}
                                onClick={() => choose(id, k)}
                                className={`rounded-xl border-2 px-2.5 py-1.5 text-left text-[12.5px] leading-tight transition-transform hover:-translate-y-0.5 ${
                                  k === n
                                    ? "border-[#f4f1ff] bg-[#f4f1ff] text-[#021841]"
                                    : "border-[#13306b] bg-[#021841]"
                                } ${flipped === `${id}:${k}` ? "cr-flip" : ""}`}
                              >
                                <em
                                  className={`block text-[11px] not-italic ${k === n ? "text-[#44557f]" : "text-[#9fb0d6]"}`}
                                >
                                  {k === n ? "In the session" : "Swap in"}
                                </em>
                                {activityById(String(a.activity))?.name ?? String(a.name ?? "")}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </section>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}

function SavedActions({ id, isAdmin }: { id: string; isAdmin: boolean }) {
  if (id === "sample")
    return (
      <span className="rounded-[14px] bg-[#0a2456] px-4 py-2.5 font-semibold">
        ✓ Saved (sample)
      </span>
    );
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
      <Link
        to="/staff"
        className="rounded-[14px] border-2 border-[#13306b] px-4 py-2.5 font-semibold no-underline hover:border-[#f4f1ff]"
      >
        Open the library
      </Link>
      {isAdmin && (
        <a
          href={`/admin/designer/${id}`}
          className="rounded-[14px] border-2 border-[#13306b] px-4 py-2.5 font-semibold no-underline hover:border-[#f4f1ff]"
        >
          Edit in the designer
        </a>
      )}
    </>
  );
}

const SET_COLOURS = [
  ["#1b4fb5", "#e6eeff"],
  ["#f44614", "#fff1e6"],
  ["#c4307d", "#fbe9f2"],
  ["#fd9404", "#fff4d6"],
] as const;

function PrintPreview({
  printables,
}: {
  printables: { title?: string; piece?: string; per?: string; items?: string[] }[];
}) {
  if (!printables.length)
    return (
      <p className="cr-in mt-10 text-center text-[#9fb0d6]">
        Nothing to print with these choices. Swap a step to a printed activity to add some.
      </p>
    );
  return (
    <div className="cr-in">
      <p className="mt-0 mb-4 text-[#9fb0d6]">
        Made from the activities you chose; swap a step and this changes. The print-ready pages are
        made once you save it.
      </p>
      <div className="grid gap-5 sm:grid-cols-[repeat(auto-fill,minmax(260px,1fr))]">
        {printables.map((p, i) => {
          const [edge, tint] = SET_COLOURS[i % SET_COLOURS.length];
          const wide = /strip|case|role|take-away/i.test(p.piece ?? "");
          return (
            <div
              key={`${p.title}-${i}`}
              className="rounded-lg bg-white p-3 text-[#021841] shadow-[0_10px_0_rgba(0,0,0,.28)]"
            >
              <h4 className="m-0 text-[13px]">{p.title}</h4>
              <small className="mb-2 block text-[11px] text-[#556]">
                {p.piece} · one per {p.per}
              </small>
              <div
                className={`grid border-t border-l border-dashed border-[#999] ${wide ? "grid-cols-1" : "grid-cols-3"}`}
              >
                {(p.items ?? []).map((t, k) => (
                  <div
                    key={k}
                    className={`flex items-center border-r border-b border-dashed border-[#999] p-2 font-bold ${wide ? "text-[11px]" : "min-h-[66px] justify-center text-center text-[10px]"}`}
                    style={{ boxShadow: `inset 0 0 0 3px ${edge}`, background: tint }}
                  >
                    {t}
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

const SAMPLE_OUTLINE: SessionOutline = {
  title: "Stopping cross-contamination in a kitchen",
  aims: [
    "Identify how germs and allergens move around a kitchen",
    "Explain why each hygiene step matters",
    "Judge what to do when something goes wrong",
  ],
  video_search: "",
  topic_type: "judgement",
  flags: { sensitive: false, safety_critical: true, opinion: false, nothing_to_argue: false },
  shapes: {
    race: {
      line: "Blue Kitchen v Red Kitchen: spot, order and defend your way to a clean service.",
      fit: "good",
      why: "",
    },
    talk: {
      line: "Argue out the small shortcuts and what you would say to a workmate.",
      fit: "good",
      why: "",
    },
    make: {
      line: "A café customer is taken ill; investigate, then build the station card that stops it.",
      fit: "good",
      why: "",
    },
  },
};
