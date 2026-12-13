// Client side of the lesson agent (/admin/agent). Uploads the teacher's
// resources to lesson-media, talks to the lesson-agent edge function, and
// writes the finished lesson. Validation reuses sessionRepair/sessionSchema,
// so an agent-built lesson meets exactly the rules a generated one does.

import { LESSON_MEDIA_CACHE } from "@/lib/pictures";
import { supabase } from "@/integrations/supabase/client";
import { makeSlot } from "./slotDefaults";
import { deriveEndBehaviour } from "./sessionRepair";
import type { GeneratedSession } from "./sessionSchema";
import type { AgentDraft } from "./agentValidate";
import type { CreateReply, CreateRequest, FoundClip, SessionOutline } from "./shapedSession";
import type { SessionPlan } from "../../supabase/functions/_shared/sessionPlan";
import type { BatchAnswer } from "./slideBatches";
// The checks have no database import, so scripts can use them too.
export { fixRoomRules, validateAgentBuild, type AgentDraft } from "./agentValidate";
import { fetchImage, peekPhoto, pickPhoto, rankPhotos, searchPhotos } from "./fetchImage";
import { MUSEUMS, searchLadder, wantsMuseum } from "./photoRank";

export type AgentResource = {
  id: string;
  name: string;
  kind: "image" | "audio" | "video" | "document" | "link";
  url?: string;
  description?: string;
  text?: string;
  /** Small copy sent once to be described. Never stored or re-sent after. */
  previewDataUrl?: string;
  status: "uploading" | "ready" | "failed";
  error?: string;
  /** For a picture taken out of a document: that document's name. */
  from?: string;
};

/**
 * One line of the conversation. "activity" lines are the page's own record of
 * what happened (pictures read, a build, a failure); they are shown, saved
 * with the chat, and never sent to the model.
 */
export type AgentMessage = {
  role: "user" | "assistant" | "activity";
  content: string;
  /** Resources added with this message, by id. */
  attachments?: string[];
  tone?: "ok" | "error";
  /** This build line owns the draft card shown under it. */
  showsDraft?: boolean;
};

/** Live events while the agent works. */
export type LiveEvent =
  | { type: "delta"; text: string }
  | { type: "progress"; steps: number }
  | { type: "activity"; text: string }
  | { type: "retry" };

/** A YouTube clip the agent found and could read the transcript of. */
export type FoundVideo = { url: string; title: string; channel: string; seconds: number; transcript: string };

export type AgentUsage = { prompt_tokens: number; completion_tokens: number; model?: string };
export type AgentToday = { calls: number; prompt_tokens: number; completion_tokens: number };

type AgentReply<T> =
  | ({ ok: true; usage: AgentUsage; today: AgentToday } & T)
  | { ok: false; error: string; issues?: string[] };

