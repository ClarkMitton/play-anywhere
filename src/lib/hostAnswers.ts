// What the big screen can show besides its own slide (Clark, 9 Dec 2026:
// "answers aren't popping up to main screen ... so we can't check").
//
// Many steps put a slide on the big screen while learners vote, answer or
// send words on their screens. The big screen then has nowhere to show the
// answers. The Host offers "Show answers": it draws the learners' activity
// as the big screen would (the same content, so the same answer keys), and
// back to the slide again.

type Content = { type?: string } | null | undefined;

/** Activities whose big-screen view shows what learners sent. */
export const ANSWER_TYPES = new Set([
  "voting",
  "multiple_choice",
  "true_or_false",
  "question_round",
  "word_cloud",
  "padlet",
  "whiteboard",
  "confidence_checker",
]);

/**
 * The learner content whose answers the big screen could show, or null when
 * the big screen already shows them (its own content is that activity) or
 * nobody answers on this step.
 */
export function answersToShow(slot: { host?: unknown; screen1?: unknown; screen2?: unknown } | null | undefined): Content {
  if (!slot) return null;
  const host = slot.host as Content;
  if (host?.type && ANSWER_TYPES.has(host.type)) return null;
  for (const side of [slot.screen1, slot.screen2] as Content[]) {
    if (side?.type && ANSWER_TYPES.has(side.type)) return side;
  }
  return null;
}

// ── Steps away from the screens ───────────────────────────────────────────

export type OffScreen = "paper" | "talk";

const PAPER = /\b(card|cards|paper|sheet|worksheet|print|printed|cut|sort|stick|write|written|draw|pen|table task|diamond|strip|plate|poster|booklet|case file)\b/i;
const TALK = /\b(talk|discuss|discussion|partner|pair|pairs|group|tell|share|explain to|ask your|debate|argue|role ?play|interview each other)\b/i;
const SLIDES = new Set(["designed_slide", "text_slide", "image", "waiting"]);

function words(c: Content): string {
  const o = (c ?? {}) as Record<string, unknown>;
  const list = Array.isArray(o.points) ? (o.points as unknown[]).join(" ") : "";
  return [o.kicker, o.title, o.text, o.chip, o.subtitle, list].filter((x) => typeof x === "string").join(" ");
}

/**
 * Whether a step happens away from the screens: on paper at the tables, or
 * talking. A session made on Create says so (`stored`, its step kind);
 * otherwise only when every screen shows a plain slide and the slide's words
 * say what to do (cards, worksheet, write... or talk, discuss, partner...).
 */
export function offScreen(
  slot: { host?: unknown; screen1?: unknown; screen2?: unknown } | null | undefined,
  stored?: string | null,
): OffScreen | null {
  if (stored === "paper" || stored === "talk") return stored;
  if (stored) return null;
  if (!slot) return null;
  const sides = [slot.host, slot.screen1, slot.screen2] as Content[];
  if (!sides.every((c) => !c?.type || SLIDES.has(c.type))) return null;
  const text = sides.map(words).join(" ");
  if (PAPER.test(text)) return "paper";
  if (TALK.test(text)) return "talk";
  return null;
}

// ── True or false, the big way ─────────────────────────────────────────────

type TfRow = { participant_id?: string | null; screen_role?: string; response_data: { answer: number | string } };

/**
 * How the class split on a true or false question. Each learner on a tablet
 * counts once (their last answer); on the room's touch screens each screen
 * counts once (its last answer). Rows oldest first.
 */
export function trueFalseSplit(rows: TfRow[]): { yes: number; no: number; total: number } {
  const last = new Map<string, string>();
  for (const r of rows) {
    const who = r.participant_id ? `p:${r.participant_id}` : `s:${r.screen_role ?? "?"}`;
    last.set(who, String(r.response_data?.answer));
  }
  let yes = 0;
  let no = 0;
  for (const a of last.values()) {
    if (a === "true") yes++;
    else if (a === "false") no++;
  }
  return { yes, no, total: yes + no };
}

// ── Before and after ───────────────────────────────────────────────────────

type Ask = { type?: string; options?: unknown; question?: unknown; text?: unknown };
const ASK_TYPES = new Set(["voting", "multiple_choice"]);

function askOf(slot: { host_content?: unknown; screen1_content?: unknown; screen2_content?: unknown }): Ask | null {
  for (const c of [slot.screen1_content, slot.screen2_content, slot.host_content] as Ask[]) {
    if (c?.type && ASK_TYPES.has(c.type) && Array.isArray(c.options) && c.options.length > 1) return c;
  }
  return null;
}

const norm = (o: unknown) => String(o ?? "").trim().toLowerCase().replace(/\s+/g, " ");

/**
 * The same choices asked earlier in the lesson (Clark, 9 Dec 2026: "votes
 * before and after"). For the step at `index`, the nearest earlier step whose
 * vote or multiple choice has the same options in the same order, so the big
 * screen can show how the class's answers moved. Null when there is none.
 */
export function earlierAsk<S extends { host_content?: unknown; screen1_content?: unknown; screen2_content?: unknown }>(
  slots: S[],
  index: number,
): { content: Ask; step: number } | null {
  const now = slots[index] ? askOf(slots[index]) : null;
  if (!now) return null;
  const want = (now.options as unknown[]).map(norm).join("|");
  for (let i = index - 1; i >= 0; i--) {
    const then = askOf(slots[i]);
    if (then && (then.options as unknown[]).map(norm).join("|") === want) return { content: then, step: i + 1 };
  }
  return null;
}

// ── Table photos ───────────────────────────────────────────────────────────

/**
 * On a paper step in a tablet class, one tablet per table photographs the
 * table's work (Clark, 9 Dec 2026: "paper tasks table photos"). The photos are
 * whiteboard answers on a board named after the step, so the big screen shows
 * them with the whiteboard's gallery: held until the tutor shows each one.
 */
export function tablePhotoBoard(stepIndex: number): { type: "whiteboard"; title: string } {
  return { type: "whiteboard", title: `Your table's work · step ${stepIndex + 1}` };
}
