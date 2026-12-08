// The library's details sheet: opens over the page when a card is pressed,
// Escape or ✕ closes it. Header: the first slide, the title and the actions
// (Run it, Try it first, Printed resources). Tabs: Overview, Running order,
// Printed resources, and Manage for admins. It replaces the old teacher plan
// and lesson card buttons; /admin/plan and /card still open on their own.

import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import type { ContentDef } from "@/types/slot";
import { supabase } from "@/integrations/supabase/client";
import type { PlanAiNotes, PlanSlot } from "@/lib/planExport";
import { activityFor, beforeYouStart } from "@/lib/teacherPlan";
import { PHASE_TONES, groupByPhase, phaseMinutes, quietLine } from "@/lib/library";
import { readPrintedResources, totalPages, type PrintedResource } from "@/lib/printedResources";
import { LessonThumb } from "./LibraryCard";
import { SlotThumbnail } from "@/components/SlotThumbnail";
import { PrintedPane } from "./PrintedPane";
import { MadePages } from "@/components/create/MadePages";
import type { MadePrintable } from "@/lib/printKit";
import { ManagePane } from "./ManagePane";
import { escapeHtml, printHtml } from "./print";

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

type Tab = "overview" | "order" | "printed" | "manage";


const btnGo =
  "inline-flex items-center gap-2 rounded-xl bg-[#f44614] px-5 py-3 font-bold text-white hover:brightness-110 focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[#ffd30c] disabled:opacity-50";
const btnGhost =
  "inline-flex items-center rounded-xl border border-[#27407c] px-4 py-2.5 font-semibold text-[#f4f1ff] hover:border-[#f4f1ff] focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[#ffd30c] disabled:opacity-50";
const h4 = "m-0 mb-1.5 text-xs font-semibold uppercase tracking-[0.12em] text-[#9fb0d6]";

