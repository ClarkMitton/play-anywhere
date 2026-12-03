// The tablet check: which slides of a lesson will not work as intended when
// it runs with tablets. Used by the Stage Designer (for lessons made for
// tablets) and by "Run with tablets" on the staff page.
//
// Tablets show one side of each slide: the Screen 1 box, unless the slide's
// tablet_grouping is 'teams' or 'pairs' (then some tablets show Screen 2).

export type CheckSlot = {
  order_index?: number;
  name?: string | null;
  tablet_grouping?: string | null;
  host_content?: unknown;
  screen1_content?: unknown;
  screen2_content?: unknown;
};

export type TabletIssue = {
  slide: number; // 1-based, as tutors count
  name: string | null;
  /** stop: will not work. warn: probably not what you meant. info: a tip (data use), shown in the designer only. */
  level: "stop" | "warn" | "info";
  message: string;
};

/**
 * Activities that need the room's two touch screens; tablets show "your tutor
 * is running this one". The quiz buzzer left this list in package 9: on
 * tablets it is Blue v Red, each learner with their own buzzer.
 */
export const ROOM_ONLY_TYPES = new Set(["rotation_timer", "hazard_hotspots", "spot_difference", "questions_answers"]);
/** 40 copies of a video or sound at once is too much for classroom wifi and too loud. */
const MEDIA_TYPES = new Set(["youtube", "video", "audio", "audio_image"]);

const typeOf = (c: unknown) => ((c ?? {}) as { type?: string }).type ?? "waiting";
const ROOM_ONLY_NAMES: Record<string, string> = {
  rotation_timer: "the rotation timer",
  hazard_hotspots: "spot the hazard",
  spot_difference: "spot the difference",
  questions_answers: "Questions & Answers",
};

/** Same content on both learner sides? (Mirrored slides compare equal.) */
function sameSides(a: unknown, b: unknown): boolean {
  return JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
}

export function tabletIssues(slots: CheckSlot[]): TabletIssue[] {
  const out: TabletIssue[] = [];
  slots.forEach((s, i) => {
    const slide = i + 1;
    const name = s.name ?? null;
    const grouping = s.tablet_grouping ?? "everyone";
    const host = typeOf(s.host_content);
    const one = typeOf(s.screen1_content);
    const two = typeOf(s.screen2_content);
    const shown = grouping === "everyone" ? [one] : [one, two];

    const roomOnly = [host, ...shown].find((t) => ROOM_ONLY_TYPES.has(t));
    if (roomOnly) {
      out.push({
        slide, name, level: "stop",
        message: `Uses ${ROOM_ONLY_NAMES[roomOnly]}, which needs the room's two touch screens. Tablets will say the tutor is running it at the front.`,
      });
      return;
    }
    const hasPicture = (c: unknown) => {
      const x = (c ?? {}) as { type?: string; image_url?: string };
      return x.type === "image" || (x.type === "designed_slide" && !!x.image_url);
    };
    if (hasPicture(s.screen1_content) || (grouping !== "everyone" && hasPicture(s.screen2_content))) {
      // Every tablet downloads its own copy of a picture: 40 copies per slide.
      // Pictures on the big screen cost nothing per learner.
      out.push({
        slide, name, level: "info",
        message: "A picture on the tablets is downloaded by every tablet. Keep it on the big screen unless learners need it in their hands.",
      });
    }
    const media = shown.find((t) => MEDIA_TYPES.has(t));
    if (media)
      out.push({
        slide, name, level: "warn",
        message: "Plays video or sound on every tablet at once. Put it on the big screen instead.",
      });
    if (grouping === "everyone" && two !== "waiting" && !sameSides(s.screen1_content, s.screen2_content))
      out.push({
        slide, name, level: "warn",
        message: "Screen 1 and Screen 2 are different. Every tablet shows the Screen 1 side, so the Screen 2 side is not seen.",
      });
  });
  return out;
}

/** One line per issue, for a confirm box or a list. Tips (info) are left out: they are for the designer. */
export function describeIssues(issues: TabletIssue[]): string {
  return issues.filter((x) => x.level !== "info").map((x) => `Slide ${x.slide}${x.name ? ` (${x.name})` : ""}: ${x.message}`).join("\n");
}
