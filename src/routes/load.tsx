// Load your session — /load
//
// A tutor drops in a lesson file (.dlp) the admin team emailed, sees what the
// lesson is (big, plain and visual), and starts it. No account needed (Clark,
// 4 Dec 2026): without one, the page signs this browser in anonymously and
// asks for the tutor's department and course code (Clark, 4 Dec 2026: not a
// name; a blank course code is chased later by email from the Admin page), so
// reports and the control room still say whose class it was. The file only points at a lesson already in the database (lib/lessonFile.ts,
// docs/sql/phase2/08-lesson-files.sql). Nothing can be edited here.

import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { db, readRunnerName, readStaffRoom, RUNNER_NAME_KEY, STAFF_ROOM_KEY, startSession } from "@/lib/account";
import { OPEN_ERRORS, readLessonFile, type LessonFile } from "@/lib/lessonFile";
import { describeIssues, tabletIssues, type CheckSlot } from "@/lib/tabletCheck";
import { activityFor, startTimes } from "@/lib/teacherPlan";
import { totalMinutes, type PlanSlot } from "@/lib/planExport";

const COURSE_KEY = "dlp:course";
function readCourse(): string {
  try {
    return localStorage.getItem(COURSE_KEY) ?? "";
  } catch {
    return "";
  }
}

export const Route = createFileRoute("/load")({
  head: () => ({ meta: [{ title: "Load your session · SCREEN'D" }] }),
  component: LoadPage,
});

type Lesson = {
  id: string;
  title: string;
  description: string | null;
  estimated_duration_mins: number | null;
  category: string | null;
  level: string | null;
  delivery: "room" | "tablet" | "both" | null;
  ai_notes: { objectives?: string[] } | null;
};
type Room = { id: string; name: string };
type Step = "pick" | "name" | "opening" | "ready";

