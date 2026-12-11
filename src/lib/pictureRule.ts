// Photo or illustration, decided per slide when Create finds pictures
// (Clark, 11 Dec 2026: "photos show the topic, illustrations show how we're
// working"). SCREEN'D's own illustrations are in lib/illustrations.ts.
//
//   photo                    the cover, the aims slide's setting photo (rules 1
//                            and 7) and anything learners look at closely
//                            (a whiteboard to mark up, a photo to label, the
//                            LOOK_CLOSELY activities). Only the cover may fall
//                            back to an illustration, and it is flagged.
//   illustration             slides about how the class is working, not the
//                            topic: aims revisited, the closing question, talk and
//                            paper steps, and every slide of a sensitive topic.
//                            No photo search at all.
//   photo_then_illustration  every other slide: a photo first, an illustration
//                            only when none passes.
//
// A slide shows one picture, so a photo and an illustration never share one.
// When neither fits the step keeps "No photo found" and the log says what was
// wanted. A match needs two of a picture's words (matchIllustrations), so a
// near miss is never used.

import { choicesOf } from "@/lib/createSession";
import { offScreen } from "@/lib/hostAnswers";
import { illustrationUrl, matchIllustrations, type Illustration } from "@/lib/illustrations";

export type PictureWay = "photo" | "illustration" | "photo_then_illustration";

/**
 * Steps about the session itself rather than the topic. The aims slide (L2)
 * is not one: it carries the setting's photo (rules 1 and 7), so it stays a
 * photo; "Aims revisited" and the closing question are.
 */
export const ACTIVITY_STEPS = new Set(["D3", "D4"]);
/** Steps that must show the real thing: the setting's photo. */
const REAL_STEPS = new Set(["L2"]);
/** Activities whose picture learners must look at closely (sessionShapes.ts LOOK_CLOSELY). */
const LOOK_CLOSELY = new Set(["picture_puzzle", "mystery_object", "photo_markup", "real_case", "team_whiteboard", "label_photo"]);

/** Topics where no stock photo of real people is shown. "Health and safety" is not one. */
const SENSITIVE = /\b(safeguard\w*|abuse\w*|neglect\w*|self[- ]harm|suicid\w*|mental health|wellbeing|anxiety|depress\w*|domestic|bully\w*|groom\w*|exploit\w*|radicali[sz]\w*|extremis\w*|drugs?|alcohol|addict\w*|sexual\w*|consent|relationships?|illness\w*|disease\w*|medical|medicine\w*|health|child|children|childcare|baby|babies|infants?|grief|bereave\w*|death|dying|eating disorders?)\b/i;

export function sensitiveTopic(text: string): boolean {
  return SENSITIVE.test(text.replace(/health\s*(and|&)\s*safety/gi, ""));
}

type Screen = Record<string, unknown>;
export type StepScreens = {
  step: string;
  activity?: string;
  kind?: string;
  slot: { host?: unknown; screen1?: unknown; screen2?: unknown };
  side: "host" | "screen1" | "screen2";
  screen: Screen;
};

export function pictureWay(s: StepScreens, opts: { sensitive?: boolean } = {}): PictureWay {
  const c = s.screen;
  if (c.layout === "cover") return "photo";
  if (c.type === "whiteboard" || (c.type === "match_sort" && c.mode === "label")) return "photo";
  // A sensitive topic comes before "look closely": a real case about neglect
  // or abuse must never put a stock photo of a real person (a toddler, in the
  // first live test, 11 Dec 2026) forward as the person it happened to.
  if (opts.sensitive) return "illustration";
  if (s.activity && LOOK_CLOSELY.has(s.activity)) return "photo";
  if (REAL_STEPS.has(s.step) && s.side === "host") return "photo";
  if (ACTIVITY_STEPS.has(s.step)) return "illustration";
  if (offScreen(s.slot, s.kind, s.activity)) return "illustration";
  return "photo_then_illustration";
}

/** The illustration for a slide's picture words, or null. Wide frames take a scene, anything else may take a spot. */
export function illustrationFor(c: Screen): Illustration | null {
  const words = `${String(c.image_search ?? "")} ${String(c.title ?? "")}`;
  const wide = c.image_frame === "wide" || c.image_frame === "screen";
  return (wide ? matchIllustrations(words, { kind: "scene" })[0] : matchIllustrations(words)[0]) ?? null;
}

export function isIllustration(url: unknown): boolean {
  return typeof url === "string" && url.includes("/lessons/illustrations/");
}

/** Put an illustration on a slide, in place. image_search stays: Create matches results back by it. */
function illustrate(c: Screen, pic: Illustration, side: StepScreens["side"]) {
  c.image_url = illustrationUrl(pic.id, side === "host" ? "host" : "learner");
  delete c.image_credit;
  delete c.photo_missed;
}

export type IllustrationLog = { wanted: string; status: "illustrated" | "missed"; illustration?: string; note: string };

/**
 * Before the photo search: slides that take an illustration get one now, and
 * those with no match are marked missed, so no photo is searched for them.
 */
