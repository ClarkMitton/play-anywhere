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
import { chosenStepScreens, illustrateFirst, illustrateMissed, sensitiveTopic, topUpIllustrations, type StepScreens } from "@/lib/pictureRule";
import { bandFor, photoRange, type TopicFlags } from "../../supabase/functions/_shared/sessionShapes";
import { toast } from "sonner";
import { addOwnStep, removeStep, ownOnStep, withOwnPhoto } from "@/lib/createEdits";
import { shrinkPicture } from "@/lib/pictures";
import { RequireAccess, useSignedIn } from "@/components/RequireAccess";
import { ScreendHome, ScreendLogo } from "@/components/ScreendLogo";
import { CreateStyles, DISPLAY, MODES, ModeArt, Seg } from "@/components/create/CreateParts";
import { Building, readActivity, SessionView, SoundToggle, playPop, type BuildProgress } from "@/components/create/SessionStage";
import {
  createShapedSession,
  writeSlideBatch,
  fillPhotos,
  moreItems,
  newFolder,
  uploadToLessonMedia,
  findClips,
  planShapedSession,
  writeSwaps,
  writeOneSwap,
  outlineSession,
  photosWanted,
  saveCreatedSession,
  type LiveEvent,
  type PhotoLogEntry,
  type PhotoSlide,
} from "@/lib/lessonAgent";
import { tidyPlan, type SessionPlan } from "../../supabase/functions/_shared/sessionPlan";
import {
  activityById,
  planSession,
  type CreateReply,
  type SessionLength,
  type CreateRequest,
  type FoundClip,
  type SessionOutline,
  type ShapeId,
  type StepKind,
  tidyCreated,
  slideIssues,
} from "@/lib/shapedSession";
import {
  checkWithPicks,
  chosenScreens,
  choicesOf,
  isOfferedSwap,
  withBrokenSlidesPlain,
  withOfferedSwaps,
  withOneSwap,
  CREATE_LEVELS,
  ESOL_LEVELS,
  levelText,
  splitLevel,
  planToData,
  withPlanPhotos,
  printablesFor,
  skeletonData,
  stepsFor,
  withPlannedStep,
  withWrittenSlot,
  withBatchFields,
  failSlot,
  retryingSlot,
  unfinishedSteps,
  photoResults,
  withPhotos,
  withPicks,
  withSwaps,
  type CreateLevel,
  type Picks,
} from "@/lib/createSession";
import { groupSteps, QUICK_STEPS, writeSlides } from "@/lib/slideBatches";
import { itemsShort, type MadePrintable } from "@/lib/printKit";
import { deckPictureMap, forAgent, readDeck, removeDeckPictures, unusedDeckPictures, type Deck } from "@/lib/deckImport";
import { setDeckPictures } from "@/lib/shapedSession";

