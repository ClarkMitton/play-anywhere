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

/**
 * paper: printed pieces to handle (cards, worksheets); write: written at the
 * tables on paper or a mini whiteboard, nothing printed; hands: trying it
 * with what is on the table; talk: talking (Clark, 9 Dec 2026: rooms with
 * mini whiteboards were told "the printed sheets" when nothing was printed).
 */
export type OffScreen = "paper" | "write" | "hands" | "talk";

/**
 * The Create activities done at the tables with nothing printed (written on
 * paper or a whiteboard), and the one done with real things. Every other
 * paper activity is printed. hostAnswers.test.ts checks these against the bank.
 */
export const WRITTEN_ACTIVITIES = new Set(["write_rules", "exam_question", "team_product"]);
export const HANDS_ON_ACTIVITIES = new Set(["have_a_go"]);

const PRINTED = /\b(card|cards|sheet|worksheet|print|printed|cut|sort|stick|diamond|strip|strips|booklet|case file|envelope|mat)\b/i;
const WRITE = /\b(paper|write|written|draw|pen|whiteboard|whiteboards|table task|plate|poster|list)\b/i;
const TALK = /\b(talk|discuss|discussion|partner|pair|pairs|group|tell|share|explain to|ask your|debate|argue|role ?play|interview each other)\b/i;
const SLIDES = new Set(["designed_slide", "text_slide", "image", "waiting"]);

function words(c: Content): string {
  const o = (c ?? {}) as Record<string, unknown>;
  const list = Array.isArray(o.points) ? (o.points as unknown[]).join(" ") : "";
  return [o.kicker, o.title, o.text, o.chip, o.subtitle, list].filter((x) => typeof x === "string").join(" ");
}

/**
 * Whether a step happens away from the screens, and how. A session made on
 * Create says so (`stored`, its step kind, with `activity` telling printed
 * from written from hands-on); otherwise only when every screen shows a plain
 * slide and the slide's words say what to do (cards, worksheet... for
 * printed; write, paper, whiteboard... for written; talk, discuss... for talk).
 */
export function offScreen(
  slot: { host?: unknown; screen1?: unknown; screen2?: unknown } | null | undefined,
  stored?: string | null,
  activity?: string | null,
): OffScreen | null {
  if (stored === "talk") return "talk";
  if (stored === "paper") {
    if (activity && HANDS_ON_ACTIVITIES.has(activity)) return "hands";
    if (activity && WRITTEN_ACTIVITIES.has(activity)) return "write";
    if (activity) return "paper";
    // A step of the tutor's own, or saved before activities were kept: its words decide.
    return wordsKind(slot) === "write" ? "write" : "paper";
  }
  if (stored) return null;
  return wordsKind(slot);
}

function wordsKind(slot: { host?: unknown; screen1?: unknown; screen2?: unknown } | null | undefined): OffScreen | null {
  if (!slot) return null;
  const sides = [slot.host, slot.screen1, slot.screen2] as Content[];
  if (!sides.every((c) => !c?.type || SLIDES.has(c.type))) return null;
  const text = sides.map(words).join(" ");
  if (PRINTED.test(text)) return "paper";
  if (WRITE.test(text)) return "write";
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
  for (const raw of [slot.screen1_content, slot.screen2_content, slot.host_content] as (Ask & { questions?: unknown })[]) {
    // A round of exactly one question is a single question: Create's closing
    // question (D3) is written so, because a lone multiple choice is not
    // allowed on screen 1 in the room.
    const qs = raw?.type === "question_round" && Array.isArray(raw.questions) ? (raw.questions as Ask[]) : null;
    const c = qs ? (qs.length === 1 ? qs[0] : null) : raw;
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
