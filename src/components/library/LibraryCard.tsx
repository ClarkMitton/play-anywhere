// The library's card and shelf. A card is the session's first slide as a
// thumbnail, the title, and one quiet line. Nothing else.

import { useState, type ReactNode } from "react";
import type { ContentDef } from "@/types/slot";
import { SlotThumbnail } from "@/components/SlotThumbnail";
import { ScreendIcon } from "@/components/ScreendLogo";
import { quietLine, type LibraryLesson } from "@/lib/library";

export const LIB = {
  ground: "#021841",
  panel: "#0a2456",
  panel2: "#13306b",
  line: "#27407c",
  ink: "#f4f1ff",
  mute: "#9fb0d6",
  flame: "#f44614",
  sun: "#ffd30c",
} as const;

/** The first slide, drawn as the app draws it, in a 16:9 frame. */
export function LessonThumb({ content, title, className = "" }: { content?: ContentDef; title: string; className?: string }) {
  return (
    <div className={`relative aspect-video overflow-hidden rounded-xl bg-[#0a2456] ${className}`} style={{ containerType: "inline-size" }}>
      {content ? (
        <div className="absolute inset-0 [&>div]:rounded-none [&>div]:border-0">
          <SlotThumbnail content={content} tag="H" size="lg" role="host" showTag={false} />
        </div>
      ) : (
        <div className="absolute inset-0 flex flex-col justify-end gap-2 p-[7%] bg-[#13306b]">
          <ScreendIcon className="w-[16%]" />
          <div className="font-bold leading-tight text-[#f4f1ff] line-clamp-2" style={{ fontSize: "7cqw" }}>
            {title}
          </div>
        </div>
      )}
    </div>
  );
}

/** How many sessions may be featured at once (the front page shows five). */
export const FEATURE_LIMIT = 5;

export function LessonCard({
  lesson,
  cover,
  onOpen,
  onToggleFeatured,
}: {
  lesson: LibraryLesson;
  cover?: ContentDef;
  onOpen: (el: HTMLElement) => void;
  /** Admins only: a star at the card's top right that features or unfeatures it. */
  onToggleFeatured?: (l: LibraryLesson) => void;
}) {
  return (
    <div className="relative min-w-0 snap-start">
      {onToggleFeatured && (
        <button
          type="button"
          onClick={() => onToggleFeatured(lesson)}
          aria-pressed={lesson.featured}
          aria-label={lesson.featured ? `Unfeature ${lesson.title}` : `Feature ${lesson.title}`}
          title={lesson.featured ? "Featured: press to unfeature" : "Press to feature"}
          className={`absolute top-1.5 right-1.5 z-10 grid h-8 w-8 place-items-center rounded-full border-2 text-[17px] leading-none shadow-md transition-transform hover:scale-110 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ffd30c] ${
            lesson.featured
              ? "border-[#ffd30c] bg-[#ffd30c] text-[#021841]"
              : "border-[#f4f1ff]/70 bg-[#021841]/80 text-[#f4f1ff]/80 hover:border-[#ffd30c] hover:text-[#ffd30c]"
          }`}
        >
          {lesson.featured ? "★" : "☆"}
        </button>
      )}
    <button
      type="button"
      onClick={(e) => onOpen(e.currentTarget)}
      className="group flex min-w-0 flex-col gap-2 text-left outline-none"
      aria-label={`${lesson.title}. ${quietLine(lesson)}. Open details`}
    >
      <div className="rounded-xl outline outline-2 outline-offset-[3px] outline-transparent transition-[transform,outline-color] duration-150 group-hover:-translate-y-[3px] group-hover:outline-[#ffd30c] group-focus-visible:-translate-y-[3px] group-focus-visible:outline-[#ffd30c] motion-reduce:transition-none motion-reduce:group-hover:translate-y-0">
        <LessonThumb content={cover} title={lesson.title} />
      </div>
      <h3 className="m-0 text-[14.5px] font-semibold leading-snug text-[#f4f1ff] line-clamp-2">{lesson.title}</h3>
      <small className="text-[12.5px] text-[#9fb0d6]">{quietLine(lesson)}</small>
      {lesson.published === false && (
        <small className="w-fit rounded-full bg-[#2a1c05] px-2 py-0.5 text-[11px] font-semibold text-[#ffcf86]">Not published yet</small>
      )}
    </button>
    </div>
  );
}

/**
 * A shelf: a title, and a row that scrolls sideways. "See all N" opens the row
 * into a grid. `grid` shows it as a grid from the start (All sessions, results).
 */
export function Shelf({
  title,
  lessons,
  covers,
  onOpen,
  grid = false,
  empty,
  extra,
  onToggleFeatured,
}: {
  title: string;
  lessons: LibraryLesson[];
  covers: Record<string, ContentDef>;
  onOpen: (l: LibraryLesson, el: HTMLElement) => void;
  grid?: boolean;
  empty?: string;
  extra?: ReactNode;
  /** Admins: puts a feature star on every card. */
  onToggleFeatured?: (l: LibraryLesson) => void;
}) {
  const [all, setAll] = useState(false);
  const asGrid = grid || all;
  const id = `shelf-${title.replace(/\W+/g, "-").toLowerCase()}`;
  return (
    <section className="flex min-w-0 flex-col gap-3" aria-labelledby={id}>
      <header className="flex items-baseline gap-3">
        <h2 id={id} className="m-0 text-lg font-semibold text-[#f4f1ff]">
          {title}
        </h2>
        {extra}
        {!grid && lessons.length > 3 && (
          <button
            type="button"
            onClick={() => setAll((v) => !v)}
            aria-expanded={all}
            className="ml-auto text-[13px] text-[#9fb0d6] underline underline-offset-[3px] hover:text-[#f4f1ff] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#ffd30c] rounded"
          >
            {all ? "Show as a row" : `See all ${lessons.length}`}
          </button>
        )}
      </header>
      {lessons.length === 0 ? (
        <p className="m-0 text-[#9fb0d6]">{empty ?? "Nothing here yet."}</p>
      ) : (
        <div
          className={
            asGrid
              ? "grid gap-x-[18px] gap-y-6 px-0.5 pt-1 pb-3 [grid-template-columns:repeat(auto-fill,minmax(220px,1fr))]"
              : "grid grid-flow-col auto-cols-[minmax(230px,262px)] gap-[18px] overflow-x-auto px-0.5 pt-1 pb-3 snap-x snap-proximity"
          }
        >
          {lessons.map((l) => (
            <LessonCard key={l.id} lesson={l} cover={covers[l.id]} onOpen={(el) => onOpen(l, el)} onToggleFeatured={onToggleFeatured} />
          ))}
        </div>
      )}
    </section>
  );
}