/** Rule 7's fewest pictures on the big screen for these learners, counted as shapedSession.ts does. */
function pictureFloor(steps: StepScreens[], flags: TopicFlags | undefined): number {
  const designed = steps.filter((s) => s.side === "host" && s.screen.type === "designed_slide" && s.step !== "BREAK").length;
  return photoRange(bandFor(flags ?? {}), designed).min;
}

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
  // An admin's own slides (lib/deckImport.ts): the deck decides what is taught, the shape how.
  const [deck, setDeck] = useState<Deck | null>(null);
  const [deckBusy, setDeckBusy] = useState<string | null>(null);
  useEffect(() => setDeckPictures(deckPictureMap(deck)), [deck]);
  // Deck pictures no saved session uses are deleted: on Remove, on a new import, and on leaving the
  // page unsaved. Saving deletes the ones the session did not use and keeps the rest.
  const deckRef = useRef<Deck | null>(null);
  const deckSaved = useRef(false);
  deckRef.current = deck;
  const dropDeck = () => {
    if (deckRef.current && !deckSaved.current) void removeDeckPictures(deckRef.current.pictures.map((p) => p.url));
    deckSaved.current = false;
    setDeck(null);
  };
  useEffect(() => {
    const leave = () => {
      if (deckRef.current && !deckSaved.current) void removeDeckPictures(deckRef.current.pictures.map((p) => p.url));
    };
    window.addEventListener("pagehide", leave);
    return () => {
      window.removeEventListener("pagehide", leave);
      leave();
    };
  }, []);
  const importDeck = async (file: File) => {
    setError(null);
    if (deckRef.current) dropDeck();
    setDeckBusy("Opening the file");
    try {
      const d = await readDeck(file, setDeckBusy);
      setDeck(d);
      setInput((i) => ({ ...i, topic: i.topic.trim() ? i.topic : d.name }));
    } catch (e) {
      setError(`That file could not be used: ${e instanceof Error ? e.message : "unknown error"}`);
    } finally {
      setDeckBusy(null);
    }
  };
  const [aims, setAims] = useState<string[]>([]);
  const [setting, setSetting] = useState("");
  const [mistakes, setMistakes] = useState<string[]>([]);
  const [shape, setShape] = useState<ShapeId>("make");
  const [reply, setReply] = useState<CreateReply | null>(null);
  const [picks, setPicks] = useState<Picks>({});
  const [selected, setSelected] = useState("A1");
  const [progress, setProgress] = useState<BuildProgress>(START);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);
  const [photos, setPhotos] = useState<{ done: number; total: number } | null>(null);
  const findingPhotos = useRef(false);
  // Printed pieces already asked for more items (once each; a piece that is still short is flagged, not looped on).
  const printFixed = useRef(new Set<string>());
  // Every search made for this session, and the photos already looked at for each.
  const [photoLog, setPhotoLog] = useState<PhotoLogEntry[]>([]);
  const seenFor = () => {
    const seen: Record<string, string[]> = {};
    for (const e of photoLog) {
      const k = e.wanted.trim().toLowerCase();
      seen[k] = [...(seen[k] ?? []), ...(e.seen ?? [])];
    }
    return seen;
  };
  const stop = useRef<AbortController | null>(null);
  // The clip search starts on the mode screen (null: it failed, so the build searches).
  const clips = useRef<Promise<FoundClip[] | null> | null>(null);
  const clipsStop = useRef<AbortController | null>(null);
  // The setting's photo is looked for on the mode screen too, so the session opens with one (9 Dec 2026).
  const earlyPhoto = useRef<Promise<{ found: ReturnType<typeof photoResults>; log: PhotoLogEntry[]; ok: boolean } | null> | null>(null);
  // The swaps are written after the session shows; "pending" until they arrive.
  const [swaps, setSwaps] = useState<"pending" | "ready" | "failed" | null>(null);
  // The clock is drawn from the plan while the slides are still being written.
  const [writing, setWriting] = useState(false);
  // "Writing slides: 5 of 14" while the batches come in; null otherwise.
  const [slideCount, setSlideCount] = useState<{ done: number; total: number } | null>(null);
  // The plan's story (the case, key ideas, opening question) and one line on
  // what is being written now, shown while the slides are written (9 Dec 2026).
  const [story, setStory] = useState<SessionPlan | null>(null);
  const [nowLine, setNowLine] = useState<string | null>(null);
  // Swaps written when picked: what the call needs, and how many are being written.
  const swapCtx = useRef<{ request: CreateRequest; build: number; signal: AbortSignal; steps: CreateReply["plan"] } | null>(null);
  const [swapWriting, setSwapWriting] = useState(0);
  // Asks for one step again (set by a live build once its slides are in).
  const retryStep = useRef<((id: string) => void) | null>(null);
  // What the clip search said when it found nothing, and when each part of a build arrived.
  const [clipNote, setClipNote] = useState<string | null>(null);
  const timing = useRef<{ start: number; marks: Record<string, number> }>({ start: 0, marks: {} });
  const mark = (name: string, again = false) => {
    const t = timing.current;
    if (!t.start || (!again && t.marks[name] !== undefined)) return;
    t.marks[name] = Math.round((performance.now() - t.start) / 100) / 10;
  };
  const buildNo = useRef(0);
  useEffect(() => {
    return () => {
      stop.current?.abort();
      clipsStop.current?.abort();
    };
  }, []);
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [stage]);

  // With the tutor's own slides, the level is worked out from them (the outline's level), not picked.
  const picked = deck && outline?.level ? splitLevel(outline.level, { level: input.level, esol: input.esol }) : { level: input.level, esol: input.esol };
  const level = levelText(picked.level, picked.esol);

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
      setSetting(SAMPLE_OUTLINE.setting ?? "");
      setMistakes(SAMPLE_OUTLINE.mistakes ?? []);
      return setStage("pick");
    }
    stop.current = new AbortController();
    const res = await outlineSession(
      { topic, level: deck ? "" : level, length: input.length, printed: input.printed, ...(deck ? { deck: forAgent(deck) } : {}) },
      undefined,
      stop.current.signal,
    );
    if (!res.ok) {
      setError(res.error);
      return setStage("ask");
    }
    setOutline(res.outline);
    setAims(res.outline.aims);
    setSetting(res.outline.setting ?? "");
    setMistakes(res.outline.mistakes ?? []);
    // Look for a clip while staff choose the kind of session, so the build
    // does not wait for it.
    clipsStop.current?.abort();
    clipsStop.current = new AbortController();
    setClipNote(null);
    clips.current = res.outline.video_search
      ? findClips(res.outline.video_search, clipsStop.current.signal)
          .then((r) => {
            // Why there is no clip, kept and shown (9 Dec 2026: none came, and nobody could tell why).
            setClipNote(r.ok ? (r.clips.length ? null : r.note || "No clip was found for this topic.") : `The clip search failed: ${r.error}`);
            return r.ok ? r.clips : null;
          })
          .catch((e) => {
            setClipNote(`The clip search failed: ${e instanceof Error ? e.message : "unknown error"}`);
            return null;
          })
      : Promise.resolve([]);
    // A deck with its own pictures needs no stock photo of the setting.
    const words = deck?.pictures.length ? "" : (res.outline.photo ?? "").trim();
    earlyPhoto.current = words
      ? (async () => {
          const slide = { type: "designed_slide", image_search: words } as PhotoSlide;
          const run = await fillPhotos([slide], undefined, { keepMissed: true });
          return { found: photoResults([slide as Record<string, unknown>]), log: run.log, ok: !!slide.image_url };
        })().catch(() => null)
      : null;
    setStage("pick");
  };

  const build = async (mode: ShapeId) => {
    if (!outline) return;
    setShape(mode);
    setPicks({});
    setPhotoLog([]);
    setSwaps(null);
    setWriting(false);
    setSlideCount(null);
    setStory(null);
    setNowLine(null);
    swapCtx.current = null;
    setSwapWriting(0);
    retryStep.current = null;
    const thisBuild = ++buildNo.current;
    // When each part arrived, in seconds from Build (kept in ai_notes.create.timings).
    timing.current = { start: performance.now(), marks: {} };
    setSaved(null);
    setReply(null);
    setError(null);
    setProgress(START);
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
      const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
      // As a live build does: the empty clock at once, each step growing in
      // as the plan names it, then the slides a few seconds later.
      const sampleSlots = ((all[mode].data as { slots?: Record<string, unknown>[] }).slots ?? []);
      const { plan: samplePlan } = tidyPlan(
        {
          lesson: (all[mode].data as { lesson?: unknown }).lesson,
          steps: sampleSlots.map((x) => ({ step: x.step, activity: x.activity ?? null, name: x.name, what: x.teacher_says })),
        },
        plan,
      );
      const skeleton = skeletonData(plan);
      skeleton.lesson = { title: outline.title, description: "" };
      setReply({ data: skeleton, plan, flags, videos: [] });
      setWriting(true);
      setSelected("A1");
      setStage("session");
      await wait(900);
      for (const [i, one] of samplePlan.steps.entries()) {
        if (buildNo.current !== thisBuild) return;
        setReply((r) => (r ? { ...r, data: withPlannedStep(r.data, plan, one) } : r));
        await wait(450);
      }
      setReply({ data: withOfferedSwaps(planToData(samplePlan, plan), samplePlan, plan), plan, flags, videos: [] });
      setStory({
        ...samplePlan,
        case: samplePlan.case || "Dan, 17, starts at a busy café kitchen on Saturday; Priya, the supervisor, shows him round.",
        key_ideas: samplePlan.key_ideas.length ? samplePlan.key_ideas : ["Hands, surfaces, food and pests are the four routes germs take", "Raw and ready-to-eat food are kept apart"],
      });
      await wait(700);
      // Then the slides, one by one, each turning its card into the real slide.
      for (const [k, slot] of sampleSlots.entries()) {
        if (buildNo.current !== thisBuild) return;
        setNowLine(`Writing step ${k + 1}: ${String(slot.name ?? "")}`);
        setReply((r) => (r ? { ...r, data: withWrittenSlot(r.data, slot, samplePlan) } : r));
        await wait(500);
      }
      if (buildNo.current !== thisBuild) return;
      setReply({ data: all[mode].data, plan, flags, videos: [] });
      setNowLine(null);
      setWriting(false);
      return;
    }
    // A new build stops the last one's calls (plan, slides, swaps), so they are not paid for unseen.
    stop.current?.abort();
    stop.current = new AbortController();
    const stopSignal = stop.current.signal;
    const base: CreateRequest = {
      input: { topic: input.topic.trim(), level, length: input.length, printed: input.printed, ...(deck ? { deck: forAgent(deck) } : {}) },
      shape: mode,
      aims: aims
        .map((a) => a.trim())
        .filter(Boolean)
        .slice(0, 3),
      flags: outline.flags,
      topic_type: outline.topic_type,
      setting: setting.trim(),
      mistakes: mistakes.map((m) => m.trim()).filter(Boolean),
      video_search: outline.video_search,
      ...(outline.photo?.trim() ? { setting_photo: outline.photo.trim() } : {}),
    };
    // Straight to the clock (Clark, 9 Dec 2026: "go around the clock so we can
    // click as it goes"): every step at its size, thin and grey, each growing
    // into place as the plan names it.
    const firstSteps = stepsFor(base);
    const skeleton = skeletonData(firstSteps);
    skeleton.lesson = { title: outline.title, description: "" };
    setReply({ data: skeleton, plan: firstSteps, flags: {}, videos: [] });
    setWriting(true);
    setSelected(firstSteps.find((p) => p.id === "A1")?.id ?? firstSteps[0]?.id ?? "L1");
    setStage("session");
    // The clip search started on the mode screen; usually it is done by now.
    const found = clips.current ? await clips.current : null;
    mark("clips");
    if (buildNo.current !== thisBuild) return;
    const request: CreateRequest = { ...base, ...(found ? { clips: found } : {}) };
    const liveSteps = stepsFor(request);
    let popped = 0;
    // The bookends (aims, the opening question, both again at the end) need
    // only the plan's story, which arrives before its steps: their call starts
    // then, not when the whole plan is in (11 Dec 2026, about 7 s sooner).
    // Until the plan is in, each bookend goes straight onto the clock; after,
    // handOver takes it as any other slide.
    type BookendRun = {
      question: string;
      ids: string[];
      slots: Map<string, Record<string, unknown>>;
      run: Promise<{ failed: string[] }>;
    };
    let bookendRun: BookendRun | null = null;
    let handOver: ((slot: Record<string, unknown>) => void) | null = null;
    const startBookends = (story: Record<string, unknown>) => {
      const q = (story.opening_question ?? {}) as { question?: string };
      const ids = QUICK_STEPS.filter((id) => liveSteps.some((p) => p.id === id));
      if (bookendRun || !ids.length || !q.question) return;
      const plan = { ...story, steps: [] } as unknown as SessionPlan;
      const earlyRequest = { ...request, plan, plan_partial: true } as CreateRequest;
      const slots = new Map<string, Record<string, unknown>>();
      bookendRun = {
        question: q.question,
        ids,
        slots,
        run: writeSlides({
          ids,
          batches: [ids],
          inFlight: 1,
          call: (want, on, sig) => writeSlideBatch(earlyRequest, want, on, sig),
          signal: stopSignal,
          accept: (slot) => !slideIssues(slot, liveSteps).length,
          onSlot: (slot) => {
            if (buildNo.current !== thisBuild) return;
            if (handOver) return handOver(slot);
            slots.set(String(slot.step), slot);
            setReply((r) => (r ? { ...r, data: withWrittenSlot(r.data, slot, null) } : r));
            mark("first_slide");
            playPop(popped++);
          },
        }),
      };
    };
    const onEvent = (e: LiveEvent) => {
      if (e.type === "activity" && e.text.startsWith("story:") && buildNo.current === thisBuild) {
        try {
          const told = JSON.parse(e.text.slice("story:".length));
          // The pre-clock's bubbles carry the story from now on.
          setStory((s) => s ?? ({
            ...told,
            lesson: told.lesson ?? { title: "", description: "" },
            case: String(told.case ?? ""),
            key_ideas: Array.isArray(told.key_ideas) ? told.key_ideas : [],
            steps: [],
          } as SessionPlan));
          startBookends(told);
        } catch {
          // The bookends wait for the whole plan instead.
        }
        return;
      }
      if (e.type !== "activity" || !e.text.startsWith("planstep:") || buildNo.current !== thisBuild) return;
      try {
        const one = JSON.parse(e.text.slice("planstep:".length));
        setReply((r) => (r ? { ...r, data: withPlannedStep(r.data, liveSteps, one) } : r));
        mark("first_planned_step");
        // No sound: a planned step shows nothing yet. The pop is kept for a
        // slide landing (Clark, 11 Dec 2026: "random popping sounds before
        // the slides actually complete").
      } catch {
        // The whole plan still arrives at the end.
      }
    };
    // 1. The plan, each step popping into the clock as it is written. 2. The
    // slides and the swaps, written at the same time from the same plan, so
    // they fit together.
    // The setting photo has had the whole mode screen to be found; it is not waited for beyond the plan.
    const settled = earlyPhoto.current
      ? Promise.race([earlyPhoto.current, new Promise<null>((go) => setTimeout(() => go(null), 3000))])
      : Promise.resolve(null);
    const [planned, settingPhoto] = await Promise.all([planShapedSession(request, onEvent, stop.current.signal), settled]);
    mark("plan");
    if (buildNo.current !== thisBuild) return;
    if (planned.ok) {
      const steps = planned.steps;
      // Each swap step offers the plan's two swaps; one is written only when
      // the tutor picks it (writeSwapNow), not all of them up front.
      // The setting photo found early goes straight onto the step the plan gave it to.
      const first = withOfferedSwaps(planToData(planned.plan, steps), planned.plan, steps);
      // Bookends written from the story are kept only if the plan kept the
      // same opening question (a plan asked again may have changed it).
      // Set inside the plan's stream, so the type is given again here.
      const bookends = bookendRun as BookendRun | null;
      const earlyFits = !!bookends && bookends.question.trim() === planned.plan.opening_question.question.trim();
      let firstData = settingPhoto?.ok ? withPhotos(first, settingPhoto.found) : first;
      if (earlyFits) for (const slot of bookends!.slots.values()) firstData = withWrittenSlot(firstData, slot, planned.plan);
      setReply({ data: firstData, plan: steps, flags: planned.flags, videos: planned.videos });
      if (settingPhoto?.ok) {
        setPhotoLog((l) => [...l, ...settingPhoto.log]);
        mark("photos", true);
      }
      setStory(planned.plan);
      const withPlan: CreateRequest = { ...request, plan: planned.plan };
      swapCtx.current = { request: withPlan, build: thisBuild, signal: stopSignal, steps };
      const nameOf = (id: string) => planned.plan.steps.find((x) => x.step === id)?.name || id;
      let written: unknown = null;
      const early: { alternatives: Record<string, unknown[]>; printables: unknown[] } | null = null;
      // The slides are written in batches in clock order (slideBatches.ts): a
      // small first batch so something real shows in seconds, then about three
      // steps a call, four calls at a time. Each slide waits until every
      // earlier step's slide is shown, so they appear round the clock (Clark,
      // 9 Dec 2026), each turning its card into the real slide (and only then
      // does its slice grow).
      const order = planned.plan.steps.map((x) => x.step);
      const arrived = new Map<string, Record<string, unknown>>();
      const ready = new Set<string>();
      const shown = new Set<string>();
      const known = { aims: base.aims, level, title: planned.plan.lesson.title || outline.title };
      const pause = (ms: number) => new Promise((go) => setTimeout(go, ms));
      let showing = false;
      setSlideCount({ done: 0, total: order.length });
      setNowLine(`Writing step 1: ${nameOf(order[0])}`);
      // Shown as they arrive, not round the clock (Clark, 11 Dec 2026).
      const readyNow = () => order.filter((id) => ready.has(id) && !shown.has(id));
      const reveal = async () => {
        if (showing) return;
        showing = true;
        try {
          for (let next = readyNow()[0]; next; next = readyNow()[0]) {
            if (buildNo.current !== thisBuild) return;
            shown.add(next);
            const slot = arrived.get(next);
            if (slot) {
              setReply((r) => (r ? { ...r, data: withWrittenSlot(r.data, slot, planned.plan) } : r));
              playPop(shown.size);
            }
            setSelected(next);
            await pause(300);
          }
        } finally {
          showing = false;
        }
      };
      // Printed pieces come first in the answer, each shown the moment it is
      // written, so the Printed resources tab fills while the slides are written.
      const onPrint = (piece: Record<string, unknown>) => {
        if (buildNo.current !== thisBuild) return;
        setReply((r) => (r ? { ...r, data: withBatchFields(r.data, { printables: [piece] }, [String(piece.step)], known) } : r));
        setNowLine(`Printed piece ready: ${String(piece.title ?? "")}. Open Printed resources to read or print it`);
      };
      // Until the first slide or printed piece arrives the AI is thinking and
      // sends nothing, so the line counts the seconds: staff can see it is
      // alive (Clark, 11 Dec 2026: "I had no idea if anything was working").
      let asks = 1;
      const askedAt = Date.now();
      const asked = new Set<string>();
      let quiet = true;
      const ticking = window.setInterval(() => {
        if (buildNo.current !== thisBuild || !quiet) return;
        const secs = Math.round((Date.now() - askedAt) / 1000);
        setNowLine(asks > 1
          ? `The AI went quiet, so I asked again (try ${Math.min(asks, 3)} of 3): ${secs} s`
          : `The AI is starting on the ${order.length} slides: ${secs} s`);
      }, 1000);
      const call = (ids: string[], on: (slot: Record<string, unknown>) => void, sig?: AbortSignal) => {
        // Asked again: a call for steps that were asked for before.
        if (ids.some((id) => asked.has(id))) asks++;
        for (const id of ids) asked.add(id);
        return writeSlideBatch(withPlan, ids, (slot) => { quiet = false; on(slot); }, sig, { onPrint: (piece) => { quiet = false; onPrint(piece); } });
      };
      // Three calls at once (11 Dec 2026, Clark: "different agents making
      // different things", models picked by need): the bookends on the fast
      // model (lesson-agent QUICK_STEPS), the opening and teaching, and the
      // tasks and ending. Each slide is shown the moment it arrives. Only a
      // call that stalls or comes back short is asked again, for its missing
      // steps alone.
      const earlyIds = earlyFits ? bookends!.ids : [];
      for (const id of earlyFits ? bookends!.slots.keys() : []) {
        arrived.set(id, bookends!.slots.get(id)!);
        ready.add(id);
        shown.add(id);
      }
      const mainIds = order.filter((id) => !earlyIds.includes(id));
      const takeSlot = (slot: Record<string, unknown>) => {
        const id = String(slot.step);
        if (arrived.has(id)) return;
        arrived.set(id, slot);
        ready.add(id);
        mark("first_slide");
        setSlideCount({ done: arrived.size, total: order.length });
        setNowLine(arrived.size < order.length ? `Step ${order.indexOf(id) + 1} is in: ${nameOf(id)}. ${order.length - arrived.size} still being written` : "Putting the last slides in place");
        void reveal();
      };
      if (earlyFits) {
        quiet = arrived.size === 0;
        setSlideCount({ done: arrived.size, total: order.length });
        handOver = (slot) => {
          quiet = false;
          takeSlot(slot);
        };
      }
      const main = await writeSlides({
        ids: mainIds,
        batches: groupSteps(mainIds),
        inFlight: 3,
        call,
        signal: stopSignal,
        // A slide the screens could not show is asked for again, alone.
        accept: (slot) => {
          const issues = slideIssues(slot, steps);
          if (issues.length) console.warn(`Create: step ${String(slot.step)} came back broken and is asked for again:`, issues);
          return !issues.length;
        },
        onSlot: takeSlot,
        onFields: (fields, ids) => setReply((r) => (r ? { ...r, data: withBatchFields(r.data, fields, ids, known) } : r)),
        onFailed: (ids) => {
          for (const id of ids) {
            ready.add(id);
            setReply((r) => (r ? { ...r, data: failSlot(r.data, id) } : r));
          }
          void reveal();
        },
      });
      // The early bookends: any still missing when their call ends are written
      // again from the whole plan.
      const earlyLeft = earlyFits ? (await bookends!.run).failed.filter((id) => !arrived.has(id)) : [];
      const again = earlyLeft.length
        ? await writeSlides({
          ids: earlyLeft,
          batches: [earlyLeft],
          inFlight: 1,
          call,
          signal: stopSignal,
          accept: (slot) => !slideIssues(slot, steps).length,
          onSlot: takeSlot,
          onFailed: (ids) => {
            for (const id of ids) {
              ready.add(id);
              setReply((r) => (r ? { ...r, data: failSlot(r.data, id) } : r));
            }
            void reveal();
          },
        })
        : { failed: [] as string[] };
      const failed = [...main.failed, ...again.failed];
      window.clearInterval(ticking);
      if (buildNo.current !== thisBuild) return;
      mark("slides");
      while (showing || readyNow().length) {
        await pause(100);
        if (buildNo.current !== thisBuild) return;
      }
      // Every step is in (or marked as not written): the finished session,
      // with the plan's photos made sure of and any swaps that came first.
      written = true;
      const swapsFirst = early as { alternatives: Record<string, unknown[]>; printables: unknown[] } | null;
      setReply((r) => {
        if (!r) return r;
        let data = tidyCreated(withPlanPhotos(r.data, planned.plan)).data;
        if (swapsFirst) data = tidyCreated(withSwaps(data, swapsFirst.alternatives, swapsFirst.printables)).data;
        return { ...r, data };
      });
      if (swapsFirst) {
        setSwaps("ready");
        mark("swaps");
      }
      setSlideCount(null);
      setNowLine(null);
      setWriting(false);
      if (failed.length) {
        setSelected(failed[0]);
        toast.error(`${failed.length === 1 ? "One step" : `${failed.length} steps`} did not write. Press Try again on ${failed.length === 1 ? "it" : "each"}; the rest is finished.`);
      }
      // Try again on one step: asks for only that step, the rest is left alone.
      retryStep.current = async (id: string) => {
        if (buildNo.current !== thisBuild) return;
        setReply((r) => (r ? { ...r, data: retryingSlot(r.data, id) } : r));
        const again = await writeSlides({
          ids: [id],
          batches: [[id]],
          call,
          signal: stopSignal,
          accept: (slot) => !slideIssues(slot, steps).length,
          onSlot: (slot) => {
            if (buildNo.current !== thisBuild) return;
            setReply((r) => (r ? { ...r, data: tidyCreated(withPlanPhotos(withWrittenSlot(r.data, slot, planned.plan), planned.plan)).data } : r));
            setSelected(id);
            playPop(0);
          },
          onFields: (fields, ids) => setReply((r) => (r ? { ...r, data: withBatchFields(r.data, fields, ids, known) } : r)),
          onFailed: () => setReply((r) => (r ? { ...r, data: failSlot(r.data, id) } : r)),
        });
        if (buildNo.current === thisBuild && again.failed.length) toast.error("That step still did not write. Try again in a moment.");
      };
      return;
    }
    // No plan (it failed): the session in one call, swaps after, as before.
    const res = await createShapedSession({ ...request, swaps: "later" }, undefined, stop.current.signal);
    if (buildNo.current !== thisBuild) return;
    setWriting(false);
    if (!res.ok) {
      setError(res.error);
      return setStage("pick");
    }
    setProgress((p) => ({ ...p, phase: "finishing" }));
    // Tidied once here (photos kept to the big screen, none on slides that
    // cannot show one), so only the photos that will be seen are looked for.
    // A slide the screens could not show becomes a plain slide, so the session always opens.
    const safe = withBrokenSlidesPlain(tidyCreated(res.data).data, res.plan);
    if (safe.fixed.length) toast.error(`${safe.fixed.length === 1 ? "One step" : `${safe.fixed.length} steps`} came back broken and ${safe.fixed.length === 1 ? "is" : "are"} now a plain slide (${safe.fixed.join(", ")}). Swap or edit ${safe.fixed.length === 1 ? "it" : "them"} before teaching.`);
    setReply({ data: safe.data, plan: res.plan, flags: res.flags, videos: res.videos });
    setSelected("A1");
    playPop(12);
    setStage("session");
    // The swaps, written while the tutor looks at the clock. Tried twice.
    if (!res.plan.some((p) => p.swap)) return;
    setSwaps("pending");
    const session = res.data;
    const got = await writeSwaps(request, session, stopSignal).catch(() => null);
    if (buildNo.current !== thisBuild) return;
    if (!got?.ok) return setSwaps("failed");
    const { alternatives, printables } = got;
    setReply((r) => (r ? { ...r, data: withBrokenSlidesPlain(tidyCreated(withSwaps(r.data, alternatives, printables)).data, r.plan).data } : r));
    setSwaps("ready");
            mark("swaps");
  };

  // Photos are found as soon as the session is drawn (and again after a swap
  // brings in a step that asks for one), so staff see them on the clock before
  // saving. Saving finds any that are still missing.
  useEffect(() => {
    if (!reply || sample || stage !== "session" || findingPhotos.current) return;
    if (!photosWanted(chosenScreens(reply.data, picks) as PhotoSlide[]).length) return;
    findingPhotos.current = true;
    const data = JSON.parse(JSON.stringify(reply.data)) as unknown;
    const build = buildNo.current;
    // Photo or illustration (lib/pictureRule.ts): slides about how the class
    // is working, and every slide of a sensitive topic, take one of our own
    // illustrations and are never searched for; a slide whose photo is not
    // found takes an illustration if one fits (the cover only as a flagged
    // last resort).
    const steps = chosenStepScreens(data, picks);
    const sensitive = !!outline?.flags?.sensitive || sensitiveTopic(outline?.title ?? "");
    const first = illustrateFirst(steps, { sensitive });
    setPhotos({ done: 0, total: 0 });
    fillPhotos(chosenScreens(data, picks) as PhotoSlide[], (done, total) => setPhotos({ done, total }), {
      keepMissed: true,
      avoid: seenFor(),
    })
      .then(
        (res) => {
          findingPhotos.current = false;
          const late = illustrateMissed(steps, { sensitive });
          const lateFor = new Map(late.map((e) => [e.wanted.trim().toLowerCase(), e]));
          const runLog = res.log.map((e) => {
            const l = lateFor.get(e.wanted.trim().toLowerCase());
            return l ? { ...e, status: "illustrated" as const, illustration: l.illustration, note: l.note } : e;
          });
          setPhotoLog((l) => [...l, ...first.map((e) => ({ ...e, searches: [] })), ...runLog]);
          mark("photos", true);
          // Put what was found into the session as it is now: the swaps may
          // have arrived in the meantime, and must not be lost.
          if (buildNo.current !== build) return;
          const found = photoResults(chosenScreens(data, picks));
          // Too few pictures for these learners: talk and paper slides first
          // take an illustration from their own words (pictureRule.ts
          // topUpIllustrations). Run on the session as it is now, so it is
          // kept; the log is worked out the same way on this run's copy.
          const topUp = (d: unknown) => topUpIllustrations(chosenStepScreens(d, picks), pictureFloor(chosenStepScreens(d, picks), reply.flags));
          const topped = topUp(withPhotos(reply.data, found));
          if (topped.length) setPhotoLog((l) => [...l, ...topped.map((e) => ({ ...e, searches: [] }))]);
          setReply((r) => {
            if (!r) return r;
            const d = withPhotos(r.data, found);
            topUp(d);
            return { ...r, data: d };
          });
        },
        () => {
          findingPhotos.current = false;
        },
      )
      .finally(() => setPhotos(null));
    // `photos` is a dependency so that when a run ends (it goes back to null),
    // a session built again in the meantime gets its photos too.
  }, [reply, picks, stage, sample, photos]);

  // A printed piece with too few items is topped up with just the missing ones, in its own style
  // (lesson-agent more_items; Clark, 11 Dec 2026: what is flagged is fixed so it matches the rules).
  useEffect(() => {
    if (!reply || sample || stage !== "session" || writing || swaps === "pending") return;
    const list = ((reply.data as { printables?: MadePrintable[] }).printables ?? []).filter((p) => p && typeof p === "object");
    const short = list.filter((p) => itemsShort(p) > 0 && !printFixed.current.has(`${p.step}|${p.title}`));
    if (!short.length) return;
    const build = buildNo.current;
    for (const p of short) {
      const key = `${p.step}|${p.title}`;
      printFixed.current.add(key);
      void moreItems({
        piece: String(p.piece ?? ""),
        title: String(p.title ?? ""),
        per: p.per,
        items: (p.items ?? []).map(String),
        need: itemsShort(p),
        topic: outline?.title ?? input.topic,
        level,
        step_name: reply.plan.find((x) => x.id === p.step)?.label ?? String(p.step ?? ""),
      }).then((more) => {
        if (!more.length || buildNo.current !== build) return;
        setReply((r) => {
          if (!r) return r;
          const data = JSON.parse(JSON.stringify(r.data)) as { printables?: MadePrintable[] };
          const target = (data.printables ?? []).find((x) => `${x.step}|${x.title}` === key);
          if (!target) return r;
          target.items = [...(target.items ?? []), ...more];
          return { ...r, data };
        });
      });
    }
  }, [reply, sample, stage, writing, swaps]);

  // "Try another photo" (or "Try again" after a miss) for one step's big
  // screen: the same search, skipping every photo already looked at. The
  // effect above then finds it, as for any photo still wanted.
  // The tutor's own changes (createEdits.ts): only once the slides and swaps
  // are in, because those arrive into the same steps.
  // A swap being written does not lock the page (Clark, 11 Dec 2026): only
  // its own step shows it, and Save waits for it.
  const canEdit = !!reply && !writing && swaps !== "pending" && !saving;
  // The one step whose swap is being written waits for it.
  const swapBusy = (step: string) => {
    const slot = (reply?.data as { slots?: Record<string, unknown>[] } | undefined)?.slots?.find((x) => x.step === step);
    const busy = Array.isArray(slot?.alternatives) && (slot.alternatives as Record<string, unknown>[]).some((a) => a?.swap_writing);
    if (busy) toast.error("This step's swap is still being written. Try again in a moment.");
    return busy;
  };
  const edits = {
    can: canEdit,
    ownLink: (step: string, choice: Record<string, unknown>) => {
      if (!reply || swapBusy(step)) return;
      const done = ownOnStep(reply, picks, step, choice);
      if (!done) return toast.error("That step stays as it is: it is one of the session's bookends.");
      setReply(done.reply);
      setPicks(done.picks);
      toast.success("Your link is in. The AI's version is kept as a swap.");
    },
    addAfter: (step: string, choice: Record<string, unknown>, minutes: number) => {
      if (!reply) return;
      const done = addOwnStep(reply, step, choice, minutes);
      if (!done) return toast.error("There is no time left to take from the other steps. Remove a step first.");
      setReply(done.reply);
      setSelected(done.id);
      playPop(5);
      toast.success(`Added, ${done.reply.plan.find((p) => p.id === done.id)?.mins ?? minutes} minutes taken from the longest tasks.`);
    },
    remove: (step: string) => {
      if (!reply || swapBusy(step)) return;
      const before = reply;
      const beforePicks = picks;
      const done = removeStep(reply, step);
      if (!done) return toast.error("That step stays: it is one of the session's bookends.");
      const i = reply.plan.findIndex((p) => p.id === step);
      setReply(done);
      setSelected(done.plan[Math.min(i, done.plan.length - 1)]?.id ?? "A1");
      toast("Step removed. Its minutes went to the other steps in that part.", {
        duration: 10_000,
        action: {
          label: "Undo",
          onClick: () => {
            setReply(before);
            setPicks(beforePicks);
            setSelected(step);
          },
        },
      });
    },
    ownPhoto: async (step: string, file: File) => {
      if (!reply || swapBusy(step)) return;
      if (!file.type.startsWith("image/")) {
        toast.error("That is not a picture.");
        return;
      }
      // Can this step show a photo at all? Asked before anything is uploaded.
      const fits = withOwnPhoto(reply, picks, step, "about:blank");
      if ("error" in fits) {
        toast.error(fits.error);
        return;
      }
      try {
        // Sized for the big screen first, as every lesson picture is (lib/pictures.ts).
        const small = await shrinkPicture(file, "host");
        const url = sample
          ? URL.createObjectURL(small)
          : await uploadToLessonMedia(newFolder(), file.name || "photo.jpg", small, small.type || "image/jpeg");
        setReply((r) => {
          if (!r) return r;
          const done = withOwnPhoto(r, picks, step, url);
          return "error" in done ? r : done.reply;
        });
        toast.success("Your photo is in.");
      } catch (e) {
        toast.error(`The photo could not be added: ${e instanceof Error ? e.message : "unknown error"}`);
      }
    },
  };

  const tryPhoto = (step: string) => {
    if (!reply || photos) return;
    const data = JSON.parse(JSON.stringify(reply.data)) as { slots?: Record<string, unknown>[] };
    const slot = (data.slots ?? []).find((s) => s.step === step);
    if (!slot) return;
    const choice = choicesOf(slot)[picks[step] ?? 0] ?? choicesOf(slot)[0];
    const wanted = String((choice?.host as PhotoSlide | undefined)?.image_search ?? "").trim().toLowerCase();
    if (!wanted) return;
    for (const k of ["host", "screen1", "screen2"] as const) {
      const c = choice?.[k] as PhotoSlide | undefined;
      if (!c || String(c.image_search ?? "").trim().toLowerCase() !== wanted) continue;
      delete c.image_url;
      delete c.image_credit;
      delete c.photo_missed;
    }
    setReply({ ...reply, data });
  };

  const check = useMemo(() => {
    if (!reply) return null;
    const c = checkWithPicks(reply, picks, sample ? undefined : input.topic, mistakes);
    // While the slides are written from the plan, nothing is checked yet; while
    // the swaps are on their way, their absence is not a problem yet.
    if (writing) return { ...c, problems: [] };
    // A step that did not write (or is being written again) stops the save.
    const left = unfinishedSteps(reply.data);
    if (left.length) {
      const names = left.map((id) => reply.plan.find((p) => p.id === id)?.label ?? id).join(", ");
      return { ...c, draft: null, problems: [`${left.length === 1 ? "One step has" : `${left.length} steps have`} no slide yet (${names}). Press Try again on ${left.length === 1 ? "it" : "each"}.`] };
    }
    return swaps === "pending" ? { ...c, problems: c.problems.filter((p) => !/swaps? (ready|repeat)/.test(p)) } : c;
  }, [reply, picks, swaps, writing, input.topic, mistakes, sample]);
  const chosen = useMemo(() => (reply ? withPicks(reply.data, picks) : null), [reply, picks]);

  // A swap the plan offered is written the moment the tutor picks it.
  const writeSwapNow = async (step: string, activity: string) => {
    const ctx = swapCtx.current;
    if (!ctx || ctx.signal.aborted) return;
    setSwapWriting((n) => n + 1);
    setReply((r) => (r ? { ...r, data: withOneSwap(r.data, step, activity, null, [], true) } : r));
    // No session is sent, only the plan: the session would cost more to send than the swap to write.
    const got = await writeOneSwap(ctx.request, null, step, activity, ctx.signal).catch(() => null);
    setSwapWriting((n) => Math.max(0, n - 1));
    if (buildNo.current !== ctx.build) return;
    const first = got?.ok ? ((got.alternatives?.[step]?.[0] as Record<string, unknown> | undefined) ?? null) : null;
    // A swap the screens could not show is not put in (it would fail the whole session).
    const alt = first && !slideIssues({ ...first, step }, ctx.steps).length ? first : null;
    setReply((r) => (r ? { ...r, data: tidyCreated(withOneSwap(r.data, step, activity, alt, got?.ok ? got.printables : [], false)).data } : r));
    if (!alt) {
      setPicks((p) => ({ ...p, [step]: 0 }));
      toast.error("That swap did not write. Pick it again to try once more.");
    }
  };
  const choosePicks = (next: Picks) => {
    const step = Object.keys(next).find((k) => next[k] !== picks[k]);
    setPicks(next);
    if (!step || !reply) return;
    const slot = (reply.data as { slots?: Record<string, unknown>[] }).slots?.find((x) => x.step === step);
    const c = slot ? choicesOf(slot)[next[step] ?? 0] : undefined;
    if (c && isOfferedSwap(c) && !c.swap_writing) void writeSwapNow(step, String(c.activity));
  };

  const save = async () => {
    if (!reply) return;
    if (swapWriting) return void toast.error("A swap you picked is still being written. Save in a moment.");
    if (unfinishedSteps(reply.data).length) return void toast.error("Some steps have no slide yet. Press Try again on each before saving.");
    if (!check?.draft || !chosen) return;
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
        level: picked.level,
        esol: picked.esol && ESOL_LEVELS.includes(picked.level),
        printables: printablesFor(reply.data, picks),
        userId: who.id,
        isAdmin: who.isAdmin,
        onPhotos: (done, total) => setSaving(`Finding photos ${done} of ${total}…`),
        photoLog,
        timings: timing.current.marks,
        clipNote: clipNote ?? undefined,
      });
      setSaved(res.id);
      if (deck) {
        // Keep the deck pictures this session uses (its slides and swaps); delete the rest.
        void removeDeckPictures(unusedDeckPictures(deck, reply.data));
        deckSaved.current = true;
      }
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
      className={`bg-[#021841] text-[#f4f1ff] ${stage === "session" ? "min-h-screen lg:h-[100dvh] lg:overflow-hidden" : "min-h-screen"}`}
      style={{ fontFamily: "Lexend, system-ui, sans-serif" }}
    >
      <CreateStyles />
      <div
        className={`mx-auto flex max-w-[1320px] flex-col px-4 pt-3 sm:px-6 ${stage === "session" ? "pb-4 lg:h-full" : "pb-16"}`}
      >
        <nav className="flex flex-wrap items-center gap-3">
          <ScreendHome>
            <ScreendLogo layout="inline" size="1rem" />
          </ScreendHome>
          <Steps
            stage={stage}
            onGo={(s) => setStage(s)}
            hasOutline={!!outline}
            hasSession={!!reply}
          />
          <span className="ml-auto">
            <SoundToggle />
          </span>
          <Link to="/staff" className="text-sm text-[#9fb0d6] hover:text-[#f4f1ff]">
            Library
          </Link>
        </nav>
        {sample && (
          <p className="mt-2 text-xs text-[#9fb0d6]">
            Sample mode (development only): three saved kitchen-hygiene sessions, no AI, nothing
            saved.
          </p>
        )}

        {stage === "ask" && (
          <Ask
            input={input}
            setInput={setInput}
            onGo={begin}
            error={error}
            deckTools={who.isAdmin && !sample ? { deck, busy: deckBusy, onFile: importDeck, onClear: dropDeck } : undefined}
          />
        )}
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
          <Pick
            outline={outline}
            aims={aims}
            setAims={setAims}
            setting={setting}
            setSetting={setSetting}
            mistakes={mistakes}
            setMistakes={setMistakes}
            onPick={build}
            error={error}
          />
        )}
        {stage === "building" && (
          <Building
            shape={shape}
            length={input.length}
            printed={input.printed}
            topicType={outline?.topic_type}
            title={outline?.title ?? "Your session"}
            progress={progress}
          />
        )}
        {stage === "session" && reply && check && (
          <SessionView
            reply={reply}
            shape={shape}
            level={level}
            length={input.length}
            picks={picks}
            setPicks={choosePicks}
            selected={selected}
            setSelected={setSelected}
            check={check}
            saving={
              saving ??
              (swapWriting
                ? "Save waits for your swap…"
                : writing
                ? slideCount
                  ? `Writing slides: ${slideCount.done} of ${slideCount.total}`
                  : "Writing the slides…"
                : photos
                ? `Finding photos${photos.total ? ` ${photos.done} of ${photos.total}` : ""}…`
                : swaps === "pending"
                  ? "Getting the swaps ready…"
                  : null)
            }
            swapsPending={swaps === "pending"}
            writing={writing}
            story={story}
            nowLine={writing ? nowLine : null}
            swapsFailed={swaps === "failed"}
            finding={!!photos}
            onTryPhoto={sample ? undefined : tryPhoto}
            saved={saved}
            clipNote={reply && !reply.videos.length ? clipNote : null}
            edits={edits}
            isAdmin={who.isAdmin}
            onSave={save}
            onRetry={() => build(shape)}
            onRetryStep={(id) => retryStep.current?.(id)}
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

/**
 * Admins only (Clark, 13 Dec 2026): start from your own slides, a Canva or PowerPoint deck as PDF
 * or PPTX. Its words and pictures are read here; the session is built from them.
 */
function DeckBox({ deck, busy, onFile, onClear }: { deck: Deck | null; busy: string | null; onFile: (f: File) => void; onClear: () => void }) {
  const pick = useRef<HTMLInputElement>(null);
  if (busy)
    return (
      <div className="flex items-center gap-2 rounded-full bg-[#0a2456] px-4 py-2 text-[14px] text-[#f4f1ff]" aria-live="polite">
        <i className="cr-pulse inline-block h-2 w-2 rounded-full bg-[#ffd30c]" />
        {busy}…
      </div>
    );
  if (deck)
    return (
      <div className="flex max-w-[760px] flex-wrap items-center justify-center gap-2 rounded-2xl bg-[#0a2456] px-4 py-2.5 text-[14px] text-[#f4f1ff]">
        <span className="rounded-full bg-[#fd9404] px-2.5 py-0.5 text-[12px] font-bold text-[#021841]">Your slides</span>
        <b className="max-w-[36ch] truncate">{deck.name}</b>
        <span className="text-[#9fb0d6]">
          {deck.slides} slide{deck.slides === 1 ? "" : "s"} · {deck.pictures.length} picture{deck.pictures.length === 1 ? "" : "s"} kept
        </span>
        {deck.flat && (
          <p className="m-0 w-full text-[12.5px] text-[#ffcf86]">
            This PDF's pages are flat pictures, so its words were read but no photos could be taken out. For its photos, download it from Canva as PPTX.
          </p>
        )}
        <button type="button" onClick={onClear} className="rounded-full bg-[#c4307d] px-3 py-0.5 text-[12.5px] font-bold text-white">
          Remove
        </button>
        <p className="m-0 w-full text-[12.5px] text-[#9fb0d6]">
          The slides decide what is taught (their objectives, facts and pictures); SCREEN'D's shape decides how, with activities to swap on every step.
        </p>
      </div>
    );
  return (
    <div className="flex flex-col items-center gap-1">
      <button
        type="button"
        onClick={() => pick.current?.click()}
        className="cr-push rounded-full bg-[#1b4fb5] px-5 py-2 text-[14px] font-bold text-white"
      >
        Or start from your own slides (PDF or PowerPoint)
      </button>
      <span className="text-[12px] text-[#9fb0d6]">From Canva: Share, Download, then PDF or PPTX. Admins only.</span>
      <input
        ref={pick}
        type="file"
        accept=".pdf,.pptx,.ppt,application/pdf,application/vnd.openxmlformats-officedocument.presentationml.presentation"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (f) onFile(f);
        }}
      />
    </div>
  );
}