const FUNCTION_URL = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/lesson-agent`;
const PUBLIC_KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
const DROPPED = "The connection dropped before the agent finished. Your chat is saved, so just try again.";
const NO_ANSWER = "The lesson agent did not answer. Your chat is saved, so try again in a moment.";
// The function answers at once and then sends something at least every 5
// seconds, so silence this long means the call is stuck, not slow. Seen in
// testing: an identical call that hung for two minutes answered in three
// seconds when sent again. The first wait is longer because the first call
// after a redeploy has to start the function, which can take half a minute.
const FIRST_ANSWER_MS = 45_000;

// Which model plans and builds, chosen on the agent page. Empty means the
// default set on the Lovable project (LESSON_AGENT_MODEL).
export const MODEL_KEY = "lesson-agent:model";
// The picker has gone: a choice left in a browser from testing (a slower,
// dearer model) made builds run past the function's time limit. Every call
// now uses the project's default, and any old choice is cleared.
function chosenModel(): string {
  try {
    localStorage.removeItem(MODEL_KEY);
  } catch {
    // nothing stored
  }
  return "";
}
const SILENCE_MS = 30_000;
const MAX_RESENDS = 3;

/**
 * Ask for a live reply: text and build progress arrive as they are written,
 * then one result line. A reply that ends without that line was cut off and
 * is a failure, never a partial lesson. If the function deployed is an older
 * one that only sends a single JSON object, that is read instead.
 *
 * A call that goes silent is stopped and sent once more by itself; onEvent
 * hears {type: "retry"} so the page can clear any half-written text.
 */
async function streamAgent<T>(
  body: Record<string, unknown>,
  onEvent?: (event: LiveEvent) => void,
  signal?: AbortSignal,
  attempt = 0,
): Promise<AgentReply<T>> {
  if (signal?.aborted) return { ok: false, error: "Stopped." };
  const controller = new AbortController();
  const stopOnUser = () => controller.abort();
  signal?.addEventListener("abort", stopOnUser);
  let silent = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const watch = (ms: number) => {
    clearTimeout(timer);
    timer = setTimeout(() => { silent = true; controller.abort(); }, ms);
  };
  const outcome = async (): Promise<AgentReply<T> | null> => {
    watch(FIRST_ANSWER_MS);
    // The agent is admin-only: send the signed-in admin's token, not the public key.
    const { data: auth } = await supabase.auth.getSession();
    const token = auth.session?.access_token ?? PUBLIC_KEY;
    const res = await fetch(FUNCTION_URL, {
      method: "POST",
      headers: { apikey: PUBLIC_KEY, Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ ...body, ...(chosenModel() ? { model: chosenModel() } : {}), stream: true }),
      signal: controller.signal,
    });
    if (!res.body) return null;
    const live = (res.headers.get("content-type") ?? "").includes("ndjson");
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let pending = "";
    let whole = "";
    while (true) {
      watch(SILENCE_MS);
      const { done, value } = await reader.read();
      const text = decoder.decode(value, { stream: !done });
      if (!live) {
        // An older function: one JSON object, with whitespace while it works.
        whole += text;
        if (done) break;
        continue;
      }
      pending += text;
      const lines = pending.split("\n");
      pending = done ? "" : lines.pop() ?? "";
      for (const line of lines) {
        if (!line.trim()) continue;
        let event: { type?: string; [k: string]: unknown };
        try {
          event = JSON.parse(line);
        } catch {
          continue;
        }
        if (event.type === "result") {
          const { type: _t, ...result } = event;
          return result as AgentReply<T>;
        }
        if (event.type === "delta" || event.type === "progress" || event.type === "activity") onEvent?.(event as LiveEvent);
      }
      if (done) break;
    }
    if (live) return null;
    try {
      const data = JSON.parse(whole.trim());
      if (typeof data?.ok === "boolean") return data as AgentReply<T>;
    } catch {
      // fall through
    }
    return { ok: false, error: `The lesson agent could not answer (error ${res.status}). Try again in a moment.` };
  };

  let reply: AgentReply<T> | null;
  try {
    reply = await outcome();
  } catch {
    reply = null;
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", stopOnUser);
  }
  if (reply) return reply;
  if (signal?.aborted) return { ok: false, error: "Stopped." };
  // A stuck or dropped call is sent again by itself, up to three more times:
  // hangs come in runs, and one resend was not always enough.
  if (attempt < MAX_RESENDS) {
    onEvent?.({ type: "retry" });
    await new Promise((r) => setTimeout(r, 1500 * (attempt + 1)));
    if (signal?.aborted) return { ok: false, error: "Stopped." };
    return streamAgent<T>(body, onEvent, signal, attempt + 1);
  }
  return { ok: false, error: silent ? NO_ANSWER : DROPPED };
}

/** Only the teacher's and the agent's words go to the model, with a note of what was attached. */
function forModel(messages: AgentMessage[], resources: AgentResource[]) {
  const names = new Map(resources.map((r) => [r.id, r.name]));
  return messages
    .filter((m) => m.role === "user" || m.role === "assistant")
    .map((m) => {
      const attached = (m.attachments ?? []).map((id) => names.get(id)).filter(Boolean);
      return {
        role: m.role,
        content: attached.length ? `${m.content}\n\n[Added with this message: ${attached.join(", ")}]` : m.content,
      };
    });
}

/**
 * What the server needs to know about each resource. Pictures go as
 * descriptions, not pixels. Files that could not be read are sent too, marked
 * unreadable, so the agent says so instead of guessing what was in them.
 */
function forServer(resources: AgentResource[]) {
  return resources
    .filter((r) => r.status !== "uploading")
    .map(({ id, name, kind, url, description, text, from, status, error }) =>
      status === "failed"
        ? { id, name, kind, unreadable: error ?? "it could not be read" }
        : { id, name, kind, url, description, text, from });
}

export function describeImages(
  images: { id: string; name: string; dataUrl: string }[],
  onEvent?: (event: LiveEvent) => void,
  signal?: AbortSignal,
) {
  return streamAgent<{ items: { id: string; description?: string; text_on_image?: string; role?: string }[] }>(
    { mode: "describe", images },
    onEvent,
    signal,
  );
}

/** A cheap second look at a built lesson: the problems, each naming its step and the fix. */
export function reviewWithAgent(messages: AgentMessage[], resources: AgentResource[], lesson: unknown, onEvent?: (event: LiveEvent) => void, signal?: AbortSignal) {
  return streamAgent<{ problems: string[] }>(
    { mode: "review", messages: forModel(messages, resources), lesson },
    onEvent,
    signal,
  );
}

/** The essentials, picked on the page so the agent never has to guess them. */
export type AgentBrief = { length?: string; level?: string; learners?: string; tables?: string; printing?: string };

export function briefText(b: AgentBrief = {}): string {
  if (!Object.values(b).some((v) => v?.trim())) return "";
  const line = (label: string, v?: string) => `${label}: ${v?.trim() || "not set (ask)"}`;
  return [
    line("Length", b.length && `${b.length} minutes`),
    line("Level", b.level),
    line("Learners", b.learners),
    line("Whiteboard tables", b.tables),
    line("Printing", b.printing),
  ].join("\n");
}

export function chatWithAgent(
  messages: AgentMessage[],
  resources: AgentResource[],
  current: unknown,
  onEvent?: (event: LiveEvent) => void,
  signal?: AbortSignal,
  brief?: AgentBrief,
) {
  return streamAgent<{ reply: string; videos?: FoundVideo[] }>(
    { mode: "chat", messages: forModel(messages, resources), resources: forServer(resources), current, brief: briefText(brief) },
    onEvent,
    signal,
  );
}

export function buildWithAgent(
  messages: AgentMessage[],
  resources: AgentResource[],
  current: unknown,
  fixIssues: string[] = [],
  onEvent?: (event: LiveEvent) => void,
  signal?: AbortSignal,
  brief?: AgentBrief,
) {
  return streamAgent<{ data: unknown }>(
    {
      mode: "build",
      messages: forModel(messages, resources),
      resources: forServer(resources),
      current,
      fix_issues: fixIssues,
      brief: briefText(brief),
    },
    onEvent,
    signal,
  );
}

// ─── Create: one box, three shapes ──────────────────────────

/** Call 1 (fast): a title, three aims, flags and one line per shape. */
export function outlineSession(input: CreateRequest["input"], onEvent?: (event: LiveEvent) => void, signal?: AbortSignal) {
  return streamAgent<{ outline: SessionOutline }>({ mode: "outline", input }, onEvent, signal);
}

/** Started on the mode screen: up to two clips with transcripts, so the build does not wait for them. */
export function findClips(videoSearch: string, signal?: AbortSignal) {
  return streamAgent<{ clips: FoundClip[]; note: string }>({ mode: "clips", video_search: videoSearch }, undefined, signal);
}

/** The plan's first step normally shows within a few seconds; this long with none means it is stuck. */
export const PLAN_FIRST_STEP_MS = 25_000;
/** ...and this long between steps. */
export const PLAN_QUIET_MS = 20_000;
/** Plan calls stopped for going quiet before the last one is left to run to the end. */
export const PLAN_RESTARTS = 2;

type PlanReply = { plan: SessionPlan; fixes: string[]; steps: CreateReply["plan"]; flags: CreateReply["flags"]; videos: CreateReply["videos"] };

/**
 * Create, first: the plan (activities, names, swaps, case, ideas), drawn as the
 * clock at once. A plan that sends no step for PLAN_FIRST_STEP_MS (or goes
 * quiet between steps) is stopped and asked again (9 Dec 2026: a live build sat
 * 82 s on "Planning this step…" where 8 s is usual; the function's pings hid
 * the stuck provider). The plan is short and on the cheap model, so a fresh
 * ask costs little; the last ask is left to finish, so it is never worse than
 * waiting. Steps already shown stay: the page puts each step in by its id.
 */
export async function planShapedSession(
  request: CreateRequest,
  onEvent?: (event: LiveEvent) => void,
  signal?: AbortSignal,
  limits: { firstMs?: number; quietMs?: number; restarts?: number; call?: typeof streamAgent } = {},
): Promise<AgentReply<PlanReply>> {
  const call = limits.call ?? streamAgent;
  const restarts = limits.restarts ?? PLAN_RESTARTS;
  for (let attempt = 0; ; attempt++) {
    if (signal?.aborted) return { ok: false, error: "Stopped." };
    const last = attempt >= restarts;
    const own = new AbortController();
    const stopOnUser = () => own.abort();
    signal?.addEventListener("abort", stopOnUser);
    let stuck = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const watch = (ms: number) => {
      if (last) return;
      clearTimeout(timer);
      timer = setTimeout(() => { stuck = true; own.abort(); }, ms);
    };
    watch(limits.firstMs ?? PLAN_FIRST_STEP_MS);
    const heard = (e: LiveEvent) => {
      if (e.type === "activity" && e.text.startsWith("planstep:")) watch(limits.quietMs ?? PLAN_QUIET_MS);
      onEvent?.(e);
    };
    try {
      const reply = await call<PlanReply>({ mode: "plan", ...request }, heard, own.signal);
      if (!stuck) return reply;
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener("abort", stopOnUser);
    }
    onEvent?.({ type: "retry" });
  }
}

/** After the session shows: two swaps for each swap step (and their printed pieces), in the background. */
export function writeSwaps(request: CreateRequest, session: unknown, signal?: AbortSignal) {
  // One resend at most (9 Dec 2026): the swaps are not worth paying for again
  // and again; a session can be saved without them and built again for them.
  return streamAgent<{ alternatives: Record<string, unknown[]>; printables: unknown[] }>(
    { mode: "swaps", ...request, session },
    undefined,
    signal,
    MAX_RESENDS - 1,
  );
}

/** One swap, written when the tutor picks it (lesson-agent "swaps" with only and activity). */
export function writeOneSwap(request: CreateRequest, session: unknown, step: string, activity: string, signal?: AbortSignal) {
  return streamAgent<{ alternatives: Record<string, unknown[]>; printables: unknown[] }>(
    { mode: "swaps", ...request, session, only: [step], activity },
    undefined,
    signal,
    MAX_RESENDS - 1,
  );
}

/** Call 2: the whole session in the chosen shape, each swap ready. Check it with checkShapedSession. */
export function createShapedSession(request: CreateRequest, onEvent?: (event: LiveEvent) => void, signal?: AbortSignal) {
  return streamAgent<CreateReply>({ mode: "create", ...request }, onEvent, signal);
}

/**
 * A call is stopped after this long in all, because pings hide a stuck
 * provider: 25 s plus 12 s a step (a whole 14-step session: about 3 minutes;
 * timed live at about 70 s when it is working).
 */
export const BATCH_HARD_MS = 75_000;
export const hardLimitFor = (steps: number) => Math.max(BATCH_HARD_MS, 25_000 + steps * 12_000);
/** ...and when no slide has come this long after the call's first words (or the last slide). */
export const BATCH_QUIET_MS = 40_000;
/**
 * ...and when the call has sent nothing at all (only keep-alives) this long
 * after it was asked: the model normally starts writing within 20 to 30 s,
 * and a live build sat silent for over two minutes with nothing on the page
 * (Clark, 11 Dec 2026). Asked again, it almost always starts at once.
 */
export const BATCH_FIRST_MS = 55_000;

/**
 * Create, slides: write only these steps (a batch, clock order), each slide
 * handed to onSlot as it is finished. The call is never resent here (the
 * resend of the whole call would repeat the steps already written): it is
 * stopped when stuck and the caller asks again for the missing steps only
 * (slideBatches.ts writeSlides).
 */
export async function writeSlideBatch(
  request: CreateRequest,
  ids: string[],
  onSlot: (slot: Record<string, unknown>) => void,
  signal?: AbortSignal,
  limits: { hardMs?: number; quietMs?: number; firstMs?: number; onPrint?: (piece: Record<string, unknown>) => void } = {},
): Promise<BatchAnswer> {
  if (signal?.aborted) return { ok: false, error: "Stopped." };
  const own = new AbortController();
  const stopOnUser = () => own.abort();
  signal?.addEventListener("abort", stopOnUser);
  const started = Date.now();
  let lastSign = 0;
  let stuck = "";
  const watcher = setInterval(() => {
    const now = Date.now();
    if (now - started > (limits.hardMs ?? hardLimitFor(ids.length))) stuck = "The slides took too long.";
    else if (lastSign && now - lastSign > (limits.quietMs ?? BATCH_QUIET_MS)) stuck = "The slides stopped coming.";
    else if (!lastSign && now - started > (limits.firstMs ?? BATCH_FIRST_MS)) stuck = "The slides did not start.";
    if (stuck) own.abort();
  }, 1000);
  try {
    const res = await streamAgent<CreateReply>(
      { mode: "create", ...request, swaps: "later", only: ids },
      (e) => {
        // The first words of the answer start the quiet watch; each slide restarts it.
        if (e.type === "activity" && e.text.startsWith("slot:")) {
          lastSign = Date.now();
          try {
            onSlot(JSON.parse(e.text.slice("slot:".length)));
          } catch {
            // It comes with the batch's finished reply.
          }
        } else if (e.type === "activity" && e.text.startsWith("print:")) {
          // A printed piece, written before the slides: shown at once (9 Dec 2026).
          lastSign ||= Date.now();
          try {
            limits.onPrint?.(JSON.parse(e.text.slice("print:".length)));
          } catch {
            // It comes with the batch's finished reply.
          }
        } else if (!lastSign && (e.type === "delta" || e.type === "progress")) lastSign = Date.now();
      },
      own.signal,
      MAX_RESENDS,
    );
    if (stuck) return { ok: false, error: stuck };
    if (!res.ok) return { ok: false, error: res.error };
    const d = (res.data ?? {}) as { slots?: Record<string, unknown>[] } & Record<string, unknown>;
    const { slots, ...fields } = d;
    return { ok: true, slots: Array.isArray(slots) ? slots : [], fields };
  } finally {
    clearInterval(watcher);
    signal?.removeEventListener("abort", stopOnUser);
  }
}

// ─── Files ──────────────────────────────────────────────────

const IMAGE_MAX = 1920;
const PREVIEW_MAX = 1024;

async function loadImage(file: File): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return img;
  } finally {
    // The decoded image keeps its pixels; the object url is no longer needed.
    setTimeout(() => URL.revokeObjectURL(url), 0);
  }
}

function drawScaled(img: HTMLImageElement, max: number): HTMLCanvasElement {
  const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(img.naturalWidth * k));
  c.height = Math.max(1, Math.round(img.naturalHeight * k));
  const ctx = c.getContext("2d")!;
  // White under transparent PNGs, or they turn black as JPEG.
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.drawImage(img, 0, 0, c.width, c.height);
  return c;
}

/** Big screen sized JPEG for storage, plus a small one for the describe step. */
export async function prepareImage(file: File): Promise<{ blob: Blob; previewDataUrl: string }> {
  const img = await loadImage(file);
  const blob = await new Promise<Blob>((resolve, reject) =>
    // Same quality as every other big-screen picture (lib/pictures.ts PICTURE_RULES.host).
    drawScaled(img, IMAGE_MAX).toBlob((b) => (b ? resolve(b) : reject(new Error("Could not read the picture"))), "image/jpeg", 0.8),
  );
  const previewDataUrl = drawScaled(img, PREVIEW_MAX).toDataURL("image/jpeg", 0.7);
  return { blob, previewDataUrl };
}

/** The small copy for the describe step, remade from storage (it is not kept with saved chats). */
export async function previewFromUrl(url: string): Promise<string> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15_000);
  const blob = await fetch(url, { signal: controller.signal }).then((r) => r.blob()).finally(() => clearTimeout(timer));
  return (await prepareImage(new File([blob], "picture", { type: blob.type || "image/jpeg" }))).previewDataUrl;
}

export function newFolder(): string {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  return `lessons/agent-${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}-${Math.random().toString(36).slice(2, 6)}`;
}

export async function uploadToLessonMedia(folder: string, name: string, body: Blob, contentType: string): Promise<string> {
  const safe = name.replace(/[^a-zA-Z0-9._-]/g, "_");
  const path = `${folder}/${Date.now().toString(36)}_${safe}`;
  // A stuck connection must not leave the file "uploading" for ever and block sending.
  const { error } = await Promise.race([
    supabase.storage.from("lesson-media").upload(path, body, { contentType, cacheControl: LESSON_MEDIA_CACHE }),
    new Promise<never>((_, reject) => setTimeout(() => reject(new Error("the upload took too long; remove it and add it again")), 90_000)),
  ]);
  if (error) throw new Error(error.message);
  return supabase.storage.from("lesson-media").getPublicUrl(path).data.publicUrl;
}

// ─── Validate and save ──────────────────────────────────────

/**
 * Fill each designed slide's image_search with a free stock photo from Pexels,
 * Pixabay and Openverse (through fetch-image, saved to lesson-media). Each
 * search asks all three at once, orders the results by their own descriptions
 * (rankPhotos), then downloads and checks only the best few. The same search
 * on several screens of one step is fetched once. A search that finds nothing
 * leaves the slide without a picture, which every layout handles.
 */
/** Ask the cheapest picture model whether a stock photo suits the lesson. */
export async function checkPhoto(url: string, wanted: string, labels?: string[]): Promise<{ suitable: boolean; reason: string; points?: ({ x: number; y: number } | null)[] }> {
  try {
    const dataUrl = await previewFromUrl(url);
    const res = await streamAgent<{ suitable: boolean; reason: string; points?: ({ x: number; y: number } | null)[] }>(
      { mode: "check_photo", dataUrl, wanted, ...(labels?.length ? { labels } : {}) });
    // If the check itself fails, keep the photo: the tutor is told to check them anyway.
    // A photo to label is not kept unchecked: its pins come from the check.
    if (!res.ok) return labels?.length ? { suitable: false, reason: "the check failed" } : { suitable: true, reason: "" };
    return { suitable: res.suitable !== false, reason: res.reason ?? "", points: res.points };
  } catch {
    return labels?.length ? { suitable: false, reason: "the check failed" } : { suitable: true, reason: "" };
  }
}

/** A small copy of a picture (a data URL), so several fit in one check. */
async function smallCopy(url: string, max = 384): Promise<string | null> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12_000);
    const blob = await fetch(url, { signal: controller.signal }).then((r) => r.blob()).finally(() => clearTimeout(timer));
    const bmp = await createImageBitmap(blob);
    const scale = Math.min(1, max / Math.max(bmp.width, bmp.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bmp.width * scale));
    canvas.height = Math.max(1, Math.round(bmp.height * scale));
    canvas.getContext("2d")!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
    bmp.close?.();
    return canvas.toDataURL("image/jpeg", 0.72);
  } catch {
    return null;
  }
}

/** Set once the function turns out to be an older copy that cannot judge several photos at once. */
let batchCheckOff = false;

/**
 * One look at several photos: which shows it best, or none (lesson-agent
 * check_photo with dataUrls). `supported` false: the deployed function is an
 * older copy, so the caller judges them one at a time as before.
 */
export async function pickBestPhoto(looks: string[], wanted: string, foundBy: string): Promise<{ supported: boolean; pick: number | null; reason: string }> {
  if (batchCheckOff) return { supported: false, pick: null, reason: "" };
  try {
    const res = await streamAgent<{ pick?: number | null; reason?: string; suitable?: boolean }>({ mode: "check_photo", dataUrls: looks, wanted, found_by: foundBy });
    if (!res.ok || !("pick" in res)) {
      // An older function answers "No picture to check." (or judges nothing).
      if (!res.ok && !/no picture/i.test(res.error)) return { supported: true, pick: null, reason: "the check failed" };
      batchCheckOff = true;
      return { supported: false, pick: null, reason: "" };
    }
    const n = res.pick;
    return { supported: true, pick: typeof n === "number" && n >= 0 && n < looks.length ? n : null, reason: res.reason ?? "" };
  } catch {
    return { supported: true, pick: null, reason: "the check failed" };
  }
}

/**
 * Ask for just the items a printed piece is missing (lesson-agent more_items), so it reaches
 * the least worth printing. Empty when the call fails or the deployed function is an older copy.
 */
export async function moreItems(ask: {
  piece: string; title: string; per?: string; items: string[]; need: number; topic: string; level: string; step_name: string;
}): Promise<string[]> {
  try {
    const res = await streamAgent<{ items?: string[] }>({ mode: "more_items", ...ask });
    return res.ok && Array.isArray(res.items) ? res.items.map((x) => String(x).trim()).filter(Boolean).slice(0, ask.need) : [];
  } catch {
    return [];
  }
}

/** The labels whose pins the check found; at least three, or the photo will not do. */
export function placedLabels(labels: { text: string }[], points: ({ x: number; y: number } | null)[] | undefined) {
  const keep = labels.map((l, i) => ({ l, p: points?.[i] })).filter((x): x is { l: { text: string }; p: { x: number; y: number } } =>
    !!x.p && Number.isFinite(x.p.x) && Number.isFinite(x.p.y) && x.p.x >= 0 && x.p.x <= 100 && x.p.y >= 0 && x.p.y <= 100);
  return keep.length >= 3 ? { labels: keep.map((x) => x.l), label_at: keep.map((x) => ({ x: Math.round(x.p.x * 10) / 10, y: Math.round(x.p.y * 10) / 10 })) } : null;
}

// A whiteboard background that is a plan, map or outline is drawn, not searched:
// stock libraries rarely have one, and a found one comes with foreign labels.
const DRAWING = /\b(plan|floor ?plan|map|outline|diagram|layout|grid|chart|template|blank|drawing|sketch)\b/i;

export async function fillStockPhotos(
  session: GeneratedSession,
  onProgress?: (done: number, total: number) => void,
): Promise<{ found: number; missed: string[]; rejected: number; drawn: number }> {
  return fillPhotos(
    session.slots.flatMap((slot) => (["host", "screen1", "screen2"] as const).map((k) => slot[k] as unknown as PhotoSlide)),
    onProgress,
  );
}

/** A screen that may ask for a photo. */
export type PhotoSlide = {
  type?: string;
  /** Label the photo (match_sort mode "label"): the check also places its pins. */
  mode?: string;
  labels?: { text: string }[];
  label_at?: { x: number; y: number }[];
  title?: string;
  image_url?: string;
  image_search?: string;
  image_credit?: string;
  /** Searched for and not found (Create keeps the request so the step can say so). */
  photo_missed?: boolean;
};

/** The screens that still ask for a photo (designed slides and whiteboards with image_search, not already missed). */
export function photosWanted(screens: (PhotoSlide | null | undefined)[]): PhotoSlide[] {
  return screens.filter(
    (c): c is PhotoSlide =>
      !!c &&
      (c.type === "designed_slide" || c.type === "whiteboard" || (c.type === "match_sort" && c.mode === "label")) &&
      !c.image_url &&
      !/^deck:/i.test(String(c.image_search ?? "").trim()) &&
      !c.photo_missed &&
      !!c.image_search?.trim(),
  );
}

/**
 * Fill these screens' image_search with stock photos, in place. Each photo is
 * judged from the library's own small copy BEFORE it is stored, so a photo
 * that does not suit is never kept; a stored one has been sized by the library
 * (fetch-image refuses files over its limit, and the next best is tried).
 */
export async function fillPhotos(
  screens: (PhotoSlide | null | undefined)[],
  onProgress?: (done: number, total: number) => void,
  opts: {
    /**
     * Create: leave a photo that was not found asking (marked photo_missed)
     * instead of dropping it, and keep image_search beside a found one.
     */
    keepMissed?: boolean;
    /** Per search (lower case): photos already looked at, as "source:id", to skip. */
    avoid?: Record<string, string[]>;
  } = {},
): Promise<{ found: number; missed: string[]; rejected: number; drawn: number; log: PhotoLogEntry[] }> {
  type Slide = PhotoSlide;
  const log: PhotoLogEntry[] = [];
  const wanted = new Map<string, Slide[]>();
  for (const c of photosWanted(screens)) {
    const key = c.image_search!.trim().toLowerCase();
    wanted.set(key, [...(wanted.get(key) ?? []), c]);
  }
  let found = 0;
  let rejected = 0;
  let drawn = 0;
  const missed: string[] = [];
  let done = 0;
  // One photo's whole search, judged and stored. Three run at once: each is
  // mostly waiting on the libraries and the photo check.
  const one = async (query: string, slides: Slide[]) => {
    const board = slides.some((s) => s.type === "whiteboard");
    // Label the photo: the check finds where each label is, and a photo
    // where fewer than three can be seen is passed over.
    const toLabel = slides.find((s) => s.type === "match_sort" && s.mode === "label");
    const labelWords = (toLabel?.labels ?? []).map((l) => String(l?.text ?? "").trim()).filter(Boolean);
    let placed: ReturnType<typeof placedLabels> = null;
    if (board && DRAWING.test(query)) {
      const drawing = await fetchImage("ai", query, slides[0].title ?? "", "image", { style: "drawing" });
      for (const s of slides) {
        if (drawing.ok) s.image_url = drawing.url;
        delete s.image_search;
      }
      if (drawing.ok) drawn++;
      else missed.push(query);
      log.push({ wanted: query, searches: [], status: drawing.ok ? "drawn" : "missed" });
      onProgress?.(++done, wanted.size);
      return;
    }
    // Search the three libraries at once (fetch-image), trying shorter words
    // when the exact description finds nothing suitable (photoRank.ts
    // searchLadder). Results are always ranked against the full description.
    // Whiteboards cannot show a credit line, so they skip Openverse pictures.
    const busy = (e: string) => /too many|wait a minute|429/i.test(e);
    const original = slides[0].image_search?.trim() ?? query;
    const entry: PhotoLogEntry = { wanted: original, searches: [], status: "missed" };
    const avoid = new Set(opts.avoid?.[query] ?? []);
    let res: { ok: true; url: string; credit?: string } | { ok: false; error: string } = { ok: false, error: "nothing found" };
    let checks = 0;
    // Museums' open-access objects too, for an object or a piece of history.
    const museums = !board && wantsMuseum(original);
    for (const words of searchLadder(original)) {
      if (res.ok || checks >= 9) break;
      let hits = await searchPhotos(words, "landscape", { museums });
      if (!hits.ok && busy(hits.error)) {
        await new Promise((r) => setTimeout(r, 15_000));
        hits = await searchPhotos(words, "landscape", { museums });
      }
      const ranked = hits.ok
        ? rankPhotos(hits.candidates.filter((c) => (!board || !c.credit) && !avoid.has(`${c.source}:${c.id}`)), original)
        : [];
      entry.searches.push({ words, results: ranked.length });
      // The best six of each search are looked at together and the best one
      // is chosen (11 Dec 2026): one check a search, three at most, instead of
      // up to nine checks that kept the first photo to scrape through.
      if (!toLabel && !batchCheckOff && ranked.length >= 2 && checks < 9) {
        const six = ranked.slice(0, 6);
        const looks = await Promise.all(six.map(async (c) => {
          if (MUSEUMS.includes(c.source)) {
            const peek = await peekPhoto(c);
            return peek.ok ? smallCopy(peek.dataUrl) : null;
          }
          return c.thumb ? smallCopy(c.thumb) : null;
        }));
        const seenOk = six.map((c, i) => ({ c, look: looks[i] })).filter((x): x is { c: (typeof six)[number]; look: string } => !!x.look);
        if (seenOk.length >= 2) {
          const best = await pickBestPhoto(seenOk.map((x) => x.look), original.replace(/\s+UK$/i, ""), words.replace(/\s+UK$/i, ""));
          if (best.supported) {
            checks += 3;
            for (const x of seenOk) avoid.add(`${x.c.source}:${x.c.id}`);
            if (best.pick === null) {
              rejected += seenOk.length;
              entry.rejected = [...(entry.rejected ?? []), { from: `${seenOk.length} photos`, judgedOn: words, reason: best.reason || "none shows it" }];
              continue;
            }
            const c = seenOk[best.pick].c;
            let next = await pickPhoto(c);
            if (!next.ok && busy(next.error)) {
              await new Promise((r) => setTimeout(r, 15_000));
              next = await pickPhoto(c);
            }
            if (next.ok) {
              res = next;
              entry.status = "found";
              entry.from = `${c.source}:${c.id}`;
            }
            continue;
          }
        }
      }
      // The best two of each search, each judged from the library's small
      // copy before anything is stored, so every search length gets a turn
      // (9 Dec 2026: six judged on the two longest searches, then it gave up).
      for (const c of ranked.slice(0, 2)) {
        if (checks >= 9) break;
        checks++;
        avoid.add(`${c.source}:${c.id}`);
        // A museum's picture server refuses the browser, so fetch-image passes
        // a copy through; one that cannot be looked at is not used unchecked.
        let look = c.thumb;
        if (MUSEUMS.includes(c.source)) {
          const peek = await peekPhoto(c);
          if (!peek.ok) continue;
          look = peek.dataUrl;
        }
        // Judged against the words of the search that found it, not the
        // full description: a photo found by "hair salon client" need not
        // show the mood the first search asked for (9 Dec 2026: every salon
        // photo was rejected for not showing an unhappy client).
        const judgedOn = words.replace(/\s+UK$/i, "");
        const verdict = look ? await checkPhoto(look, judgedOn, toLabel ? labelWords : undefined) : { suitable: !toLabel, reason: toLabel ? "no small copy to place the labels on" : "" };
        if (toLabel && verdict.suitable) {
          placed = placedLabels(labelWords.map((text) => ({ text })), verdict.points);
          if (!placed) {
            verdict.suitable = false;
            verdict.reason = "fewer than three of the labels can be seen";
          }
        }
        if (!verdict.suitable) {
          rejected++;
          entry.rejected = [...(entry.rejected ?? []), { from: `${c.source}:${c.id}`, judgedOn, reason: verdict.reason || "no reason given" }];
          continue;
        }
        let next = await pickPhoto(c);
        if (!next.ok && busy(next.error)) {
          await new Promise((r) => setTimeout(r, 15_000));
          next = await pickPhoto(c);
        }
        if (!next.ok) continue;
        res = next;
        entry.status = "found";
        entry.from = `${c.source}:${c.id}`;
        break;
      }
    }
    entry.seen = [...avoid];
    log.push(entry);
    for (const s of slides) {
      if (res.ok && placed && s.type === "match_sort") {
        s.labels = placed.labels;
        s.label_at = placed.label_at;
      }
      if (res.ok) {
        s.image_url = res.url;
        if (res.credit) s.image_credit = res.credit;
        else delete s.image_credit;
        // Create keeps what was asked for, so "Try another photo" can search again.
        if (!opts.keepMissed) delete s.image_search;
        delete s.photo_missed;
      } else if (opts.keepMissed) {
        // Kept, so the step can say so and offer to try again.
        s.photo_missed = true;
      } else {
        delete s.image_search;
      }
    }
    if (res.ok) found++;
    else missed.push(query);
    onProgress?.(++done, wanted.size);
  };
  const queue = [...wanted];
  await Promise.all(
    Array.from({ length: Math.min(3, queue.length) }, async () => {
      for (let next = queue.shift(); next; next = queue.shift()) await one(next[0], next[1]);
    }),
  );
  return { found, missed, rejected, drawn, log };
}

/** What happened to one photo: kept with the session so a miss can be understood. */
export type PhotoLogEntry = {
  wanted: string;
  searches: { words: string; results: number }[];
  /** "illustrated": one of SCREEN'D's own illustrations was used (lib/pictureRule.ts). */
  status: "found" | "missed" | "drawn" | "illustrated";
  /** The illustration used, when status is "illustrated". */
  illustration?: string;
  /** Why the picture is what it is (photo or illustration rule). */
  note?: string;
  /** The library and id of the photo used. */
  from?: string;
  /** Every photo looked at, so "Try another photo" does not show the same one. */
  seen?: string[];
  /** Photos the check turned down, with what it judged them on and why. */
  rejected?: { from: string; judgedOn: string; reason: string }[];
};

export async function saveAgentLesson(draft: AgentDraft, delivery: "room" | "tablet" | "both" = "room"): Promise<string> {
  const { session } = draft;
  const { data: lesson, error } = await supabase
    .from("lessons")
    .insert({
      title: session.lesson.title,
      description: session.lesson.description,
      estimated_duration_mins: session.lesson.estimated_duration_mins,
      featured: false,
      slots: [],
      resource_bucket: [],
      ai_generated: true,
      generated_at: new Date().toISOString(),
      // Room lessons leave the column out, so saving also works before package 5's SQL.
      ...(delivery !== "room" ? { delivery } : {}),
      ai_notes: {
        ...session.teaching_notes,
        media_requests: session.media_requests,
        ...(draft.ambientUrl ? { ambient_url: draft.ambientUrl } : {}),
        built_by: "lesson-agent",
        brief: { topic: session.lesson.title, level: draft.level, three_screens: true },
      },
    } as never)
    .select("id")
    .single();
  if (error || !lesson) throw new Error(error?.message ?? "Could not create the lesson.");

  const rows = session.slots.map((slot, index) => ({
    ...makeSlot(lesson.id, index),
    name: slot.name,
    lead_phase: slot.lead_phase,
    duration_mins: slot.duration_mins,
    end_behaviour: deriveEndBehaviour(slot),
    host_content: slot.host,
    screen1_content: slot.screen1,
    screen2_content: slot.screen2,
  }));
  const { error: slotsError } = await supabase.from("slots").insert(rows as never);
  if (slotsError) {
    await supabase.from("lessons").delete().eq("id", lesson.id);
    throw new Error(`Could not create the steps: ${slotsError.message}`);
  }
  return lesson.id;
}

/**
 * Save a session made on the Create page. Photos are found first (best
 * effort: a slide without one still shows). A staff member's session is
 * theirs and unpublished until an admin publishes it (16-create.sql); an
 * admin's is published at once. The two swaps on each step are kept in
 * ai_notes.create so they can still be swapped in later.
 */
export async function saveCreatedSession(opts: {
  draft: AgentDraft;
  /** The session with the tutor's choices in place (createSession.ts withPicks). */
  chosen: { slots?: Record<string, unknown>[] };
  shape: string;
  topicType: string;
  level: string;
  esol: boolean;
  printables: unknown[];
  userId: string;
  isAdmin: boolean;
  onPhotos?: (done: number, total: number) => void;
  /** What the Create page already searched for (kept in ai_notes.create.photos). */
  photoLog?: PhotoLogEntry[];
  /** Seconds from Build to each part arriving (ai_notes.create.timings). */
  timings?: Record<string, number>;
  /** Why no clip was used, when none was (ai_notes.create.clip_note). */
  clipNote?: string;
}): Promise<{ id: string; photos: { found: number; missed: string[] } }> {
  const { draft } = opts;
  const session = draft.session;
  let photos = { found: 0, missed: [] as string[] };
  // A photo the page already looked for and did not find is not searched for
  // again here (the tutor has seen "No photo found"); the slide goes without.
  const missedAlready = new Set((opts.photoLog ?? []).filter((e) => e.status === "missed").map((e) => e.wanted.trim().toLowerCase()));
  for (const slot of session.slots)
    for (const k of ["host", "screen1", "screen2"] as const) {
      const c = slot[k] as unknown as PhotoSlide;
      if (c?.image_search && !c.image_url && missedAlready.has(c.image_search.trim().toLowerCase())) delete c.image_search;
    }
  let log: PhotoLogEntry[] = [...(opts.photoLog ?? [])];
  try {
    const res = await fillPhotos(
      session.slots.flatMap((slot) => (["host", "screen1", "screen2"] as const).map((k) => slot[k] as unknown as PhotoSlide)),
      opts.onPhotos,
    );
    photos = { found: res.found, missed: res.missed };
    log = [...log, ...res.log];
  } catch {
    // No photos is not a reason to lose the session.
  }
  const alternatives = Object.fromEntries(
    (opts.chosen.slots ?? [])
      .filter((s) => Array.isArray(s.alternatives))
      // Swaps only offered (never picked, so never written) are not kept: they are placeholders.
      .map((s) => [String(s.step), (s.alternatives as Record<string, unknown>[]).filter((a) => a && !a.pending_swap)] as const)
      .filter(([, list]) => list.length),
  );
  const row: Record<string, unknown> = {
    title: session.lesson.title,
    description: session.lesson.description,
    estimated_duration_mins: session.lesson.estimated_duration_mins,
    featured: false,
    slots: [],
    resource_bucket: [],
    ai_generated: true,
    generated_at: new Date().toISOString(),
    level: opts.level,
    ...(opts.esol ? { category: "ESOL" } : {}),
    delivery: "both",
    ai_notes: {
      ...session.teaching_notes,
      built_by: "create",
      create: {
        shape: opts.shape,
        topic_type: opts.topicType,
        steps: (opts.chosen.slots ?? []).map((s) => ({ step: s.step, activity: s.activity ?? null, kind: s.kind ?? null })),
        alternatives,
        printables_wanted: opts.printables,
        // What was searched for and what was found, so a missing photo can be understood.
        photos: log.map(({ wanted, searches, status, from, rejected, illustration, note }) => ({
          wanted,
          searches,
          status,
          from,
          ...(illustration ? { illustration } : {}),
          ...(note ? { note } : {}),
          ...(rejected?.length ? { rejected } : {}),
        })),
        ...(opts.timings ? { timings: opts.timings } : {}),
        ...(opts.clipNote ? { clip_note: opts.clipNote } : {}),
      },
    },
  };
  const owned = { ...row, created_by: opts.userId, published: opts.isAdmin };
  let { data: lesson, error } = await supabase.from("lessons").insert(owned as never).select("id").single();
  if (error && /created_by|published|schema cache|column/i.test(error.message)) {
    // Before 16-create.sql there are no owner columns. Admins can still save;
    // staff cannot write lessons at all until the script runs.
    if (!opts.isAdmin) throw new Error("Saving your own sessions needs one more database step (16-create.sql). Ask an admin to run it.");
    ({ data: lesson, error } = await supabase.from("lessons").insert(row as never).select("id").single());
  }
  if (error || !lesson) {
    if (/row-level security|permission/i.test(error?.message ?? ""))
      throw new Error("You can't save sessions yet. Ask an admin to run 16-create.sql.");
    throw new Error(error?.message ?? "Could not save the session.");
  }
  const rows = session.slots.map((slot, index) => ({
    ...makeSlot(lesson.id, index),
    name: slot.name,
    lead_phase: slot.lead_phase,
    duration_mins: slot.duration_mins,
    end_behaviour: deriveEndBehaviour(slot),
    host_content: slot.host,
    screen1_content: slot.screen1,
    screen2_content: slot.screen2,
  }));
  const { error: slotsError } = await supabase.from("slots").insert(rows as never);
  if (slotsError) {
    await supabase.from("lessons").delete().eq("id", lesson.id);
    throw new Error(`Could not save the steps: ${slotsError.message}`);
  }
  return { id: lesson.id, photos };
}

/** An existing lesson, in the shape the agent reads, for "change this lesson". */
export async function loadLessonForAgent(lessonId: string) {
  const [{ data: lesson }, { data: slots }] = await Promise.all([
    supabase.from("lessons").select("title, description, ai_notes").eq("id", lessonId).single(),
    supabase
      .from("slots")
      .select("order_index, name, lead_phase, duration_mins, host_content, screen1_content, screen2_content")
      .eq("lesson_id", lessonId)
      .is("session_id", null)
      .order("order_index"),
  ]);
  if (!lesson) return null;
  const notes = (lesson as { ai_notes?: Record<string, unknown> | null }).ai_notes ?? null;
  return {
    title: (lesson as { title: string }).title,
    description: (lesson as { description: string | null }).description,
    ambient_url: notes && typeof notes.ambient_url === "string" ? notes.ambient_url : null,
    slots: (slots ?? []).map((s) => ({
      name: s.name,
      lead_phase: s.lead_phase,
      duration_mins: s.duration_mins,
      host: s.host_content,
      screen1: s.screen1_content,
      screen2: s.screen2_content,
    })),
  };
}

/** Rough cost so the page can show one; prices are per million tokens and set in one place. */
export const PRICE_PER_MILLION = { input: 0.75, output: 3.75 };
export function estimateUsd(u: { prompt_tokens: number; completion_tokens: number }): number {
  return (u.prompt_tokens * PRICE_PER_MILLION.input + u.completion_tokens * PRICE_PER_MILLION.output) / 1_000_000;
}