export function DetailsSheet({
  lessonId,
  cover,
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
  cover?: ContentDef;
  isAdmin: boolean;
  launching: boolean;
  featuredCount?: number;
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
  const [tab, setTab] = useState<Tab>("overview");
  const [version, setVersion] = useState(0);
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
    ["overview", "Overview"],
    ["order", "Running order"],
    ["printed", `Printed resources${printCount ? ` (${printCount})` : ""}`],
    ...(isAdmin ? ([["manage", "Manage"]] as [Tab, string][]) : []),
  ];
  const tabKeys = (e: KeyboardEvent, i: number) => {
    const n = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!n && e.key !== "Home" && e.key !== "End") return;
    e.preventDefault();
    const next = e.key === "Home" ? 0 : e.key === "End" ? tabs.length - 1 : (i + n + tabs.length) % tabs.length;
    setTab(tabs[next][0]);
    document.getElementById(`lib-tab-${tabs[next][0]}`)?.focus();
  };

  const delivery = lesson?.delivery ?? "room";
  const title = lesson?.title ?? "";

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-[rgba(1,10,30,0.8)] px-4 pt-4 pb-6 sm:pt-10"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={sheetRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="lib-sheet-title"
        onKeyDown={trapTab}
        className="relative w-full max-w-[940px] overflow-hidden rounded-[20px] bg-[#0a2456] text-[#f4f1ff] animate-in fade-in slide-in-from-bottom-4 duration-300 motion-reduce:animate-none"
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

        <div className="grid items-center gap-5 p-5 sm:grid-cols-[minmax(0,300px)_minmax(0,1fr)]">
          <LessonThumb content={cover} title={title} />
          <div className="min-w-0">
            <span className="text-[11.5px] font-semibold uppercase tracking-[0.14em] text-[#9fb0d6]">
              {lesson ? [lesson.category, lesson.level, lesson.estimated_duration_mins ? `${lesson.estimated_duration_mins} min` : ""].filter(Boolean).join(" · ") : " "}
              {lesson?.archived && " · Archived"}
            </span>
            <h2
              id="lib-sheet-title"
              className="mb-3 mr-11 mt-1.5 text-[clamp(22px,3.2vw,31px)] leading-[1.1] [text-wrap:balance]"
              style={{ fontFamily: '"Titan One", "Lexend", system-ui, sans-serif', fontWeight: 400 }}
            >
              {loading ? "Loading…" : title || "That session could not be found"}
            </h2>
            {lesson && (
              <div className="flex flex-wrap items-center gap-2.5">
                {delivery !== "tablet" && (
                  <button type="button" className={btnGo} disabled={launching} onClick={() => onRun("room")}>
                    ▶ {launching ? "Starting…" : delivery === "both" ? `${runWord} in the room` : runWord}
                  </button>
                )}
                {delivery !== "room" && (
                  <button type="button" className={delivery === "both" ? btnGhost : btnGo} disabled={launching} onClick={() => onRun("tablet")}>
                    {delivery === "both" ? "" : "▶ "}
                    {launching ? "Starting…" : `${runWord} with tablets`}
                  </button>
                )}
                <a href={`/preview/${lesson.id}`} target="_blank" rel="noopener" className={btnGhost}>
                  Try it first
                </a>
                {printCount > 0 && (
                  <button type="button" className={btnGhost} onClick={() => setTab("printed")}>
                    Printed resources
                  </button>
                )}
              </div>
            )}
            {problem && (
              <p role="alert" className="m-0 mt-3 font-semibold text-[#ff9a7a]">
                {problem}
              </p>
            )}
          </div>
        </div>

        {lesson && (
          <>
            <div role="tablist" aria-label="Session details" className="flex flex-wrap gap-x-[18px] border-b border-[#27407c] px-5">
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
                  className={`-mb-px border-b-[3px] py-2.5 font-semibold focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-[#ffd30c] ${
                    tab === key ? "border-[#ffd30c] text-[#f4f1ff]" : "border-transparent text-[#9fb0d6] hover:text-[#f4f1ff]"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            <div id="lib-tabpanel" role="tabpanel" aria-labelledby={`lib-tab-${tab}`} tabIndex={0} className="grid gap-[18px] px-5 pt-5 pb-6 outline-none">
              {tab === "overview" && <Overview lesson={lesson} slots={slots} printed={printed} made={made.length} />}
              {tab === "order" && <RunningOrder lesson={lesson} slots={slots} />}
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
  const minutes = phaseMinutes(slots);
  const hasLead = minutes.some((m) => m.mins > 0);
  return (
    <div className="grid items-start gap-6 md:grid-cols-[minmax(0,1fr)_210px]">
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
      <div>
        {hasLead ? (
          <LeadRing minutes={minutes} total={lesson.estimated_duration_mins || minutes.reduce((n, m) => n + m.mins, 0)} />
        ) : (
          <p className="m-0 text-center text-[#9fb0d6]">
            <span className="block text-3xl font-bold text-[#f4f1ff]">{lesson.estimated_duration_mins}</span>minutes, {slots.length} steps
          </p>
        )}
      </div>
    </div>
  );
}

/** Time in each part of LEAD, as a ring with the minutes in the middle. */
function LeadRing({ minutes, total }: { minutes: { phase: string; mins: number }[]; total: number }) {
  const R = 70;
  const C = 2 * Math.PI * R;
  const sum = minutes.reduce((n, m) => n + m.mins, 0) || 1;
  let at = 0;
  const label = minutes.filter((m) => m.mins).map((m) => `${m.phase} ${m.mins} minutes`).join(", ");
  return (
    <figure className="m-0">
      <svg viewBox="0 0 200 200" className="mx-auto block w-full max-w-[210px]" role="img" aria-label={`Time in each part of LEAD: ${label}`}>
        {minutes.map((m) => {
          if (!m.mins) return null;
          const len = Math.max((m.mins / sum) * C - 5, 1);
          const ang = (at / sum) * 360 - 90;
          const mid = ((at + m.mins / 2) / sum) * 2 * Math.PI - Math.PI / 2;
          at += m.mins;
          const t = PHASE_TONES[m.phase];
          return (
            <g key={m.phase}>
              <circle cx="100" cy="100" r={R} fill="none" stroke={t.bg} strokeWidth="26" strokeDasharray={`${len.toFixed(1)} 999`} transform={`rotate(${ang.toFixed(1)} 100 100)`} />
              {m.mins / sum > 0.07 && (
                <text x={(100 + R * Math.cos(mid)).toFixed(1)} y={(105 + R * Math.sin(mid)).toFixed(1)} textAnchor="middle" fontWeight="800" fontSize="14" fill={t.fg}>
                  {t.letter}
                </text>
              )}
            </g>
          );
        })}
        <text x="100" y="98" textAnchor="middle" fontFamily='"Titan One", Lexend, sans-serif' fontSize="30" fill="#f4f1ff">{total}</text>
        <text x="100" y="116" textAnchor="middle" fontSize="11" fill="#9fb0d6">minutes</text>
      </svg>
      <figcaption className="mt-1.5 grid grid-cols-2 gap-x-3 gap-y-0.5 text-[12.5px] text-[#9fb0d6]">
        {minutes.map((m) => (
          <span key={m.phase} className="flex items-center gap-1.5">
            <i className="inline-block h-2 w-2 rounded-full" style={{ background: PHASE_TONES[m.phase].bg }} />
            {m.phase} {m.mins}
          </span>
        ))}
      </figcaption>
    </figure>
  );
}

const stepTitle = (slot: PlanSlot) => slot.name?.trim() || activityFor(slot).title;

function RunningOrder({ lesson, slots }: { lesson: SheetLesson; slots: PlanSlot[] }) {
  const notes = new Map((lesson.ai_notes?.run_sheet ?? []).map((r) => [r.slot_index, r.teacher_says ?? ""]));
  const groups = groupByPhase(slots);
  if (!slots.length) return <p className="m-0 text-[#9fb0d6]">This session has no slides yet.</p>;

  const print = () => {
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
  };

  return (
    <>
      <div className="grid gap-4">
        {groups.map((g) => {
          const t = PHASE_TONES[g.phase];
          return (
            <section key={g.phase} className="grid gap-1.5" aria-label={g.phase}>
              <h5 className="m-0 mb-0.5 flex items-center gap-2 text-sm font-semibold">
                <b className="inline-grid h-6 w-6 place-items-center rounded-[7px] text-[13px] font-extrabold" style={{ background: t.bg, color: t.fg }}>
                  {t.letter}
                </b>
                {g.phase}
              </h5>
              {g.slots.map(({ slot, index }) => {
                const note = notes.get(index);
                return (
                  <div key={slot.id} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-[10px] bg-[#021841] px-3 py-2 text-[13.5px]">
                    <div className="flex gap-1.5" aria-hidden="true">
                      <div className="w-[88px] aspect-video [&>div]:rounded-[5px] [&>div]:border-0">
                        <SlotThumbnail content={slot.host_content} tag="H" role="host" showTag={false} />
                      </div>
                      <div className="hidden w-[52px] aspect-video sm:block [&>div]:rounded-[5px] [&>div]:border-0" title="Learner screen">
                        <SlotThumbnail content={slot.screen1_content} tag="1" role="screen" showTag={false} />
                      </div>
                    </div>
                    <div className="min-w-0">
                      <div className="font-semibold">
                        <span className="mr-1.5 text-[#9fb0d6] tabular-nums">{index + 1}.</span>
                        {stepTitle(slot)}
                      </div>
                      {note && <p className="m-0 mt-0.5 line-clamp-2 text-[12.5px] text-[#9fb0d6]">{note}</p>}
                    </div>
                    <span className="whitespace-nowrap text-[#9fb0d6] tabular-nums">{slot.duration_mins} min</span>
                  </div>
                );
              })}
            </section>
          );
        })}
      </div>
      <div className="flex flex-wrap gap-2.5">
        <button type="button" className={btnGhost} onClick={print}>
          Print the running order
        </button>
      </div>
    </>
  );
}
