// The library's details sheet: opens over the page when a card is pressed,
// Escape or ✕ closes it. It mirrors the Create page (Clark, 8 Dec 2026: "clock
// as USP"): the mode chip, the title in Titan One, pill tabs (Clock, List,
// Printed resources, About, and Manage for admins) and the actions (Run it or
// Begin, Try it first). The clock is the first view: every slice a step,
// coloured by kind, LEAD round the outside; choosing one pops out its card.
// /admin/plan and /card still open on their own.

import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import type { ContentDef } from "@/types/slot";
import { supabase } from "@/integrations/supabase/client";
import type { PlanAiNotes, PlanSlot } from "@/lib/planExport";
import { activityFor, beforeYouStart } from "@/lib/teacherPlan";
import { PHASE_TONES, groupByPhase, quietLine, stepKind } from "@/lib/library";
import { activityById, type ShapeId } from "@/lib/shapedSession";
import { CreateStyles, DISPLAY, MODES } from "@/components/create/CreateParts";
import { LibraryClock, StepList, StepPanel, type ClockStep } from "./SessionClock";
import { readPrintedResources, totalPages, type PrintedResource } from "@/lib/printedResources";
import { PrintedPane } from "./PrintedPane";
import { MadePages } from "@/components/create/MadePages";
import type { MadePrintable } from "@/lib/printKit";
import { ManagePane } from "./ManagePane";
import { escapeHtml, printHtml } from "./print";
import { describeIssues, tabletIssues, type CheckSlot } from "@/lib/tabletCheck";

export type SheetLesson = {
  id: string;
  title: string;
  description: string | null;
  estimated_duration_mins: number;
  category: string | null;
  level: string | null;
  featured: boolean;
  archived: boolean;
  delivery: "room" | "tablet" | "both" | null;
  ms_form_url: string | null;
  ms_form_title: string | null;
  ai_notes: PlanAiNotes | null;
  printed_resources?: unknown;
  /** False until an admin publishes a session made on Create (16-create.sql). */
  published?: boolean | null;
};

type Tab = "clock" | "list" | "printed" | "about" | "manage";


// The Create page's buttons: a flame push button and a ghost.
const btnGo =
  "cr-push inline-flex items-center gap-2 rounded-[14px] bg-[#f44614] px-5 py-2.5 font-bold text-white focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[#ffd30c] disabled:opacity-60";
const btnGhost =
  "inline-flex items-center rounded-[14px] border-2 border-[#13306b] px-4 py-2 font-semibold text-[#f4f1ff] no-underline hover:border-[#f4f1ff] focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[#ffd30c] disabled:opacity-50";
const h4 = "m-0 mb-1.5 text-xs font-semibold uppercase tracking-[0.12em] text-[#9fb0d6]";