function Ask({
  input,
  setInput,
  onGo,
  error,
  deckTools,
}: {
  input: Input;
  setInput: (i: Input) => void;
  onGo: () => void;
  error: string | null;
  /** Admins only: start from their own slides. */
  deckTools?: { deck: Deck | null; busy: string | null; onFile: (f: File) => void; onClear: () => void };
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
          disabled={!!deckTools?.busy}
          className="cr-push rounded-[14px] bg-[#f44614] px-6 py-3 font-bold text-white disabled:opacity-50"
        >
          Make it
        </button>
      </form>
      {deckTools && <DeckBox {...deckTools} />}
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
      {deckTools?.deck ? (
        <p className="m-0 mt-2 text-[13px] text-[#9fb0d6]">Level: worked out from your slides. Pick the length and printing.</p>
      ) : (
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
            title={input.level === "Level 1"
              ? "Adults learning English at Level 1: longer talk, reasons, grammar and register compared"
              : "Adults learning English: the session leans to speaking, pictures and plain words"}
          >
            {input.esol ? "✓ ESOL" : "ESOL"}
          </button>
        )}
      </div>
      )}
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
  setting,
  setSetting,
  mistakes,
  setMistakes,
  onPick,
  error,
}: {
  outline: SessionOutline;
  aims: string[];
  setAims: (a: string[]) => void;
  setting: string;
  setSetting: (s: string) => void;
  mistakes: string[];
  setMistakes: (m: string[]) => void;
  onPick: (s: ShapeId) => void;
  error: string | null;
}) {
  const ids = Object.keys(MODES) as ShapeId[];
  return (
    <section className="cr-in mt-8">
      <h2 style={DISPLAY} className="m-0 text-center text-[clamp(26px,4vw,44px)] text-balance">
        What kind of session do you want to run?
      </h2>
      <p className="mt-1 mb-7 text-center text-[#9fb0d6]">
        {outline.title}
        {setting && (
          <>
            {" · "}
            <span className="text-[#f4f1ff]">Set in {setting}</span>
          </>
        )}
      </p>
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
          Aims, setting and mistakes (change them before you build)
        </summary>
        <p className="mt-3 mb-1 text-[11px] tracking-[0.14em] text-[#9fb0d6] uppercase">
          Learning aims
        </p>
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
        <label
          htmlFor="setting"
          className="mt-4 mb-1 block text-[11px] tracking-[0.14em] text-[#9fb0d6] uppercase"
        >
          Set in (a real place where learners will use this)
        </label>
        <input
          id="setting"
          value={setting}
          maxLength={160}
          placeholder="For example: a joiner's workshop, cutting skirting board to length"
          onChange={(e) => setSetting(e.target.value)}
          className="w-full rounded-xl border-2 border-[#27407c] bg-[#021841] px-3 py-2 text-[#f4f1ff] focus:border-[#ffd30c] focus:outline-none"
        />
        <p className="mt-4 mb-1 text-[11px] tracking-[0.14em] text-[#9fb0d6] uppercase">
          Mistakes it tackles (the wrong answers and errors come from these)
        </p>
        <ol className="grid gap-2 pl-5">
          {[0, 1, 2].map((i) => (
            <li key={i}>
              <label className="sr-only" htmlFor={`mistake-${i}`}>
                Mistake {i + 1}
              </label>
              <input
                id={`mistake-${i}`}
                value={mistakes[i] ?? ""}
                maxLength={160}
                onChange={(e) => {
                  const next = [0, 1, 2].map((j) => (j === i ? e.target.value : (mistakes[j] ?? "")));
                  setMistakes(next);
                }}
                className="w-full rounded-xl border-2 border-[#27407c] bg-[#021841] px-3 py-2 text-[#f4f1ff] focus:border-[#ffd30c] focus:outline-none"
              />
            </li>
          ))}
        </ol>
      </details>
    </section>
  );
}

const START: BuildProgress = { phase: "clip", steps: 0, note: "", swapsLeft: 0 };

const SAMPLE_OUTLINE: SessionOutline = {
  title: "Stopping cross-contamination in a kitchen",
  aims: [
    "Identify how germs and allergens move around a kitchen",
    "Explain why each hygiene step matters",
    "Judge what to do when something goes wrong",
  ],
  setting: "a busy café kitchen during the lunch rush",
  mistakes: [
    "Wipes a raw-meat board and then uses it for salad",
    "Thinks hot water alone kills every germ",
    "Tastes food to check if it has gone off",
  ],
  video_search: "",
  topic_type: "judgement",
  flags: {
    sensitive: false,
    safety_critical: true,
    opinion: false,
    nothing_to_argue: false,
    conversation: false,
    assessment: "practical",
  },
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