function LoadPage() {
  const navigate = useNavigate();
  const [step, setStep] = useState<Step>("pick");
  const [file, setFile] = useState<LessonFile | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [name, setName] = useState(""); // the department
  const [course, setCourse] = useState("");
  const [staff, setStaff] = useState(false); // signed in with a college account
  const [lesson, setLesson] = useState<Lesson | null>(null);
  const [slots, setSlots] = useState<PlanSlot[]>([]);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [roomId, setRoomId] = useState("");
  const [starting, setStarting] = useState(false);

  useEffect(() => {
    setName(readRunnerName());
    try {
      setCourse(localStorage.getItem(COURSE_KEY) ?? "");
    } catch {
      /* fine */
    }
    setRoomId(readStaffRoom() ?? "");
    void supabase.auth.getSession().then(({ data }) => {
      const u = data.session?.user as { is_anonymous?: boolean } | undefined;
      setStaff(!!u && !u.is_anonymous);
    });
  }, []);

  const open = useCallback(
    async (f: LessonFile, runnerName: string) => {
      setStep("opening");
      setError(null);
      // No account: sign this browser in anonymously (needs anonymous sign-ins on).
      const { data: sess } = await supabase.auth.getSession();
      if (!sess.session) {
        const { error: e } = await supabase.auth.signInAnonymously();
        if (e) {
          setStep("pick");
          return setError(
            /anonymous/i.test(e.message)
              ? "Lesson files can't be opened yet: the admin team need to switch on anonymous sign-ins in Lovable."
              : "No connection. Check the internet and try again.",
          );
        }
      }
      const { data, error: e } = await db().rpc("lesson_file_open", { p_ticket: f.ticket, p_name: runnerName || null });
      const r = data as { lesson_id?: string; error?: string } | null;
      if (e || !r?.lesson_id) {
        setStep("pick");
        return setError(
          r?.error
            ? (OPEN_ERRORS[r.error] ?? "This lesson file can't be opened.")
            : /lesson_file_open|PGRST202|schema cache/i.test(`${e?.code} ${e?.message}`)
              ? "Lesson files are not switched on yet. Ask the admin team."
              : "No connection. Check the internet and try again.",
        );
      }
      const [{ data: l }, { data: s }, { data: rs }] = await Promise.all([
        db().from("lessons")
          .select("id, title, description, estimated_duration_mins, category, level, delivery, ai_notes")
          .eq("id", r.lesson_id).maybeSingle(),
        supabase.from("slots").select("*").eq("lesson_id", r.lesson_id).is("session_id", null).order("order_index"),
        db().from("rooms").select("id, name").eq("active", true).order("name"),
      ]);
      if (!l) {
        setStep("pick");
        return setError("This lesson could not be found. Ask the admin team.");
      }
      setLesson(l as Lesson);
      setSlots((s ?? []) as unknown as PlanSlot[]);
      setRooms((rs ?? []) as Room[]);
      setStep("ready");
    },
    [],
  );

  const pickFile = async (f: File | undefined) => {
    if (!f) return;
    setError(null);
    if (f.size > 100_000) return setError("This isn't a lesson file. Lesson files end in .dlp.");
    const parsed = readLessonFile(await f.text());
    if ("error" in parsed) return setError(parsed.error);
    setFile(parsed);
    if (staff) void open(parsed, "");
    else setStep("name");
  };

  const confirmName = () => {
    const n = name.trim().slice(0, 60);
    if (n.length < 2) return setError("Type your department so the college knows whose class this is.");
    try {
      localStorage.setItem(RUNNER_NAME_KEY, n);
      localStorage.setItem(COURSE_KEY, course.trim().toUpperCase().slice(0, 30));
    } catch {
      /* fine */
    }
    if (file) void open(file, n);
  };

  const chooseRoom = (id: string) => {
    setRoomId(id);
    try {
      localStorage.setItem(STAFF_ROOM_KEY, id);
    } catch {
      /* fine */
    }
  };

  // One button (Clark, 11 Dec 2026): a tablet class, open to any tablet or phone,
  // unless "Using the room's 2 touch screens" is ticked.
  const start = async (mode: "room" | "tablet") => {
    if (!lesson) return;
    setStarting(true);
    try {
      const s = await startSession(lesson.id, "live", rooms.some((r) => r.id === roomId) ? roomId : null, mode);
      // Department and course code on the session (script 10; skipped quietly before it).
      if (!staff) await db().rpc("set_session_course", { p_session: s.id, p_department: readRunnerName() || null, p_course_code: readCourse() || null });
      navigate({ to: "/host", search: { session: s.id } as never });
    } catch (e) {
      setStarting(false);
      setError((e as Error).message);
    }
  };

  const reset = () => {
    setStep("pick");
    setFile(null);
    setLesson(null);
    setError(null);
  };

  return (
    <div className="min-h-screen bg-immersive bg-grid">
      <header className="flex items-center justify-between gap-4 px-6 md:px-10 py-6">
        <a href="/" className="text-sm uppercase tracking-widest text-muted-foreground hover:text-[color:var(--cyan)]">← SCREEN'D</a>
        <Steps current={step === "ready" ? 2 : step === "name" ? 1 : step === "opening" ? 2 : 1} />
      </header>

      <main className="px-4 md:px-10 pb-16 max-w-5xl mx-auto">
        {error && (
          <div role="alert" className="mb-6 rounded-2xl border-2 border-[color:var(--orange)] bg-[#0b1020] p-5 text-xl font-bold text-[color:var(--orange)] flex items-center gap-4">
            <span className="text-4xl" aria-hidden>⚠️</span>
            {error}
          </div>
        )}

        {step === "pick" && <DropZone onFile={(f) => void pickFile(f)} />}

        {step === "name" && file && (
          <Panel>
            <div className="text-6xl" aria-hidden>🏫</div>
            <h1 className="text-3xl md:text-5xl font-extrabold text-glow mt-3">Which class is this?</h1>
            <p className="text-xl text-muted-foreground mt-3">So the college can see the difference your sessions make.</p>
            <form className="mt-8 flex flex-col gap-4 max-w-xl mx-auto text-left" onSubmit={(e) => { e.preventDefault(); confirmName(); }}>
              <label className="block">
                <span className="text-lg font-bold">Your department</span>
                <Input autoFocus value={name} onChange={(e) => { setName(e.target.value); setError(null); }} maxLength={60}
                  placeholder="For example: Community Learning" className="h-16 text-2xl mt-1" />
              </label>
              <label className="block">
                <span className="text-lg font-bold">Course code</span>
                <Input value={course} onChange={(e) => setCourse(e.target.value)} maxLength={30}
                  placeholder="For example: PWS1" className="h-16 text-2xl mt-1" />
                <span className="block text-base text-muted-foreground mt-1">Don't know it? Leave it blank. We'll email you for it later.</span>
              </label>
              <Button type="submit" className="h-16 px-10 text-2xl font-extrabold">Next →</Button>
            </form>
            <p className="text-sm text-muted-foreground mt-6">
              Have a college account? <a className="underline" href={`/sign-in?next=${encodeURIComponent("/load")}`}>Sign in</a> instead.
            </p>
          </Panel>
        )}

        {step === "opening" && (
          <Panel>
            <div className="text-6xl animate-pulse" aria-hidden>📂</div>
            <h1 className="text-3xl font-extrabold mt-4">Opening your lesson…</h1>
          </Panel>
        )}

        {step === "ready" && lesson && (
          <LessonView
            lesson={lesson}
            slots={slots}
            rooms={rooms}
            roomId={roomId}
            onRoom={chooseRoom}
            starting={starting}
            onStart={(m) => void start(m)}
            onOther={reset}
          />
        )}
      </main>
    </div>
  );
}