export function DetailsSheet({
  lessonId,
  isAdmin,
  launching,
  featuredCount,
  onRun,
  onClose,
  onChanged,
  runWord = "Run it",
  problem = null,
}: {
  lessonId: string;
  /** Not drawn any more (the clock shows every step); kept so callers need not change. */
  cover?: ContentDef;
  isAdmin: boolean;
  launching: boolean;
  featuredCount?: number;
  /** 'tablet' unless "Using the room's 2 touch screens" is ticked (Clark, 11 Dec 2026). */
  onRun: (mode: "room" | "tablet") => void;
  onClose: () => void;
  /** After a change in Manage; `deleted` when the lesson is gone. */
  onChanged?: (deleted?: boolean) => void;
  /** The start button's word: "Run it" in the library, "Begin" on the front page. */
  runWord?: string;
  /** Why starting failed, in plain words. */
  problem?: string | null;
}) {
  const [lesson, setLesson] = useState<SheetLesson | null>(null);
  const [slots, setSlots] = useState<PlanSlot[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<Tab>("clock");
  const [step, setStep] = useState(0);
  const [version, setVersion] = useState(0);
  // Begin starts a tablet class (open to any tablet or phone) unless this is ticked.
  const [touchScreens, setTouchScreens] = useState(false);
  const sheetRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    let live = true;
    (async () => {
      const [{ data: l }, { data: s }] = await Promise.all([
        supabase.from("lessons").select("*").eq("id", lessonId).maybeSingle(),
        supabase.from("slots").select("*").eq("lesson_id", lessonId).is("session_id", null).order("order_index"),
      ]);
      if (!live) return;
      setLesson((l as unknown as SheetLesson) ?? null);
      setSlots((s ?? []) as unknown as PlanSlot[]);
      setLoading(false);
    })();
    return () => { live = false; };
  }, [lessonId, version]);

  // Focus starts on ✕ and stays inside the sheet (trapTab); Escape closes.
  useEffect(() => {
    closeRef.current?.focus();
  }, []);
  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      }
    };
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  const trapTab = (e: KeyboardEvent) => {
    if (e.key !== "Tab" || !sheetRef.current) return;
    const items = Array.from(
      sheetRef.current.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea, [tabindex]:not([tabindex="-1"])'),
    ).filter((el) => el.offsetParent !== null);
    if (!items.length) return;
    const first = items[0];
    const last = items[items.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  };

  const printed = useMemo(() => readPrintedResources(lesson?.printed_resources), [lesson]);
  // Sessions made on Create carry their printed resources as words, drawn with the print kit.
  const made = useMemo(() => {
    const list = (lesson?.ai_notes as { create?: { printables_wanted?: unknown } } | null)?.create?.printables_wanted;
    return Array.isArray(list) ? (list.filter((p) => p && typeof p === "object") as MadePrintable[]) : [];
  }, [lesson]);
  const printCount = printed.length + made.length;
  const tabs: [Tab, string][] = [
    ["clock", "Clock"],
    ["list", "List"],
    ["printed", `Printed resources${printCount ? ` (${printCount})` : ""}`],
    ["about", "About"],
    ...(isAdmin ? ([["manage", "Manage"]] as [Tab, string][]) : []),
  ];
  const create = (lesson?.ai_notes as { create?: { shape?: string; steps?: { activity?: string | null; kind?: string | null }[] } } | null)?.create;
  const mode = create?.shape && create.shape in MODES ? MODES[create.shape as ShapeId] : null;
  const steps: ClockStep[] = useMemo(() => {
    const notes = new Map((lesson?.ai_notes?.run_sheet ?? []).map((r) => [r.slot_index, r.teacher_says ?? ""]));
    return slots.map((slot, index) => {
      const made = create?.steps?.[index];
      return {
        id: slot.id,
        index,
        phase: slot.lead_phase ?? "",
        mins: Number(slot.duration_mins) || 1,
        kind: stepKind(slot.host_content, slot.screen1_content, made?.kind),
        name: stepTitle(slot),
        activity: made?.activity ? (activityById(made.activity)?.name ?? null) : null,
        host: slot.host_content,
        learner: slot.screen1_content,
        teacherSays: notes.get(index) ?? "",
      };
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slots, lesson]);
  const at = Math.min(step, Math.max(0, steps.length - 1));
  const tabKeys = (e: KeyboardEvent, i: number) => {
    const n = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!n && e.key !== "Home" && e.key !== "End") return;
    e.preventDefault();
    const next = e.key === "Home" ? 0 : e.key === "End" ? tabs.length - 1 : (i + n + tabs.length) % tabs.length;
    setTab(tabs[next][0]);
    document.getElementById(`lib-tab-${tabs[next][0]}`)?.focus();
  };

  const title = lesson?.title ?? "";
  // Slides that will not work as planned once tablets join: a note, never a blocker.
  const tabletNote = useMemo(() => tabletIssues(slots as unknown as CheckSlot[]).filter((x) => x.level !== "info"), [slots]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-[rgba(1,10,30,0.8)] px-3 pt-3 pb-6 sm:px-4 sm:pt-6"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <CreateStyles />
      <div
        ref={sheetRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="lib-sheet-title"
        onKeyDown={trapTab}
        className="cr-in relative w-full max-w-[1180px] overflow-hidden rounded-[26px] bg-[#0a2456] text-[#f4f1ff]"
      >
        <button
          ref={closeRef}
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="absolute right-3.5 top-3.5 z-10 grid h-[38px] w-[38px] place-items-center rounded-full bg-[#021841] text-[17px] focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-[#ffd30c]"
        >
          ✕
        </button>

        <header className="flex flex-wrap items-end gap-x-5 gap-y-3 px-5 pt-5 pb-4 pr-16">
          <div className="min-w-0 flex-[1_1_320px]">
            {lesson && (
              <span
                className="mb-1.5 inline-block rounded-full px-3 py-0.5 text-xs font-bold"
                style={mode ? { background: mode.bg, color: mode.ink } : { background: "#13306b", color: "#f4f1ff" }}
              >
                {[mode?.name ?? lesson.category, lesson.level, lesson.estimated_duration_mins ? `${lesson.estimated_duration_mins} min` : ""]
                  .filter(Boolean)
                  .join(" · ")}
                {lesson.archived && " · Archived"}
              </span>
            )}
            <h2 id="lib-sheet-title" style={DISPLAY} className="m-0 text-[clamp(24px,3vw,38px)] leading-[1.1] [text-wrap:balance]">
              {loading ? "Loading…" : title || "That session could not be found"}
            </h2>
          </div>
          {lesson && (
            <div className="flex flex-wrap items-center gap-2.5">
              {/* One button (Clark, 11 Dec 2026: "default can be fully open on tablets"): a tablet
                  class, or the room's two touch screens when the box is ticked. */}
              <button type="button" className={btnGo} disabled={launching} onClick={() => onRun(touchScreens ? "room" : "tablet")}>
                ▶ {launching ? "Starting…" : runWord}
              </button>
              <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-semibold">
                <input
                  type="checkbox"
                  checked={touchScreens}
                  onChange={(e) => setTouchScreens(e.target.checked)}
                  className="h-5 w-5 accent-[#f44614]"
                />
                Using the room's 2 touch screens
              </label>
              <a href={`/preview/${lesson.id}`} target="_blank" rel="noopener" className={btnGhost}>
                Try it first
              </a>
            </div>
          )}
          {lesson && (
            <p className="m-0 basis-full text-sm text-[#9fb0d6]">
              {touchScreens
                ? "The big screen shows a code for each touch screen."
                : "Learners join on any tablet or phone with the code on the big screen."}
            </p>
          )}
          {lesson && !touchScreens && tabletNote.length > 0 && (
            <details className="m-0 basis-full text-sm text-[#9fb0d6]">
              <summary className="cursor-pointer">
                {tabletNote.length === 1 ? "1 slide" : `${tabletNote.length} slides`} will not work as planned on tablets
              </summary>
              <p className="m-0 mt-1.5 whitespace-pre-line">{describeIssues(tabletNote)}</p>
            </details>
          )}
          {problem && (
            <p role="alert" className="m-0 basis-full font-semibold text-[#ff9a7a]">
              {problem}
            </p>
          )}
        </header>

        {lesson && (
          <>
            <div className="px-5">
              <div role="tablist" aria-label="Show" className="inline-flex max-w-full flex-wrap rounded-[22px] bg-[#021841] p-1">
                {tabs.map(([key, label], i) => (
                  <button
                    key={key}
                    id={`lib-tab-${key}`}
                    type="button"
                    role="tab"
                    aria-selected={tab === key}
                    aria-controls="lib-tabpanel"
                    tabIndex={tab === key ? 0 : -1}
                    onClick={() => setTab(key)}
                    onKeyDown={(e) => tabKeys(e, i)}
                    className={`rounded-full px-3.5 py-1.5 text-[13px] focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-[#ffd30c] ${
                      tab === key ? "bg-[#f4f1ff] font-bold text-[#021841]" : "text-[#9fb0d6] hover:text-[#f4f1ff]"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
            <div id="lib-tabpanel" role="tabpanel" aria-labelledby={`lib-tab-${tab}`} tabIndex={-1} className="grid gap-[18px] px-5 pt-4 pb-6 outline-none">
              {tab === "clock" &&
                (steps.length ? (
                  <div className="grid items-center gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(340px,420px)]">
                    <LibraryClock steps={steps} selected={at} onSelect={setStep} />
                    <StepPanel
                      key={at}
                      step={steps[at]}
                      count={steps.length}
                      onPrev={() => setStep((at - 1 + steps.length) % steps.length)}
                      onNext={() => setStep((at + 1) % steps.length)}
                    />
                  </div>
                ) : (
                  <p className="m-0 text-[#9fb0d6]">This session has no slides yet.</p>
                ))}
              {tab === "list" && (
                <>
                  <StepList
                    steps={steps}
                    onOpen={(i) => {
                      setStep(i);
                      setTab("clock");
                    }}
                  />
                  {steps.length > 0 && (
                    <div>
                      <button type="button" className={btnGhost} onClick={() => printRunningOrder(lesson, slots)}>
                        Print the running order
                      </button>
                    </div>
                  )}
                </>
              )}
              {tab === "printed" && (
                <>
                  {made.length > 0 && (
                    <div className="h-[62vh]">
                      <MadePages list={made} title={lesson.title} zoom={0.45} />
                    </div>
                  )}
                  {(printed.length > 0 || made.length === 0) && <PrintedPane list={printed} />}
                </>
              )}
              {tab === "about" && <Overview lesson={lesson} slots={slots} printed={printed} made={made.length} />}
              {tab === "manage" && isAdmin && (
                <ManagePane
                  key={version}
                  lesson={lesson}
                  printed={printed}
                  featuredCount={featuredCount ?? 0}
                  onChanged={() => {
                    setVersion((v) => v + 1);
                    onChanged?.();
                  }}
                  onDeleted={() => onChanged?.(true)}
                />
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function Overview({ lesson, slots, printed, made = 0 }: { lesson: SheetLesson; slots: PlanSlot[]; printed: PrintedResource[]; made?: number }) {
  // Page counts are known once a file is in storage; until then, count the files.
  const pages = totalPages(printed);
  const printNote = made
    ? `${made} printed resource${made === 1 ? "" : "s"} made with the session (see Printed resources).`
    : !printed.length
    ? "Nothing printed."
    : printed.every((r) => r.pages)
      ? `${pages} printed page${pages === 1 ? "" : "s"} (see Printed resources).`
      : `Printed pages: see Printed resources.`;
  const aims = lesson.ai_notes?.objectives ?? [];
  const what = lesson.description || lesson.ai_notes?.rationale || "";
  const delivery = lesson.delivery ?? "room";
  const screens =
    delivery === "tablet"
      ? "A big screen, and tablets or phones for the learners."
      : delivery === "both"
        ? "A big screen, and the two touch screens or tablets and phones."
        : "The big screen and the two touch screens.";
  const needs = [
    `${screens} ${printNote}`,
    ...beforeYouStart(slots).slice(0, 4),
  ];
  return (
    <div className="grid max-w-[78ch] items-start gap-6">
      <div className="grid gap-4">
        {what && (
          <div>
            <h4 className={h4}>What it is</h4>
            <p className="m-0 max-w-[62ch]">{what}</p>
          </div>
        )}
        {aims.length > 0 && (
          <div>
            <h4 className={h4}>Learning aims</h4>
            <ol className="m-0 grid gap-1 pl-5">
              {aims.map((a, i) => <li key={i}>{a}</li>)}
            </ol>
          </div>
        )}
        <div>
          <h4 className={h4}>What you need</h4>
          <ul className="m-0 grid gap-1 pl-5">
            {needs.map((n, i) => <li key={i}>{n}</li>)}
          </ul>
        </div>
        {lesson.ai_notes?.safety_note && (
          <div>
            <h4 className={h4}>Take care</h4>
            <p className="m-0 max-w-[62ch]">{lesson.ai_notes.safety_note}</p>
          </div>
        )}
      </div>
    </div>
  );
}

const stepTitle = (slot: PlanSlot) => slot.name?.trim() || activityFor(slot).title;

/** The running order on paper: every step under its LEAD phase, with minutes and what you say. */
function printRunningOrder(lesson: SheetLesson, slots: PlanSlot[]) {
  const notes = new Map((lesson.ai_notes?.run_sheet ?? []).map((r) => [r.slot_index, r.teacher_says ?? ""]));
  const groups = groupByPhase(slots);
  const body = groups
    .map(
      (g) => `<h2><b style="background:${PHASE_TONES[g.phase].bg}">${PHASE_TONES[g.phase].letter}</b>${escapeHtml(g.phase)}</h2>` +
        g.slots
          .map(({ slot, index }) => {
            const note = notes.get(index);
            return `<div class="row"><span class="n">${index + 1}</span><div><strong>${escapeHtml(stepTitle(slot))}</strong>${note ? `<p>${escapeHtml(note)}</p>` : ""}</div><span class="m">${slot.duration_mins} min</span></div>`;
          })
          .join(""),
    )
    .join("");
  printHtml(
    `${lesson.title}: running order`,
    `<h1>${escapeHtml(lesson.title)}</h1><p class="sub">${escapeHtml(quietLine(lesson))} · running order</p>${body}`,
    "body{padding:14mm}h1{font-size:22px;margin:0}.sub{color:#555;margin:4px 0 14px}h2{font-size:15px;margin:16px 0 6px;display:flex;align-items:center;gap:8px}h2 b{display:inline-grid;place-items:center;width:22px;height:22px;border-radius:6px;font-size:12px}.row{display:grid;grid-template-columns:28px 1fr auto;gap:10px;padding:7px 0;border-bottom:1px solid #ddd;break-inside:avoid;font-size:13px}.row p{margin:3px 0 0;color:#333}.n{color:#777}.m{color:#555;white-space:nowrap}",
  );
}
