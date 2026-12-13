// ─────────────────────────────────────────────────────────────
// lesson-agent
//
// The "build with an agent" page talks to this. Three modes:
//   describe  pictures in, a short description and their words out. Run once
//             per picture, so later turns send text, not images (cheaper).
//   chat      the planning conversation. Plain text back, with a screen map.
//   build     the agreed plan in, lesson JSON out. Validated in full on the
//             client by sessionSchema.ts, like generate-session.
//   outline   Create, call 1: a topic in; a title, three aims, flags and one
//             line per session shape out. Fast model.
//   create    Create, call 2: topic, aims and a chosen shape in; the whole
//             session in that shape's fixed order out, each swap step with its
//             alternatives ready (_shared/sessionShapes.ts). Checked on the
//             client by src/lib/shapedSession.ts.
//
// Every call records its token usage in usage_events (event_type
// "lesson_agent"), and the reply carries today's running totals so the page
// can show what the agent is costing.
// ─────────────────────────────────────────────────────────────

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { preflight, json, corsHeaders } from "../_shared/cors.ts";
import { requireAdmin, requireStaff } from "../_shared/requireAdmin.ts";
import { findVideos, type FoundVideo, readGivenVideo, type TranscriptCache, videosForModel, youTubeId } from "./videos.ts";
import { readAnthropicStream, readChatCompletion, streamEventsResponse, type ToolCall, streamJsonResponse, type AgentEvent } from "./streaming.ts";
import {
  getClientIp,
  isAllowedOrigin,
  aiSwitchedOff,
  isOverDailyCap,
  isRateLimited,
  recordUsage,
} from "../_shared/rateLimit.ts";
import {
  buildSystemPrompt,
  chatSystemPrompt,
  createSystemPrompt,
  createUserMessage,
  DESCRIBE_PROMPT,
  outlineSystemPrompt,
  outlineUserMessage,
  reviewSystemPrompt,
  type ChatMessage,
  type CreateInput,
  type Resource,
} from "./prompt.ts";
import { TOPIC_TYPES, type TopicType } from "../_shared/activityBank.ts";
import { includesFirst, keepOnly, onlyIds, onlyInstruction, partialIssues } from "../_shared/partialSlots.ts";
import { completeItems, completeSteps, planForWriters, planRequest, storyFrom, tidyPlan, type SessionPlan } from "../_shared/sessionPlan.ts";
import { LENGTHS, planSession, SHAPES, SWAPS_PER_STEP, swapsForPrompt, type PlannedStep, type SessionLength, type ShapeId, type TopicFlags } from "../_shared/sessionShapes.ts";

const EVENT = "lesson_agent";
const DAILY_CALLS = 400;
// A Create build now sends about five slide calls at once (9 Dec 2026), and a college shares one address.
const BURST_PER_MINUTE = 80;
// The planning and building model can be changed without a code change.
const MODEL = Deno.env.get("LESSON_AGENT_MODEL") ?? "google/gemini-2.5-pro";
// Lessons are made in numbers, so every job runs on the cheapest model that
// does it well: the build uses the same fast model as the chat (about 3p a
// build). A premium model caught a clash in a teacher's own files (foam
// labelled yellow in a handout, cream on the slides) that the fast one passed
// over, so the prompt now asks for that check explicitly. Set
// LESSON_AGENT_BUILD_MODEL to try another model for builds only.
const BUILD_MODEL = Deno.env.get("LESSON_AGENT_BUILD_MODEL") ?? MODEL;
const DESCRIBE_MODEL = Deno.env.get("LESSON_AGENT_DESCRIBE_MODEL") ?? "google/gemini-2.5-flash";
const PLAN_MODEL = Deno.env.get("LESSON_AGENT_PLAN_MODEL") ?? "google/gemini-2.5-flash";
// The simple bookend steps (aims, the opening question, and both again at the
// end) follow the plan almost word for word, so a call that writes only those
// uses the fast, cheap model (11 Dec 2026, Clark: "models need to be picked
// according to need"). The teaching and the tasks stay on BUILD_MODEL.
const QUICK_MODEL = Deno.env.get("LESSON_AGENT_QUICK_MODEL") ?? PLAN_MODEL;
const QUICK_STEPS = new Set(["L2", "L3", "D3", "D4"]);
const MAX_IMAGES_PER_DESCRIBE = 8;
/** The slides' and swaps' thinking setting (LESSON_AGENT_BUILD_REASONING: low by default, "off" sends nothing). */
const buildReasoning = (): Record<string, unknown> => {
  const effort = Deno.env.get("LESSON_AGENT_BUILD_REASONING") ?? "low";
  return effort === "off" ? {} : { reasoning_effort: effort };
};
/** The gateway refused the thinking setting, so the call is made again without it. */
const refusedReasoning = (e: unknown) => /400|reasoning|unsupported|unknown|invalid/i.test(e instanceof Error ? e.message : String(e));
// The page may name a model (it is only used by us). Anything that does not
// look like a gateway model id falls back to the default above.
const MODEL_ID = /^(anthropic|google|openai)\/[a-z0-9.-]{3,60}$/;
const MAX_DOC_CHARS = 40_000;
const MAX_MESSAGES = 40;

type Usage = { prompt_tokens: number; completion_tokens: number; cached_tokens?: number };

async function callModelWith(
  apiKey: string,
  // deno-lint-ignore no-explicit-any
  body: Record<string, any>,
  onDelta?: (piece: string) => void,
  /** Stops the call when the page has hung up, so no more is written or paid for. */
  signal?: AbortSignal,
): Promise<{ text: string; usage: Usage; toolCalls?: ToolCall[] }> {
  const claude = String(body.model).startsWith("anthropic/");
  const res = claude
    ? await fetch("https://ai.gateway.lovable.dev/v1/messages", {
      signal,
      // Claude is served in Anthropic's own format: the system prompt is its
      // own field, and there is no JSON mode (the prompt asks for JSON only,
      // and the reply is parsed loosely).
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: body.model,
        max_tokens: 32_000,
        system: (body.messages as { role: string; content: string }[])
          .filter((m) => m.role === "system").map((m) => m.content).join("\n\n"),
        messages: (body.messages as { role: string; content: unknown }[]).filter((m) => m.role !== "system"),
        stream: true,
      }),
    })
    : await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      signal,
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({ ...body, stream: true, stream_options: { include_usage: true } }),
    });
  if (!res.ok) {
    const detail = await res.text();
    if (res.status === 402) throw new Error("The AI credits for this project have run out.");
    if (res.status === 429) throw new Error("The AI service is busy. Wait a moment and try again.");
    throw new Error(`AI gateway returned ${res.status}: ${detail.slice(0, 400)}`);
  }
  return claude ? await readAnthropicStream(res, onDelta) : await readChatCompletion(res, onDelta);
}

/**
 * Wordwall pages refuse to be framed; /embed/<code> does not. The code (and
 * the theme and template) are in the activity's public page.
 */
