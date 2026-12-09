// A step that happens away from the screens (printed paper, writing, trying it, or talk)
// says so in big letters on every screen, so the room knows what to do at a
// glance (Clark, 9 Dec 2026: "it needs to be more visible so they know what
// they are doing instantly"). lib/hostAnswers.ts offScreen decides when.

import { BLOB_RADIUS, BRAND } from "@/components/BrandKit";
import type { OffScreen } from "@/lib/hostAnswers";

const LOOK: Record<OffScreen, { icon: string; title: string; host: string; learner: string; bg: string; fg: string }> = {
  paper: {
    icon: "📄",
    title: "On paper",
    host: "At your tables, with the printed sheets",
    learner: "Put the screen down and use the paper on your table",
    bg: BRAND.amber,
    fg: BRAND.navy,
  },
  write: {
    icon: "✏️",
    title: "Write it down",
    host: "At your tables: paper or a mini whiteboard",
    learner: "Put the screen down and write it on paper or a whiteboard",
    bg: BRAND.amber,
    fg: BRAND.navy,
  },
  hands: {
    icon: "🙌",
    title: "Have a go",
    host: "At your tables, with paper or the real things",
    learner: "Put the screen down and try it at your table",
    bg: BRAND.amber,
    fg: BRAND.navy,
  },
  talk: {
    icon: "💬",
    title: "Talk it through",
    host: "With the people next to you",
    learner: "Look up and talk with the people next to you",
    bg: BRAND.magenta,
    fg: "#ffffff",
  },
};

/** The big sticker at the top of the screen. `learner` uses the wording for a learner's own screen. */
export function OffScreenBanner({ kind, learner = false }: { kind: OffScreen; learner?: boolean }) {
  const l = LOOK[kind];
  return (
    <div
      role="status"
      className="pointer-events-none fixed inset-x-0 mx-auto z-40 flex w-fit max-w-[92vw] items-center gap-[1.4vmin] animate-slot-in"
      style={{
        top: "max(2vmin, 10px)",
        background: l.bg,
        color: l.fg,
        borderRadius: 28,
        border: `4px solid ${BRAND.cream}`,
        boxShadow: `0 0 0 2px ${BRAND.navy}, 6px 7px 0 2px ${BRAND.navy}`,
        padding: learner ? "10px 18px 10px 12px" : "1.2vmin 2.6vmin 1.2vmin 1.6vmin",
        transform: "rotate(-1.5deg)",
      }}
    >
      <span
        aria-hidden="true"
        className="grid shrink-0 place-items-center"
        style={{ width: learner ? 44 : "7vmin", height: learner ? 44 : "7vmin", borderRadius: BLOB_RADIUS, background: "rgba(255,255,255,.92)", fontSize: learner ? 24 : "4vmin" }}
      >
        {l.icon}
      </span>
      <span className="min-w-0">
        <span
          className="block leading-none"
          style={{ fontFamily: '"Titan One", "Lexend", sans-serif', fontSize: learner ? "1.5rem" : "clamp(1.6rem, 4.6vmin, 4rem)" }}
        >
          {l.title}
        </span>
        <span className="mt-1 block font-bold leading-tight" style={{ fontSize: learner ? "0.95rem" : "clamp(0.95rem, 2.2vmin, 1.9rem)" }}>
          {learner ? l.learner : l.host}
        </span>
      </span>
    </div>
  );
}