// ── Pieces ─────────────────────────────────────────────────────────────────

function Steps({ current }: { current: 1 | 2 | 3 }) {
  const items = ["Add your file", "Check it", "Start"];
  return (
    <ol className="hidden sm:flex items-center gap-2 text-sm font-bold">
      {items.map((t, i) => (
        <li key={t} className={`flex items-center gap-2 rounded-full px-3 py-1.5 ${i + 1 === current ? "bg-[color:var(--cyan)] text-black" : "bg-card/60 text-muted-foreground"}`}>
          <span className="grid place-items-center w-6 h-6 rounded-full bg-black/20">{i + 1}</span>
          {t}
        </li>
      ))}
    </ol>
  );
}

function Panel({ children }: { children: ReactNode }) {
  return <section className="rounded-3xl border-2 border-[color:var(--cyan)]/40 bg-[#0b1020]/95 p-8 md:p-12 text-center">{children}</section>;
}

function DropZone({ onFile }: { onFile: (f: File | undefined) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  return (
    <section
      onDragOver={(e) => { e.preventDefault(); setOver(true); }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => { e.preventDefault(); setOver(false); onFile(e.dataTransfer.files?.[0]); }}
      className={`rounded-3xl border-4 border-dashed p-10 md:p-16 text-center transition-colors ${over ? "border-[color:var(--cyan)] bg-[#0b2a3a]" : "border-[color:var(--cyan)]/60 bg-[#0b1020]/95"}`}
    >
      <div className="text-7xl md:text-8xl" aria-hidden>📄</div>
      <h1 className="text-3xl md:text-5xl font-extrabold text-glow mt-4">Load your session</h1>
      <p className="text-xl md:text-2xl text-muted-foreground mt-4">Drag your lesson file here</p>
      <div className="my-6 text-muted-foreground uppercase tracking-[0.3em] text-sm">or</div>
      <Button onClick={() => input.current?.click()} className="h-16 px-10 text-xl md:text-2xl font-extrabold">
        Find the file on this computer
      </Button>
      <input ref={input} type="file" accept=".dlp,application/json" className="hidden"
        onChange={(e) => { onFile(e.target.files?.[0]); e.target.value = ""; }} />
      <p className="text-base text-muted-foreground mt-8">Lesson files end in <strong>.dlp</strong>. The admin team email them to you.</p>
    </section>
  );
}

/** How it runs, drawn, not just written. */
function DeliveryPicture({ kind }: { kind: "room" | "tablet" }) {
  const screen = (label: string, big?: boolean) => (
    <div className={`rounded-lg border-2 border-[color:var(--cyan)] bg-[#0b1020] grid place-items-center font-bold text-center ${big ? "w-28 h-16 md:w-36 md:h-20 text-sm" : "w-12 h-16 md:w-14 md:h-20 text-[10px] leading-tight"}`}>
      {label}
    </div>
  );
  return kind === "room" ? (
    <div className="flex items-end justify-center gap-3" aria-hidden>
      {screen("Touch screen 1")}
      {screen("Big screen", true)}
      {screen("Touch screen 2")}
    </div>
  ) : (
    <div className="flex flex-col items-center gap-2" aria-hidden>
      {screen("Big screen", true)}
      <div className="flex gap-1.5 text-2xl md:text-3xl">📱📱📱📱📱</div>
    </div>
  );
}

function LessonView({ lesson, slots, rooms, roomId, onRoom, starting, onStart, onOther }: {
  lesson: Lesson; slots: PlanSlot[]; rooms: Room[]; roomId: string; onRoom: (id: string) => void;
  starting: boolean; onStart: (m: "room" | "tablet") => void; onOther: () => void;
}) {
  const minutes = lesson.estimated_duration_mins || totalMinutes(slots);
  const starts = startTimes(slots);
  const outcomes = lesson.ai_notes?.objectives ?? [];
  // Slides that will not work as planned once tablets join: a note, not a blocker.
  const [touchScreens, setTouchScreens] = useState(false);
  const tabletNote = tabletIssues(slots as unknown as CheckSlot[]).filter((x) => x.level !== "info");

  return (
    <div className="space-y-6">
      {/* The lesson */}
      <section className="rounded-3xl border-2 border-[color:var(--cyan)]/50 bg-[#0b1020]/95 p-6 md:p-10">
        <div className="flex items-center gap-2 text-[color:var(--success)] font-bold text-lg">
          <span className="text-2xl" aria-hidden>✅</span> Lesson file opened
        </div>
        <h1 className="text-3xl md:text-5xl font-extrabold text-glow mt-3 leading-tight">{lesson.title}</h1>
        {lesson.description && <p className="text-lg md:text-xl text-muted-foreground mt-3 max-w-3xl">{lesson.description}</p>}
        <div className="mt-5 flex flex-wrap gap-3">
          <Chip icon="⏱">{minutes} minutes</Chip>
          <Chip icon="🧩">{slots.length} steps</Chip>
          {lesson.category && <Chip icon="📚">{lesson.category}</Chip>}
          {lesson.level && <Chip icon="🎯">{lesson.level}</Chip>}
        </div>
        <div className="mt-6 flex flex-wrap gap-3">
          <a href={`/preview/${lesson.id}`} target="_blank" rel="noopener">
            <Button variant="outline" className="h-14 px-6 text-lg font-bold">👀 Try it first</Button>
          </a>
          <Button variant="ghost" onClick={onOther} className="h-14 px-6 text-lg">Load a different file</Button>
        </div>
      </section>

      {rooms.length > 0 && (
        <section className="rounded-3xl bg-[#0b1020]/95 border border-border p-6">
          <h2 className="text-xl font-extrabold">Which room are you in?</h2>
          <div className="mt-3 flex flex-wrap gap-3">
            {rooms.map((r) => (
              <button key={r.id} type="button" onClick={() => onRoom(r.id)} aria-pressed={roomId === r.id}
                className={`h-14 px-6 rounded-2xl border-2 text-lg font-bold ${roomId === r.id ? "bg-[color:var(--cyan)] text-black border-[color:var(--cyan)]" : "border-border bg-[#0b1020]"}`}>
                {roomId === r.id ? "✓ " : ""}{r.name}
              </button>
            ))}
          </div>
        </section>
      )}

      {/* How it runs, and Run: a tablet class unless the room's touch screens are ticked */}
      <section className="rounded-3xl border-2 border-[color:var(--cyan)] bg-[#0b1020]/90 p-6 md:p-8 flex flex-col items-center text-center gap-4">
        <DeliveryPicture kind={touchScreens ? "room" : "tablet"} />
        <div className="text-lg text-muted-foreground max-w-2xl">
          {touchScreens
            ? "The big screen and the 2 touch screens. The big screen shows a code for each touch screen."
            : "The big screen, and every learner on a tablet or phone. They join with the code on the big screen, even if they arrive late."}
        </div>
        <label className="inline-flex cursor-pointer items-center gap-3 text-lg font-bold">
          <input type="checkbox" checked={touchScreens} onChange={(e) => setTouchScreens(e.target.checked)} className="h-6 w-6" />
          Using the room's 2 touch screens
        </label>
        <Button onClick={() => onStart(touchScreens ? "room" : "tablet")} disabled={starting}
          className="h-20 w-full max-w-md text-2xl md:text-3xl font-extrabold">
          {starting ? "Starting…" : "▶ Run"}
        </Button>
        {!touchScreens && tabletNote.length > 0 && (
          <details className="max-w-2xl text-left text-base text-muted-foreground">
            <summary className="cursor-pointer">
              {tabletNote.length === 1 ? "1 slide" : `${tabletNote.length} slides`} will not work as planned on tablets
            </summary>
            <p className="mt-2 whitespace-pre-line">{describeIssues(tabletNote)}</p>
          </details>
        )}
      </section>

      {outcomes.length > 0 && (
        <section className="rounded-3xl bg-[#0b1020]/95 border border-border p-6">
          <h2 className="text-xl font-extrabold">By the end, learners will be able to</h2>
          <ul className="mt-3 space-y-2 text-lg">
            {outcomes.map((o, i) => (
              <li key={i} className="flex gap-3"><span aria-hidden>🎯</span>{o}</li>
            ))}
          </ul>
        </section>
      )}

      <section className="rounded-3xl bg-[#0b1020]/95 border border-border p-6">
        <h2 className="text-xl font-extrabold">What happens</h2>
        <ol className="mt-3 divide-y divide-border/50">
          {slots.map((s, i) => (
            <li key={s.id} className="flex items-baseline gap-4 py-2.5 text-lg">
              <span className="w-12 shrink-0 text-right tabular-nums text-[color:var(--cyan)] font-bold">{starts[i]}′</span>
              <span className="flex-1 font-semibold">{s.name || `Step ${i + 1}`}</span>
              <span className="text-muted-foreground text-base text-right">{activityFor(s).title.replace(/\s*\(.*\)$/, "")}</span>
            </li>
          ))}
        </ol>
      </section>

      <p className="text-center text-muted-foreground">
        This page only shows the lesson. To change it, ask the admin team. <Link to="/" className="underline">Home</Link>
      </p>
    </div>
  );
}

function Chip({ icon, children }: { icon: string; children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-2 rounded-full bg-[#0b1020] border border-border px-4 py-2 text-lg font-bold">
      <span aria-hidden>{icon}</span>
      {children}
    </span>
  );
}