export function illustrateFirst(steps: StepScreens[], opts: { sensitive?: boolean } = {}): IllustrationLog[] {
  const log: IllustrationLog[] = [];
  for (const s of steps) {
    const c = s.screen;
    if (c.image_url || c.photo_missed || !String(c.image_search ?? "").trim()) continue;
    if (pictureWay(s, opts) !== "illustration") continue;
    const pic = illustrationFor(c);
    const wanted = String(c.image_search);
    if (pic) {
      illustrate(c, pic, s.side);
      log.push({ wanted, status: "illustrated", illustration: pic.id, note: `${s.step}: an illustration, not a photo` });
    } else {
      c.photo_missed = true;
      log.push({ wanted, status: "missed", note: `${s.step}: no illustration fits, and this slide does not search for photos` });
    }
  }
  return log;
}

/** After the photo search: a slide whose photo was not found takes an illustration if one fits (never a photo-only slide but the cover). */
export function illustrateMissed(steps: StepScreens[], opts: { sensitive?: boolean } = {}): IllustrationLog[] {
  const log: IllustrationLog[] = [];
  for (const s of steps) {
    const c = s.screen;
    if (c.image_url || !c.photo_missed) continue;
    const way = pictureWay(s, opts);
    const cover = c.layout === "cover";
    if (way === "illustration" || (way === "photo" && !cover)) continue;
    const pic = illustrationFor(c);
    if (!pic) continue;
    illustrate(c, pic, s.side);
    log.push({
      wanted: String(c.image_search ?? ""),
      status: "illustrated",
      illustration: pic.id,
      note: cover ? `${s.step}: no photo passed for the cover, so it has an illustration` : `${s.step}: no photo passed, so it has an illustration`,
    });
  }
  return log;
}

/**
 * Too few pictures for these learners (rule 7's fewest, PHOTOS_BY_BAND): the
 * plan sometimes names far fewer photos than the level needs (one in fourteen
 * slides at Level 2, in the first live test), so big-screen slides with no
 * picture take an illustration matched from their own words, talk and paper
 * steps first, until there are enough. A list of four points or fewer becomes
 * a split so the picture shows; no illustration is used twice, and none is
 * forced: a slide whose words match nothing stays as it is.
 */
export function topUpIllustrations(steps: StepScreens[], need: number): IllustrationLog[] {
  const host = steps.filter((s) => s.side === "host");
  const have = host.filter((s) => s.screen.image_url).length;
  if (have >= need) return [];
  const used = new Set(host.map((s) => String(s.screen.image_url ?? "")).filter(isIllustration).map((u) => u.split("/").pop()!.replace(/-(host|learner|small)\.jpg$/, "")));
  const order = (s: StepScreens) => (s.kind === "talk" || s.kind === "paper" || ACTIVITY_STEPS.has(s.step) ? 0 : 1);
  const log: IllustrationLog[] = [];
  let count = have;
  // Two passes: the strict match first (two of a picture's words); if the level's fewest is still not
  // reached, a looser one (one word of the slide's title), because too few pictures is a rule break and
  // a plainly related illustration is better than none (Clark, 11 Dec 2026: fix it so it matches the rules).
  for (const pass of [0, 1]) for (const s of [...host].sort((a, b) => order(a) - order(b))) {
    if (count >= need) break;
    const c = s.screen;
    if (c.type !== "designed_slide" || c.image_url || c.layout === "cover") continue;
    const layout = String(c.layout ?? "statement");
    const points = Array.isArray(c.points) ? c.points.length : 0;
    const fits = layout === "split" || layout === "question" || ((layout === "steps" || layout === "statement") && points <= 4);
    if (!fits) continue;
    const words = pass === 0
      ? [c.image_search, c.title, c.kicker, c.text, ...(Array.isArray(c.points) ? c.points : [])].filter(Boolean).join(" ")
      : [c.image_search, c.title, c.kicker].filter(Boolean).join(" ");
    const pic = matchIllustrations(words, pass === 0 ? { kind: "scene" } : { kind: "scene", min: 1 }).find((i) => !used.has(i.id));
    if (!pic) continue;
    if (layout === "steps" || layout === "statement") c.layout = "split";
    illustrate(c, pic, "host");
    used.add(pic.id);
    count++;
    log.push({ wanted: String(c.title ?? s.step), status: "illustrated", illustration: pic.id, note: `${s.step}: too few pictures for these learners, so an illustration from the slide's own words` });
  }
  return log;
}

/** Every chosen step's screens, with what the rule needs to know about the step. */
export function chosenStepScreens(data: unknown, picks: Record<string, number>): StepScreens[] {
  const slots = ((data ?? {}) as { slots?: Record<string, unknown>[] }).slots ?? [];
  return slots.flatMap((slot) => {
    // As createSession.ts chosenScreens, so the screens are the same objects.
    const choices = choicesOf(slot);
    const choice = (choices[picks[String(slot.step)] ?? 0] ?? choices[0]) as Record<string, unknown>;
    return (["host", "screen1", "screen2"] as const).flatMap((side) => {
      const screen = choice[side];
      if (!screen || typeof screen !== "object") return [];
      return [{
        step: String(slot.step ?? ""),
        activity: typeof choice.activity === "string" ? choice.activity : undefined,
        kind: typeof choice.kind === "string" ? choice.kind : undefined,
        slot: choice as StepScreens["slot"],
        side,
        screen: screen as Screen,
      }];
    });
  });
}