async function wordwallEmbed(url: string): Promise<{ ok: true; url: string } | { ok: false; error: string }> {
  if (!/^https?:\/\/(?:www\.)?wordwall\.net\//i.test(url)) return { ok: false, error: "That is not a Wordwall link" };
  if (/\/embed\/[0-9a-f]{32}/i.test(url)) return { ok: true, url };
  const res = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0" }, redirect: "follow" }).catch(() => null);
  if (!res?.ok) return { ok: false, error: "Wordwall could not be reached" };
  if (/\/private\//.test(res.url)) return { ok: false, error: "This Wordwall activity is private" };
  const html = await res.text();
  const guid = /activityGuid"\s*:\s*"([0-9a-f]{32})"/i.exec(html)?.[1];
  if (!guid) return { ok: false, error: "This Wordwall activity could not be found (it may be private)" };
  const theme = /themeId"\s*:\s*(\d+)/.exec(html)?.[1] ?? "1";
  const template = /templateId"\s*:\s*(\d+)/.exec(html)?.[1];
  return { ok: true, url: `https://wordwall.net/embed/${guid}?themeId=${theme}${template ? `&templateId=${template}` : ""}&fontStackId=0` };
}

// What the planning chat can do besides talk.
const TOOLS = [{
  type: "function",
  function: {
    name: "find_youtube_videos",
    description:
      "Search YouTube for a clip for this lesson. Returns up to three videos with their full timestamped transcripts. Videos without readable captions are left out, so only suggest clips this returns.",
    parameters: {
      type: "object",
      properties: {
        query: {
          type: "string",
          description: "What to search for, as you would type it into YouTube, e.g. 'salon fire extinguisher types UK training'.",
        },
      },
      required: ["query"],
    },
  },
}];

function parseLoosely(text: string): unknown | null {
  const stripped = text.replace(/^\s*```(?:json)?\s*/i, "").replace(/\s*```\s*$/, "").trim();
  const start = stripped.indexOf("{");
  const end = stripped.lastIndexOf("}");
  for (const attempt of [stripped, start >= 0 && end > start ? stripped.slice(start, end + 1) : ""]) {
    if (!attempt) continue;
    try {
      return JSON.parse(attempt);
    } catch {
      // try the next
    }
  }
  return null;
}

/** The described pictures, whatever shape they came back in. */
function describedItems(text: string): unknown[] {
  // deno-lint-ignore no-explicit-any
  const parsed = parseLoosely(text) as any;
  if (Array.isArray(parsed)) return parsed;
  if (parsed && typeof parsed === "object") {
    if (Array.isArray(parsed.items)) return parsed.items;
    const list = Object.values(parsed).find(Array.isArray);
    if (list) return list as unknown[];
  }
  // Broken JSON: keep every picture whose own entry still reads.
  const kept: unknown[] = [];
  for (const m of text.matchAll(/\{[^{}]*"id"[^{}]*\}/g)) {
    try {
      kept.push(JSON.parse(m[0]));
    } catch {
      // that one is lost; the page describes it from its name
    }
  }
  return kept;
}

function shapeIssues(data: unknown): string[] {
  // deno-lint-ignore no-explicit-any
  const d = data as any;
  if (!d || typeof d !== "object") return ["the reply was not a JSON object"];
  const issues: string[] = [];
  if (!d.lesson?.title) issues.push("lesson.title is missing");
  if (!Array.isArray(d.slots) || d.slots.length === 0) return [...issues, "slots is missing or empty"];
  d.slots.forEach((s: Record<string, unknown>, i: number) => {
    for (const screen of ["host", "screen1", "screen2"]) {
      const c = s?.[screen] as { type?: string } | undefined;
      if (!c?.type) issues.push(`slots[${i}].${screen} has no type`);
    }
  });
  return issues;
}

/**
 * Transcripts already read (video_transcripts, docs/sql/phase2/17-transcript-cache.sql),
 * through the service key. Without the table everything still works, with no saving.
 */
function transcriptCache(): TranscriptCache | undefined {
  const url = Deno.env.get("SUPABASE_URL");
  const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !key) return undefined;
  const db = createClient(url, key);
  return {
    async get(id) {
      const { data, error } = await db.from("video_transcripts").select("transcript, has_captions").eq("video_id", id).maybeSingle();
      if (error || !data) return null;
      return { transcript: data.has_captions ? (data.transcript as string | null) : null };
    },
    async set(id, transcript) {
      await db.from("video_transcripts").upsert({ video_id: id, transcript, has_captions: transcript !== null });
    },
  };
}

const clip = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

/** What staff typed on the Create page, checked. Null when it cannot be used. */
// deno-lint-ignore no-explicit-any
function cleanCreateInput(raw: any): CreateInput | null {
  const topic = clip(raw?.topic, 300);
  const length = Number(raw?.length);
  if (topic.length < 3 || !LENGTHS.includes(length as SessionLength)) return null;
  return { topic, level: clip(raw?.level, 40), length, printed: raw?.printed === true, notes: clip(raw?.notes, 600) || undefined, deck: cleanDeck(raw?.deck) };
}

/** An imported deck (admins only; the handler drops it for anyone else): words capped, picture ids and descriptions. */
// deno-lint-ignore no-explicit-any
function cleanDeck(raw: any): CreateInput["deck"] {
  const text = clip(raw?.text, 15000);
  if (!raw || text.length < 40) return undefined;
  const pictures = (Array.isArray(raw.pictures) ? raw.pictures : [])
    .slice(0, 12)
    // deno-lint-ignore no-explicit-any
    .map((p: any) => ({ id: Math.round(Number(p?.id)), slide: Math.round(Number(p?.slide)) || 0, about: clip(p?.about, 300) }))
    // deno-lint-ignore no-explicit-any
    .filter((p: any) => Number.isInteger(p.id) && p.id > 0 && p.id < 100);
  return { name: clip(raw.name, 120) || "Imported slides", text, slides: Math.max(0, Math.min(500, Math.round(Number(raw.slides)) || 0)), pictures };
}

const LOW_READING = /pre-?entry|entry/i;

/** The outline reply, whatever the fast model sent, in one known shape. */
// deno-lint-ignore no-explicit-any
function cleanOutline(d: any) {
  const aims = (Array.isArray(d?.aims) ? d.aims : []).map((a: unknown) => clip(a, 200)).filter(Boolean).slice(0, 3);
  const fits = ["good", "ok", "not_recommended"];
  const shapes = Object.fromEntries(
    (Object.keys(SHAPES) as ShapeId[]).map((id) => {
      const s = d?.shapes?.[id];
      return [id, { line: clip(s?.line, 200) || SHAPES[id].line, fit: fits.includes(s?.fit) ? s.fit : "ok", why: clip(s?.why, 160) }];
    }),
  );
  const f = d?.flags ?? {};
  return {
    title: clip(d?.title, 120),
    // Worked out from an imported deck (the admin does not pick a level for one).
    level: /^(ESOL (Pre-Entry|Entry [123]|Level 1)|Pre-Entry|Entry [123]|Level [123])$/.test(clip(d?.level, 40)) ? clip(d?.level, 40) : undefined,
    aims,
    setting: clip(d?.setting, 160),
    mistakes: (Array.isArray(d?.mistakes) ? d.mistakes : []).map((m: unknown) => clip(m, 160)).filter(Boolean).slice(0, 3),
    video_search: clip(d?.video_search, 120),
    photo: clip(d?.photo, 60),
    topic_type: TOPIC_TYPES.includes(d?.topic_type) ? (d.topic_type as TopicType) : "judgement",
    flags: {
      sensitive: f.sensitive === true,
      safety_critical: f.safety_critical === true,
      opinion: f.opinion === true,
      nothing_to_argue: f.nothing_to_argue === true,
      conversation: f.conversation === true,
      assessment: ["exam", "practical", "mixed"].includes(d?.assessment) ? d.assessment : "mixed",
    },
    shapes,
  };
}

// deno-lint-ignore no-explicit-any
function cleanResources(raw: any): Resource[] {
  if (!Array.isArray(raw)) return [];
  return raw.slice(0, 200).map((r) => ({
    id: String(r?.id ?? ""),
    name: String(r?.name ?? "resource").slice(0, 200),
    kind: (["image", "audio", "video", "document", "link"].includes(r?.kind) ? r.kind : "link") as Resource["kind"],
    url: typeof r?.url === "string" ? r.url.slice(0, 1000) : undefined,
    description: typeof r?.description === "string" ? r.description.slice(0, 1200) : undefined,
    text: typeof r?.text === "string" ? r.text.slice(0, MAX_DOC_CHARS) : undefined,
    from: typeof r?.from === "string" ? r.from.slice(0, 200) : undefined,
    unreadable: typeof r?.unreadable === "string" ? r.unreadable.slice(0, 300) : undefined,
  }));
}

// deno-lint-ignore no-explicit-any
function cleanMessages(raw: any): ChatMessage[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((m) => m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string")
    .slice(-MAX_MESSAGES)
    .map((m) => ({ role: m.role, content: String(m.content).slice(0, 20_000) }));
}

const CREATES_PER_DAY = 5;

/** The admin's daily limit on sessions made per person; 5 until script 16 adds the setting. */
// deno-lint-ignore no-explicit-any
async function createsPerDay(supabase: any): Promise<number> {
  const { data, error } = await supabase.from("app_settings").select("*").maybeSingle();
  const n = Number(data?.creates_per_day);
  return !error && Number.isFinite(n) && n > 0 ? n : CREATES_PER_DAY;
}

/** Slide batches (and resends of them) allowed per session a person may make in a day. */
const PARTS_PER_SESSION = 20;

/** Slide batches this person has had written today ("create_part" calls that worked). */
// deno-lint-ignore no-explicit-any
async function createPartsToday(supabase: any, userId: string): Promise<number> {
  const today = new Date().toISOString().split("T")[0];
  const { count } = await supabase
    .from("usage_events")
    .select("id", { count: "exact", head: true })
    .eq("event_type", EVENT)
    .eq("meta->>user_id", userId)
    .eq("meta->>mode", "create_part")
    .gte("created_at", `${today}T00:00:00.000Z`);
  return count ?? 0;
}

/** Sessions this person has made today (successful "create" calls). */
// deno-lint-ignore no-explicit-any
async function createsToday(supabase: any, userId: string): Promise<number> {
  const today = new Date().toISOString().split("T")[0];
  const { count } = await supabase
    .from("usage_events")
    .select("id", { count: "exact", head: true })
    .eq("event_type", EVENT)
    .eq("meta->>user_id", userId)
    .eq("meta->>mode", "create")
    .eq("meta->>outcome", "ok")
    .gte("created_at", `${today}T00:00:00.000Z`);
  return count ?? 0;
}

// deno-lint-ignore no-explicit-any
async function todayTotals(supabase: any) {
  const today = new Date().toISOString().split("T")[0];
  const { data } = await supabase
    .from("usage_events")
    .select("meta")
    .eq("event_type", EVENT)
    .gte("created_at", `${today}T00:00:00.000Z`)
    .limit(1000);
  const totals = { calls: 0, prompt_tokens: 0, completion_tokens: 0 };
  for (const row of data ?? []) {
    totals.calls++;
    totals.prompt_tokens += Number(row?.meta?.prompt_tokens) || 0;
    totals.completion_tokens += Number(row?.meta?.completion_tokens) || 0;
  }
  return totals;
}

serve(async (req) => {
  const pre = preflight(req);
  if (pre) return pre;
  if (!isAllowedOrigin(req)) return json({ ok: false, error: "This origin is not allowed." }, 403);

  // deno-lint-ignore no-explicit-any
  let body: any;
  try {
    body = await req.json();
  } catch {
    return json({ ok: false, error: "The request could not be read." }, 400);
  }
  // The page asks for a live reply; older pages still get one JSON object.
  if (body?.stream === true) return streamEventsResponse((emit, stop) => handle(req, body, emit, stop), corsHeaders);
  return streamJsonResponse((stop) => handle(req, body, undefined, stop), corsHeaders);
});

// deno-lint-ignore no-explicit-any
async function handle(req: Request, body: any, emit?: (event: AgentEvent) => void, stop?: AbortSignal): Promise<Response> {
  // Every AI call in this request stops when the page hangs up (9 Dec 2026:
  // a call the page gave up on, or left, ran on and was paid for unseen).
  // deno-lint-ignore no-explicit-any
  const callModel = (key: string, b: Record<string, any>, onDelta?: (piece: string) => void) => callModelWith(key, b, onDelta, stop);
  try {
    const ip = getClientIp(req);
    // A college shares one address, and one lesson takes several calls.
    if (isRateLimited(ip, BURST_PER_MINUTE)) return json({ ok: false, error: "Too many requests in a row. Wait a minute." }, 429);
    // A Wordwall share link's embed address, for the screens. No AI involved.
    if (body?.mode === "embed") return json(await wordwallEmbed(String(body?.url ?? "")));
    // Everything else spends AI credits. Create (outline, create, and the
    // photo check it uses) is open to staff within a daily limit each; the
    // agent's own modes stay admin only.
    const mode = String(body?.mode ?? "");
    const staffMode = ["outline", "clips", "plan", "create", "swaps", "check_photo", "more_items"].includes(mode);
    const who = staffMode ? await requireStaff(req) : await requireAdmin(req);
    if ("error" in who) return who.error;
    const callerId = who.caller.id;
    const callerIsAdmin = "isAdmin" in who ? who.isAdmin : true;
    // Importing a presentation is for admins only (Clark, 13 Dec 2026).
    if (!callerIsAdmin && body?.input && typeof body.input === "object") delete body.input.deck;

    const apiKey = Deno.env.get("LOVABLE_API_KEY");
    if (!apiKey) return json({ ok: false, error: "LOVABLE_API_KEY is not set on this project." }, 500);

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
    );
    if (await aiSwitchedOff(supabase)) {
      return json({ ok: false, error: "AI is switched off by the admin team." }, 503);
    }
    if (await isOverDailyCap(supabase, EVENT, DAILY_CALLS)) {
      return json({ ok: false, error: "The daily limit for the lesson agent has been reached." }, 429);
    }

    // Staff (not admins) make a limited number of sessions a day each
    // (app_settings.creates_per_day, default 5). Only "create" counts.
    // A build writes its slides in batches ("only": some steps per call); the
    // batch with the first step counts as the build, the others ("create_part")
    // do not, or one build would use up five of a day's sessions. Those are
    // capped per person too, so "only" cannot be used to dodge the limit.
    const askedOnly = mode === "create" && Array.isArray(body?.only) && body.only.length > 0;
    const isPart = askedOnly && !body.only.includes("L1");
    if (mode === "create" && !callerIsAdmin) {
      const limit = await createsPerDay(supabase);
      if (isPart) {
        const parts = await createPartsToday(supabase, callerId);
        if (parts >= limit * PARTS_PER_SESSION) {
          return json({ ok: false, error: "You have made the most sessions for one day. Try again tomorrow, or ask an admin." }, 429);
        }
      } else {
        const used = await createsToday(supabase, callerId);
        if (used >= limit) {
          return json({ ok: false, error: `You have made ${used} sessions today, the most for one day. Try again tomorrow, or ask an admin.` }, 429);
        }
      }
    }
    const usageMode = isPart ? "create_part" : mode;
    const started = Date.now();
    // deno-lint-ignore no-explicit-any
    let result: Record<string, any>;
    let usage: Usage;
    const chosen = typeof body?.model === "string" && MODEL_ID.test(body.model) ? body.model : null;
    let model = chosen ?? (["build", "create", "plan", "swaps"].includes(mode) ? BUILD_MODEL : MODEL);

    if (mode === "describe") {
      model = DESCRIBE_MODEL;
      const images = (Array.isArray(body?.images) ? body.images : [])
        .slice(0, MAX_IMAGES_PER_DESCRIBE)
        // deno-lint-ignore no-explicit-any
        .filter((i: any) => typeof i?.dataUrl === "string" && i.dataUrl.startsWith("data:image/"));
      if (images.length === 0) return json({ ok: false, error: "No pictures to describe." }, 400);
      // deno-lint-ignore no-explicit-any
      const content: any[] = [{ type: "text", text: DESCRIBE_PROMPT }];
      for (const img of images) {
        content.push({ type: "text", text: `id: ${String(img.id)} (file ${String(img.name ?? "")})` });
        content.push({ type: "image_url", image_url: { url: img.dataUrl } });
      }
      // The cheap picture model sometimes answers in another shape, or breaks the
      // JSON by copying a quote mark off a slide. Nothing read meant the page
      // read the same pictures again on every turn, so ask once more.
      usage = { prompt_tokens: 0, completion_tokens: 0 };
      let items: unknown[] = [];
      for (let attempt = 0; attempt < 2 && !items.length; attempt++) {
        const reply = await callModel(apiKey, {
          model,
          temperature: attempt ? 0 : 0.2,
          response_format: { type: "json_object" },
          messages: [{ role: "user", content }],
        });
        usage.prompt_tokens += reply.usage.prompt_tokens;
        usage.completion_tokens += reply.usage.completion_tokens;
        items = describedItems(reply.text);
      }
      result = { items };
    } else if (mode === "chat") {
      const messages = cleanMessages(body?.messages);
      if (messages.length === 0) return json({ ok: false, error: "Say what you want first." }, 400);
      // The teacher's own YouTube links (as files, or typed in a document) are
      // read once, directly, so the agent never searches YouTube to find them.
      const resources = cleanResources(body?.resources);
      const given: FoundVideo[] = [];
      const linked = new Set<string>();
      for (const r of resources) {
        if (r.kind === "link" && r.url && youTubeId(r.url) && !r.text) linked.add(r.url);
        for (const m of (r.text ?? "").matchAll(/https?:\/\/(?:www\.)?(?:youtube\.com\/(?:watch\?(?:[^#\s]*&)?v=|shorts\/)|youtu\.be\/)[\w-]{11}[^\s)"']*/g)) {
          if (!resources.some((x) => x.url && youTubeId(x.url) === youTubeId(m[0]) && x.text)) linked.add(m[0]);
        }
      }
      for (const url of [...linked].slice(0, 3)) {
        const v = await readGivenVideo(url, transcriptCache()).catch(() => null);
        emit?.({ type: "activity", text: v ? `Read the transcript of your clip "${v.title}"` : `Could not read captions for ${url}, so it is used without them` });
        if (!v) continue;
        given.push(v);
        const known = resources.find((r) => r.url && youTubeId(r.url) === youTubeId(url));
        if (known) known.text = v.transcript;
        else resources.push({ id: `given-${youTubeId(url)}`, name: `YouTube: ${v.title}`, kind: "link", url, text: v.transcript });
      }
      const system = chatSystemPrompt(resources, body?.current ?? null, typeof body?.brief === "string" ? body.brief.slice(0, 600) : "");
      // The agent may search YouTube for itself, at most twice a reply. Clips
      // whose transcript could be read go back to the page, which keeps them
      // with the chat so later turns and the build see the same words.
      // deno-lint-ignore no-explicit-any
      const convo: any[] = [{ role: "system", content: system }, ...messages];
      const found: FoundVideo[] = [];
      const said: string[] = [];
      const canSearch = !String(model).startsWith("anthropic/");
      usage = { prompt_tokens: 0, completion_tokens: 0 };
      for (let round = 0; round < 3; round++) {
        const reply = await callModel(apiKey, {
          model,
          temperature: 0.5,
          messages: convo,
          ...(canSearch ? { tools: TOOLS, tool_choice: round < 2 ? "auto" : "none" } : {}),
        }, emit ? (piece) => emit({ type: "delta", text: piece }) : undefined);
        usage.prompt_tokens += reply.usage.prompt_tokens;
        usage.completion_tokens += reply.usage.completion_tokens;
        if (reply.text.trim()) said.push(reply.text.trim());
        const calls = (reply.toolCalls ?? []).map((c, i) => ({ ...c, id: c.id || `call_${round}_${i}` }));
        if (!calls.length) break;
        convo.push({
          role: "assistant",
          content: reply.text || null,
          tool_calls: calls.map((c) => ({ id: c.id, type: "function", function: { name: c.name, arguments: c.arguments } })),
        });
        for (const [i, call] of calls.entries()) {
          if (i >= 2 || call.name !== "find_youtube_videos") {
            convo.push({ role: "tool", tool_call_id: call.id, content: "Not run: at most two video searches per reply." });
            continue;
          }
          let query = "";
          try {
            query = String(JSON.parse(call.arguments || "{}").query ?? "").slice(0, 200);
          } catch {
            // left empty
          }
          emit?.({ type: "activity", text: `Searching YouTube for "${query}"…` });
          const searched = query
            ? await findVideos(query, { cache: transcriptCache() }).catch((e) => ({ videos: [] as FoundVideo[], note: `The search failed: ${e instanceof Error ? e.message : "unknown error"}` }))
            : { videos: [] as FoundVideo[], note: "No search words were given" };
          found.push(...searched.videos.filter((v) => !found.some((f) => f.url === v.url)));
          emit?.({ type: "activity", text: searched.note });
          convo.push({ role: "tool", tool_call_id: call.id, content: videosForModel(searched) });
        }
      }
      // Now and then the model returns nothing (most often straight after a
      // search). Ask once more, plainly, rather than show an error.
      if (!said.length) {
        convo.push({ role: "user", content: "Please reply to the teacher now, following the instructions above." });
        const again = await callModel(apiKey, {
          model,
          temperature: 0.5,
          messages: convo,
          ...(canSearch && convo.some((m) => m.role === "tool") ? { tools: TOOLS, tool_choice: "none" } : {}),
        }, emit ? (piece) => emit({ type: "delta", text: piece }) : undefined);
        usage.prompt_tokens += again.usage.prompt_tokens;
        usage.completion_tokens += again.usage.completion_tokens;
        if (again.text.trim()) said.push(again.text.trim());
      }
      if (!said.length) throw new Error("The agent did not manage a reply this time. Your chat is saved; send your message again.");
      result = { reply: said.join("\n\n"), videos: [...given, ...found] };
    } else if (mode === "build") {
      const messages = cleanMessages(body?.messages);
      const system = buildSystemPrompt(cleanResources(body?.resources), body?.current ?? null, typeof body?.brief === "string" ? body.brief.slice(0, 600) : "");
      const fixes = Array.isArray(body?.fix_issues) ? body.fix_issues.map(String).slice(0, 20) : [];
      const transcript = messages.map((m) => `${m.role === "user" ? "TEACHER" : "ASSISTANT"}: ${m.content}`).join("\n\n");
      let user = `THE CONVERSATION:\n\n${transcript || "(no conversation; build from the resources)"}\n\nBuild the lesson now. Return only the JSON.`;
      if (fixes.length) {
        user += `\n\nA previous build was rejected. Fix exactly these problems:\n${fixes.map((f: string) => `- ${f}`).join("\n")}`;
      }
      let written = "";
      let steps = 0;
      const onBuildDelta = emit
        ? (piece: string) => {
          written += piece;
          const now = (written.match(/"lead_phase"/g) ?? []).length;
          if (now > steps) {
            steps = now;
            emit({ type: "progress", steps });
          }
        }
        : undefined;
      let reply = await callModel(apiKey, {
        model,
        temperature: 0.3,
        response_format: { type: "json_object" },
        messages: [{ role: "system", content: system }, { role: "user", content: user }],
      }, onBuildDelta);
      usage = { ...reply.usage };
      let data = parseLoosely(reply.text);
      let issues = data ? shapeIssues(data) : ["the reply could not be read as JSON"];
      if (issues.length && !emit) {
        reply = await callModel(apiKey, {
          model,
          temperature: 0.2,
          response_format: { type: "json_object" },
          messages: [
            { role: "system", content: system },
            { role: "user", content: `${user}\n\nYour previous answer was rejected:\n${issues.map((i) => `- ${i}`).join("\n")}\nReturn the complete JSON again.` },
          ],
        });
        usage.prompt_tokens += reply.usage.prompt_tokens;
        usage.completion_tokens += reply.usage.completion_tokens;
        data = parseLoosely(reply.text);
        issues = data ? shapeIssues(data) : ["the reply could not be read as JSON"];
      }
      if (!data || issues.length) {
        await recordUsage(supabase, ip, { mode, model, outcome: "failed", ...usage, ms: Date.now() - started }, EVENT);
        return json({ ok: false, error: "The build was not usable. Try Build again.", issues }, 422);
      }
      result = { data };
    } else if (mode === "outline") {
      model = DESCRIBE_MODEL;
      const input = cleanCreateInput(body?.input);
      if (!input) return json({ ok: false, error: "Say what the session is about, and pick a length." }, 400);
      usage = { prompt_tokens: 0, completion_tokens: 0 };
      let outline: ReturnType<typeof cleanOutline> | null = null;
      for (let attempt = 0; attempt < 2 && !outline; attempt++) {
        const reply = await callModel(apiKey, {
          model,
          temperature: attempt ? 0 : 0.3,
          response_format: { type: "json_object" },
          messages: [{ role: "system", content: outlineSystemPrompt() }, { role: "user", content: outlineUserMessage(input) }],
        });
        usage.prompt_tokens += reply.usage.prompt_tokens;
        usage.completion_tokens += reply.usage.completion_tokens;
        const cleaned = cleanOutline(parseLoosely(reply.text));
        if (cleaned.title && cleaned.aims.length === 3) outline = cleaned;
      }
      if (!outline) throw new Error("The outline did not come back in a usable form. Try again.");
      result = { outline };
    } else if (mode === "clips") {
      // Create, started while staff choose the kind of session: the clip
      // search (two paid transcript reads at most) is done before the build
      // starts, and its clips are sent back with "create" and "swaps".
      model = "none";
      usage = { prompt_tokens: 0, completion_tokens: 0 };
      const query = clip(body?.video_search, 120);
      const searched = query
        ? await findVideos(query, { want: 2, maxReads: 2, cache: transcriptCache() }).catch((e) => ({ videos: [] as FoundVideo[], note: `The search failed: ${e instanceof Error ? e.message : "unknown error"}` }))
        : { videos: [] as FoundVideo[], note: "No clip search for this topic" };
      result = { clips: searched.videos, note: searched.note };
    } else if (mode === "create" || mode === "swaps" || mode === "plan") {
      const setup = await createSetup(body, emit);
      if ("error" in setup) return json({ ok: false, error: setup.error }, 400);
      const { flags, steps, system, found } = setup;
      // A plan made by "plan" first: the slides and the swaps follow it, so
      // they can be written at the same time and still fit together.
      const givenPlan = body?.plan ? tidyPlan(body.plan, steps).plan : null;
      // plan_partial: the bookends are written from the plan's story before its
      // steps arrive (11 Dec 2026), so only the steps it already has are listed.
      const decided = body?.plan_partial === true
        // deno-lint-ignore no-explicit-any
        ? new Set<string>((Array.isArray(body.plan?.steps) ? body.plan.steps : []).map((s: any) => String(s?.step ?? "")))
        : undefined;
      if (givenPlan) setup.user = `${setup.user}

${planForWriters(givenPlan, decided)}`;
      if (mode === "plan") {
        // The plan is short and picks from menus: the faster model writes it
        // in about 12 seconds where the build model took 85 (timed live, 9 Dec
        // 2026), with the same activities. LESSON_AGENT_PLAN_MODEL overrides.
        model = chosen ?? PLAN_MODEL;
        let written = "";
        let counted = 0;
        let sentUpTo = 0;
        const planMessages = [{ role: "system", content: system }, { role: "user", content: `${setup.user}

${planRequest(steps, flags)}` }];
        let storySent = false;
        const onPlanDelta = emit
          ? (piece: string) => {
            written += piece;
            // The story (title, case, key ideas, opening question) goes to the
            // page as soon as it is written, so the bookend slides can start
            // while the steps are still being planned (11 Dec 2026).
            if (!storySent) {
              const story = storyFrom(written);
              if (story) {
                storySent = true;
                emit({ type: "activity", text: `story:${JSON.stringify(story)}` });
              }
            }
            // Each step goes to the page as soon as it is complete, so its slice
            // on the clock fills in while the rest of the plan is written.
            const got = completeSteps(written, sentUpTo);
            sentUpTo = got.end;
            for (const one of got.steps) {
              emit({ type: "activity", text: `planstep:${JSON.stringify(one)}` });
              counted++;
              emit({ type: "progress", steps: counted });
            }
          }
          : undefined;
        // The model spent 15 s thinking before the first step (timed live, 9 Dec
        // 2026) and the clock stayed grey; the plan only picks from menus, so
        // its thinking is turned down. LESSON_AGENT_PLAN_REASONING: low (default),
        // medium, high, or "off" to send nothing. A gateway that refuses the
        // setting is asked again without it.
        const effort = Deno.env.get("LESSON_AGENT_PLAN_REASONING") ?? "low";
        let reasoning = effort === "off" ? "default" : effort;
        const planBody = (extra: Record<string, unknown>) => ({
          model,
          temperature: 0.4,
          response_format: { type: "json_object" },
          messages: planMessages,
          ...extra,
        });
        // deno-lint-ignore no-explicit-any
        let reply: any;
        try {
          reply = await callModel(apiKey, planBody(effort === "off" ? {} : { reasoning_effort: effort }), onPlanDelta);
        } catch (e) {
          if (effort === "off" || !/400|reasoning|unsupported|unknown|invalid/i.test(e instanceof Error ? e.message : "")) throw e;
          reasoning = "default";
          written = "";
          counted = 0;
          sentUpTo = 0;
          reply = await callModel(apiKey, planBody({}), onPlanDelta);
        }
        usage = reply.usage;
        const parsed = parseLoosely(reply.text);
        if (!parsed) throw new Error("The plan did not come back in a usable form. Try again.");
        const { plan, fixes } = tidyPlan(parsed, steps);
        result = {
          plan,
          fixes,
          steps,
          flags,
          reasoning,
          videos: found.map(({ url, title, channel, seconds }) => ({ url, title, channel, seconds })),
        };
        await recordUsage(supabase, ip, { mode, model, outcome: "ok", ...usage, ms: Date.now() - started, user_id: callerId, reasoning }, EVENT);
        const today = await todayTotals(supabase);
        return json({ ok: true, ...result, usage: { ...usage, model }, today });
      }
      // "later": the page shows the session first and asks for the swaps in a
      // second call ("swaps") while the tutor looks at it (about a third of
      // what the model writes, so the session appears that much sooner).
      // "only": the page asks for a few steps at a time, in clock order, each
      // its own call, so one stuck call never restarts the rest.
      const only = mode === "create" && givenPlan ? onlyIds(body?.only, steps) : [];
      const partial = only.length > 0;
      if (partial && !chosen && only.every((id) => QUICK_STEPS.has(id))) model = QUICK_MODEL;
      const withNotes = partial && includesFirst(only, steps);
      const onlySet = new Set(only);
      const swapsLater = mode === "create" && (body?.swaps === "later" || partial);
      const user0 = swapsLater
        ? `${setup.user}\n\nLEAVE OUT "alternatives" on every step: the swaps are written in a second call. Every other rule stands, and "printables" lists only the activities in the slots.`
        : setup.user;
      const user = partial ? `${user0}

${onlyInstruction(only, withNotes)}` : user0;
      if (mode === "swaps") {
        // deno-lint-ignore no-explicit-any
        const session = body?.session as any;
        // "only" + "activity": one swap, written when the tutor clicks it (9 Dec
        // 2026: writing every swap up front was over a third of a build's cost,
        // and most are never looked at).
        const asked = onlyIds(body?.only, steps);
        const ids = steps.filter((p) => p.swap && (!asked.length || asked.includes(p.id))).map((p) => p.id);
        const one = typeof body?.activity === "string" && ids.length === 1 ? clip(body.activity, 60) : "";
        if ((!Array.isArray(session?.slots) && !givenPlan) || !ids.length) return json({ ok: false, error: "There is no session to write swaps for." }, 400);
        // A picked swap is one slide from a known plan: thinking turned down, as for the slides.
        const swapBody = (extra: Record<string, unknown>) => ({
          model,
          temperature: 0.3,
          response_format: { type: "json_object" },
          messages: [
            { role: "system", content: system },
            { role: "user", content: swapsRequest(setup.user, Array.isArray(session?.slots) ? session : null, steps, ids, givenPlan, one) },
          ],
          ...extra,
        });
        // deno-lint-ignore no-explicit-any
        let reply: any;
        try {
          reply = await callModel(apiKey, swapBody(buildReasoning()));
        } catch (e) {
          if (!Object.keys(buildReasoning()).length || !refusedReasoning(e)) throw e;
          reply = await callModel(apiKey, swapBody({}));
        }
        usage = reply.usage;
        // deno-lint-ignore no-explicit-any
        const parsed = (parseLoosely(reply.text) as any) ?? {};
        const alternatives: Record<string, unknown[]> = {};
        for (const id of ids) {
          // deno-lint-ignore no-explicit-any
          const fresh = (Array.isArray(parsed?.alternatives?.[id]) ? parsed.alternatives[id] : []).filter((a: any) => a?.host && a?.screen1);
          if (fresh.length) alternatives[id] = fresh.slice(0, one ? 1 : SWAPS_PER_STEP);
        }
        const printables = (Array.isArray(parsed?.printables) ? parsed.printables : []).slice(0, 30);
        result = { alternatives, printables };
      } else {
      let written = "";
      let made = 0;
      let slotsFrom = 0;
      let printFrom = 0;
      const onDelta = emit
        ? (piece: string) => {
          written += piece;
          // Count the slots (each has one lead_phase); "step" also appears in
          // the printed resources, which made the count run ahead and look done.
          const now = (written.match(/"lead_phase"\s*:/g) ?? []).length;
          if (now > made) {
            made = now;
            emit({ type: "progress", steps: made });
          }
          // Each slide goes to the page the moment it is complete, so its card
          // turns into the real slide while the rest are still being written
          // (9 Dec 2026). Alternatives are left out: they arrive with the swaps.
          // Each printed piece goes to the page as soon as it is complete. They
          // come after the slides (11 Dec 2026: written first, they kept the
          // clock empty for half a minute).
          const print = completeItems(written, "printables", printFrom);
          printFrom = print.end;
          // deno-lint-ignore no-explicit-any
          for (const one of print.items as any[]) {
            if (typeof one?.step !== "string" || !one?.title) continue;
            if (partial && !onlySet.has(one.step)) continue;
            emit({ type: "activity", text: `print:${JSON.stringify(one)}` });
          }
          const got = completeItems(written, "slots", slotsFrom);
          slotsFrom = got.end;
          // deno-lint-ignore no-explicit-any
          for (const slot of got.items as any[]) {
            if (typeof slot?.step !== "string" || !slot?.host) continue;
            if (partial && !onlySet.has(slot.step)) continue;
            const { alternatives: _swaps, ...one } = slot;
            emit({ type: "activity", text: `slot:${JSON.stringify(one)}` });
          }
        }
        : undefined;
      // The slides follow a plan that has already been thought through, so the
      // model's own thinking is turned down (11 Dec 2026: it thought for about
      // 30 s before the first slide while the clock stayed empty).
      // LESSON_AGENT_BUILD_REASONING: low (default), medium, high, or "off".
      const createBody = (extra: Record<string, unknown>) => ({
        model,
        temperature: 0.4,
        response_format: { type: "json_object" },
        messages: [{ role: "system", content: system }, { role: "user", content: user }],
        ...extra,
      });
      // deno-lint-ignore no-explicit-any
      let reply: any;
      try {
        reply = await callModel(apiKey, createBody(buildReasoning()), onDelta);
      } catch (e) {
        if (!Object.keys(buildReasoning()).length || !refusedReasoning(e) || written) throw e;
        reply = await callModel(apiKey, createBody({}), onDelta);
      }
      usage = { ...reply.usage };
      let data = parseLoosely(reply.text);
      const issuesOf = (d: unknown) => (!d ? ["the reply could not be read as JSON"] : partial ? partialIssues(d, only) : shapeIssues(d));
      let issues = issuesOf(data);
      if (issues.length && !emit) {
        reply = await callModel(apiKey, {
          model,
          temperature: 0.2,
          response_format: { type: "json_object" },
          messages: [
            { role: "system", content: system },
            { role: "user", content: `${user}\n\nYour previous answer was rejected:\n${issues.map((i) => `- ${i}`).join("\n")}\nReturn the complete JSON again.` },
          ],
        });
        usage.prompt_tokens += reply.usage.prompt_tokens;
        usage.completion_tokens += reply.usage.completion_tokens;
        data = parseLoosely(reply.text);
        issues = issuesOf(data);
      }
      if (!data || issues.length) {
        await recordUsage(supabase, ip, { mode: usageMode, model, outcome: "failed", ...usage, ms: Date.now() - started }, EVENT);
        return json({ ok: false, error: "The session was not usable. Try again.", issues }, 422);
      }
      // The model now and then leaves out swaps (the first shapes test: 32
      // missing across 16 of 30 sessions). Ask once more, for those steps only.
      // deno-lint-ignore no-explicit-any
      const created = data as any;
      // deno-lint-ignore no-explicit-any
      const altsOf = (id: string): any[] => {
        // deno-lint-ignore no-explicit-any
        const slot = created.slots?.find((s: any) => s?.step === id);
        // deno-lint-ignore no-explicit-any
        return (Array.isArray(slot?.alternatives) ? slot.alternatives : []).filter((a: any) => a?.host && a?.screen1);
      };
      const missing = swapsLater ? [] : steps.filter((p) => p.swap && altsOf(p.id).length < SWAPS_PER_STEP).map((p) => p.id);
      if (missing.length) {
        emit?.({ type: "activity", text: `swaps:${missing.length}` });
        const more = await callModel(apiKey, {
          model,
          temperature: 0.3,
          response_format: { type: "json_object" },
          messages: [
            { role: "system", content: system },
            { role: "user", content: swapsRequest(user, created, steps, missing) },
          ],
        }).catch(() => null);
        if (more) {
          usage.prompt_tokens += more.usage.prompt_tokens;
          usage.completion_tokens += more.usage.completion_tokens;
          // deno-lint-ignore no-explicit-any
          const alts = (parseLoosely(more.text) as any)?.alternatives ?? {};
          for (const id of missing) {
            // deno-lint-ignore no-explicit-any
            const fresh = (Array.isArray(alts?.[id]) ? alts[id] : []).filter((a: any) => a?.host && a?.screen1);
            // deno-lint-ignore no-explicit-any
            const slot = created.slots?.find((s: any) => s?.step === id);
            if (slot && fresh.length) slot.alternatives = [...altsOf(id), ...fresh].slice(0, SWAPS_PER_STEP);
          }
        }
      }
      // The plan and the clips go back with the session, so the page (and the
      // shapes test) can check the result against exactly what was asked.
      result = {
        data: partial ? keepOnly(data, only, withNotes) : data,
        plan: steps,
        flags,
        videos: found.map(({ url, title, channel, seconds }) => ({ url, title, channel, seconds })),
      };
      }
    } else if (mode === "more_items") {
      // A printed piece that came back with too few items: ask for just the missing ones, in the
      // same style as the ones it has (Clark, 11 Dec 2026: fix what is flagged so it matches the rules).
      model = QUICK_MODEL;
      const need = Math.max(1, Math.min(20, Number(body?.need) || 1));
      const have: string[] = (Array.isArray(body?.items) ? body.items : []).map((x: unknown) => clip(x, 400)).filter(Boolean).slice(0, 40);
      const reply = await callModel(apiKey, {
        model,
        temperature: 0.4,
        response_format: { type: "json_object" },
        messages: [{ role: "user", content: `A printed learner resource for a college session in Bradford, England needs ${need} more item${need === 1 ? "" : "s"}.
Topic: "${clip(body?.topic, 200)}". Learners: ${clip(body?.level, 80) || "college learners"}. Step: "${clip(body?.step_name, 120)}".
The piece is a ${clip(body?.piece, 80)} called "${clip(body?.title, 160)}".${body?.per ? ` ${clip(body.per, 120)}.` : ""}
Its ${have.length} existing item${have.length === 1 ? "" : "s"}:
${have.map((x, i) => `${i + 1}. ${x}`).join("\n")}

Write exactly ${need} NEW item${need === 1 ? "" : "s"} in the same style, length and format as the existing ones, about the same topic.
Do not repeat or reword an existing item. Keep any numbering OUT of the item text. Plain words, no labels like "Card 3:", no times, nothing that names a real local business.
Return ONLY JSON: {"items": ["...", ...]}` }],
      });
      usage = reply.usage;
      // deno-lint-ignore no-explicit-any
      const got = parseLoosely(reply.text) as any;
      const items = (Array.isArray(got?.items) ? got.items : []).map((x: unknown) => clip(x, 600)).filter(Boolean).slice(0, need);
      result = { items };
    } else if (mode === "check_photo") {
      // The cheapest picture model looks at a stock photo before it goes in a lesson.
      model = DESCRIBE_MODEL;
      const dataUrl = String(body?.dataUrl ?? "");
      const wanted = String(body?.wanted ?? "").slice(0, 300);
      // Several photos at once: one look picks the best of a search (or none),
      // instead of judging them one by one and keeping the first that scrapes
      // through (Clark, 11 Dec 2026: "rarely finding something fit for purpose";
      // a live build made 23 checks for 8 photos and still missed 2).
      const many = (Array.isArray(body?.dataUrls) ? body.dataUrls : [])
        .filter((u: unknown) => typeof u === "string" && u.startsWith("data:image/")).slice(0, 8) as string[];
      if (many.length >= 2) {
        const foundBy = clip(body?.found_by, 120);
        const reply = await callModel(apiKey, {
          model,
          temperature: 0,
          response_format: { type: "json_object" },
          messages: [{ role: "user", content: [
            { type: "text", text: `A lesson for learners in Bradford, England needs a photo of: "${wanted}".${foundBy && foundBy.toLowerCase() !== wanted.toLowerCase() ? ` These were found by searching for "${foundBy}".` : ""}
Here are ${many.length} stock photos, numbered in order. Choose the ONE a teacher would be happiest to put on
the slide: the one that most clearly shows the MAIN THING asked for (the place, the object or the
person at work). It does not have to show every word of the description, a mood or an exact
moment: a clear photo of the main thing is good enough. Prefer a clear, well-lit photo with one
subject over a cluttered one.
Never choose a photo if ANY of these is true:
- it has visible writing in a language other than English (signs, labels, a title);
- it shows a town, street, building, shop or home that is clearly not in the UK (non-Latin script,
  palm trees, tropical, mountains with chalets, or architecture plainly from another country);
- it is unsuitable for a college class.
If none of them shows the main thing, choose none.
Return ONLY JSON: {"pick": the number of the photo, or null, "reason": "a few words on why this one, or why none"}` },
            ...many.flatMap((u, i) => [{ type: "text", text: `Photo ${i + 1}:` }, { type: "image_url", image_url: { url: u } }]),
          ] }],
        });
        usage = reply.usage;
        // deno-lint-ignore no-explicit-any
        const chosen = parseLoosely(reply.text) as any;
        const n = Number(chosen?.pick);
        result = { pick: Number.isInteger(n) && n >= 1 && n <= many.length ? n - 1 : null, reason: String(chosen?.reason ?? "").slice(0, 160) };
      } else {
      if (!dataUrl.startsWith("data:image/")) return json({ ok: false, error: "No picture to check." }, 400);
      // Label the photo: the same look also finds where each label is, so the
      // game's numbered pins cost no extra call.
      const labels = (Array.isArray(body?.labels) ? body.labels : []).map((l: unknown) => clip(l, 40)).filter(Boolean).slice(0, 8);
      const where = labels.length
        ? `
Learners will label this photo. For each of these, in this order, give the point at its centre as
percentages of the photo's width (x, from the left) and height (y, from the top), or null if it is not
clearly visible: ${labels.map((l: string, i: number) => `${i + 1}. ${l}`).join("; ")}.
Add "points": [{"x": 0-100, "y": 0-100} or null, ...] to the JSON, one per label.`
        : "";
      const reply = await callModel(apiKey, {
        model,
        temperature: 0,
        response_format: { type: "json_object" },
        messages: [{ role: "user", content: [
          { type: "text", text: `A lesson for learners in Bradford, England needs a photo of: "${wanted}".
Look at this stock photo. It is good enough if it clearly shows the MAIN THING asked for (the place,
the object or the person at work): it does not have to show every word, a mood or an exact moment.
Reject it only if ANY of these is true:
- it does not show the main thing at all;
- it has visible writing in a language other than English (signs, labels, a title);
- it shows a town, street, building, shop or home that is clearly not in the UK (non-Latin script,
  palm trees, tropical, mountains with chalets, or architecture plainly from another country);
- it is unsuitable for a college class.
Otherwise accept it. Return ONLY JSON: {"ok": true or false, "reason": "a few words"}${where}` },
          { type: "image_url", image_url: { url: dataUrl } },
        ] }],
      });
      usage = reply.usage;
      // deno-lint-ignore no-explicit-any
      const parsed = parseLoosely(reply.text) as any;
      const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? Math.min(100, Math.max(0, v)) : null);
      const points = labels.length && Array.isArray(parsed?.points)
        ? labels.map((_: string, i: number) => {
          const p = parsed.points[i];
          const x = num(p?.x), y = num(p?.y);
          return x === null || y === null ? null : { x, y };
        })
        : undefined;
      result = { suitable: parsed?.ok !== false, reason: String(parsed?.reason ?? "").slice(0, 120), ...(points ? { points } : {}) };
      }
    } else if (mode === "review") {
      // A cheap second look at a built lesson; the page rebuilds once if it finds problems.
      const messages = cleanMessages(body?.messages);
      const transcript = messages.map((m) => `${m.role === "user" ? "TEACHER" : "ASSISTANT"}: ${m.content}`).join("\n\n");
      const lesson = JSON.stringify(body?.lesson ?? {}).slice(0, 60_000);
      const reply = await callModel(apiKey, {
        model: chosen ?? MODEL,
        temperature: 0.1,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: reviewSystemPrompt(typeof body?.brief === "string" ? body.brief.slice(0, 600) : "") },
          { role: "user", content: `THE CONVERSATION:\n\n${transcript}\n\nTHE BUILT LESSON (JSON):\n${lesson}\n\nCheck it now. Return only the JSON.` },
        ],
      });
      usage = reply.usage;
      // deno-lint-ignore no-explicit-any
      const parsed = parseLoosely(reply.text) as any;
      const problems = (Array.isArray(parsed?.problems) ? parsed.problems : [])
        .map((p: unknown) => String(p).trim()).filter(Boolean).slice(0, 8);
      result = { problems };
    } else {
      return json({ ok: false, error: `Unknown mode "${mode}".` }, 400);
    }

    await recordUsage(supabase, ip, { mode: usageMode, model, outcome: "ok", ...usage, ms: Date.now() - started, user_id: callerId }, EVENT);
    const today = await todayTotals(supabase);
    return json({ ok: true, ...result, usage: { ...usage, model }, today });
  } catch (err) {
    const message = err instanceof Error ? err.message : "unknown error";
    console.error("lesson-agent failed:", message);
    return json({ ok: false, error: message }, 500);
  }
}

/**
 * What "create" and "swaps" share: the request checked, the flags, the plan,
 * the clips (given by the page from "clips", or searched now) and the prompts.
 * Both build the plan the same way, so the swaps fit the session's steps.
 */
// deno-lint-ignore no-explicit-any
async function createSetup(body: any, emit?: (event: AgentEvent) => void) {
  const input = cleanCreateInput(body?.input);
  const shape = String(body?.shape ?? "") as ShapeId;
  const aims = (Array.isArray(body?.aims) ? body.aims : []).map((a: unknown) => clip(a, 200)).filter(Boolean).slice(0, 3);
  if (!input || !SHAPES[shape] || aims.length !== 3) return { error: "The topic, length, shape or aims are missing." };
  const given = body?.flags ?? {};
  const flags: TopicFlags = {
    sensitive: given.sensitive === true,
    safetyCritical: given.safety_critical === true,
    opinion: given.opinion === true,
    nothingToArgue: given.nothing_to_argue === true,
    conversation: given.conversation === true,
    assessment: ["exam", "practical", "mixed"].includes(given.assessment) ? given.assessment : undefined,
    printed: input.printed,
    lowReading: LOW_READING.test(input.level),
    esol: /esol/i.test(input.level),
    level: input.level,
    topicType: TOPIC_TYPES.includes(body?.topic_type) ? body.topic_type : undefined,
  };
  // The model only ever picks from real clips with transcripts: the ones the
  // page found early ("clips"), or one search now. None changes E1's menu.
  let found: FoundVideo[] = cleanClips(body?.clips);
  let videoNote = found.length ? "Clips found for this topic" : "Video search was not used for this session.";
  const query = clip(body?.video_search, 120);
  if (!Array.isArray(body?.clips) && body?.videos !== false && query) {
    emit?.({ type: "activity", text: `Looking for a clip: "${query}"` });
    // Two paid transcript reads at most per session (Clark, 8 Dec 2026).
    const searched = await findVideos(query, { want: 2, maxReads: 2, cache: transcriptCache() }).catch((e) => ({ videos: [] as FoundVideo[], note: `The search failed: ${e instanceof Error ? e.message : "unknown error"}` }));
    found = searched.videos;
    videoNote = searched.note;
    emit?.({ type: "activity", text: searched.note });
  }
  if (!found.length) flags.noVideo = true;
  const steps = planSession(shape, input.length as SessionLength, flags);
  const system = createSystemPrompt(shape, steps, flags);
  // The real setting and the common mistakes from the outline (rules 1 and 4).
  const setting = clip(body?.setting, 160);
  const mistakes = (Array.isArray(body?.mistakes) ? body.mistakes : []).map((m: unknown) => clip(m, 160)).filter(Boolean).slice(0, 3);
  const user = createUserMessage(
    input,
    aims,
    found.length ? videosForModel({ videos: found, note: videoNote }) : "None: no clip was found. E1 uses an activity that needs no clip, and there is no youtube anywhere.",
    setting,
    mistakes,
    // The setting's photo, found by the page while the kind of session was chosen.
    clip(body?.setting_photo, 60),
  );
  return { input, shape, flags, steps, system, user, found };
}

/** Clips the page sends back from "clips": YouTube addresses only, trimmed. */
// deno-lint-ignore no-explicit-any
function cleanClips(raw: any): FoundVideo[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .slice(0, 2)
    // deno-lint-ignore no-explicit-any
    .filter((v: any) => typeof v?.url === "string" && youTubeId(v.url))
    // deno-lint-ignore no-explicit-any
    .map((v: any) => ({
      url: String(v.url).slice(0, 300),
      title: clip(v.title, 200),
      channel: clip(v.channel, 120),
      seconds: Math.max(0, Math.min(25 * 60, Number(v.seconds) || 0)),
      transcript: clip(v.transcript, 9_000),
    }));
}

/** Ask for the swaps of some steps, given the session already written. */
// deno-lint-ignore no-explicit-any
function swapsRequest(user: string, session: any, steps: PlannedStep[], ids: string[], plan: SessionPlan | null = null, one = ""): string {
  if (one) {
    return `${user}

${session ? `You wrote this session:
${JSON.stringify(session).slice(0, 60_000)}` : "The slides of the session are written from THE PLAN; write this swap from the plan so it fits."}

Step ${ids[0]} needs exactly ONE alternative: the activity "${one}" from its menu:
${swapsForPrompt(steps, ids)}

Write that one alternative complete (activity "${one}", name, kind, host, screen1, screen2 identical to screen1, teacher_says, watch_for, and bring where the tutor shows something). It follows every rule above, in the same setting and with the same people. If it is a printed activity, add its entry to "printables" (step, activity, piece, title, per, items) with the right number of items. Return ONLY JSON: {"alternatives": {"${ids[0]}": [{...}]}, "printables": [...]}`;
  }
  const which = plan
    ? `These steps need exactly ${SWAPS_PER_STEP} "alternatives" each: the activities the plan names in [swaps], in that order:`
    : `These steps need exactly ${SWAPS_PER_STEP} "alternatives" each, chosen from their menus, different from the activity in the slot and from each other, and not an activity used in another slot:`;
  return `${user}

${session ? `You wrote this session:
${JSON.stringify(session).slice(0, 60_000)}` : "The slides of the session are being written from THE PLAN at the same time; write the swaps from the plan so they fit."}

${which}
${swapsForPrompt(steps, ids)}

Write the complete alternatives for only those steps (activity, name, kind, host, screen1, screen2 identical to screen1, teacher_says, watch_for, and bring where the tutor shows something). They follow every rule above, in the same setting and with the same people. For every printed activity among them, add its entry to "printables" (step, activity, piece, title, per, items) with the right number of items. Return ONLY JSON: {"alternatives": {"${ids[0]}": [{...}, {...}]}, "printables": [...]}`;
}
