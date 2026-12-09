// YouTube clips the agent finds for itself, with what is actually said in them.
//
// The rule (from how lessons are built by hand): a clip is only used if its
// transcript can be read, so the agent chooses the part to play, and its
// start and end, from the words rather than from the title. Search uses the
// YouTube Data API (YOUTUBE_API_KEY, already set for fetch-image).
// Transcripts come from a chain of services with free monthly allowances
// (transcripts.ts: Supadata, SocialKit, TranscriptAPI), only captions that exist
// on YouTube, never a generated guess; each one read is kept (video_transcripts)
// so a video is never paid for twice. YouTube blocks transcript requests from
// cloud servers, which is why services are used.

import { describeChain, keyFor, newChain, PROVIDERS, readTranscriptChain, TranscriptServiceRefused, type ChainState } from "./transcripts.ts";

/** Transcripts already read, so no video is paid for twice. A null transcript means "no captions". */
export type TranscriptCache = {
  get(id: string): Promise<{ transcript: string | null } | null>;
  set(id: string, transcript: string | null): Promise<void>;
};

export type FoundVideo = {
  url: string;
  title: string;
  channel: string;
  /** Length in seconds. */
  seconds: number;
  /** Timestamped transcript, trimmed for the model. */
  transcript: string;
};

const SEARCH_RESULTS = 6;
const READ_AT_MOST = 3;
const MIN_SECONDS = 30;
const MAX_SECONDS = 25 * 60;
const MAX_TRANSCRIPT_CHARS = 9_000;

/** "PT1H2M3S" to seconds. */
export function isoDurationSeconds(iso: string): number {
  const m = /^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/.exec(iso ?? "");
  if (!m) return 0;
  return (Number(m[1] ?? 0) * 60 + Number(m[2] ?? 0)) * 60 + Number(m[3] ?? 0);
}

export function clock(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = String(s % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${r}` : `${m}:${r}`;
}

/**
 * Caption segments joined into lines of about 20 seconds, each starting with
 * its time, so the model can pick a start and an end. Cut at a limit, saying so.
 */
export function formatTranscript(segments: { text: string; offset: number }[], maxChars = MAX_TRANSCRIPT_CHARS): string {
  const lines: string[] = [];
  let start = -1;
  let words: string[] = [];
  const flush = () => {
    if (words.length) lines.push(`[${clock(start / 1000)}] ${words.join(" ").replace(/\s+/g, " ").trim()}`);
    words = [];
  };
  for (const seg of segments) {
    const text = String(seg.text ?? "").replace(/\[(music|applause)\]/gi, "").trim();
    if (!text) continue;
    if (start < 0 || seg.offset - start >= 20_000) {
      flush();
      start = seg.offset;
    }
    words.push(text);
  }
  flush();
  let out = "";
  for (const line of lines) {
    if (out.length + line.length > maxChars) return `${out}[transcript continues; only the first part is shown]`;
    out += line + "\n";
  }
  return out.trim();
}

async function youtube(path: string, params: Record<string, string>, key: string) {
  const res = await fetch(`https://www.googleapis.com/youtube/v3/${path}?${new URLSearchParams({ ...params, key })}`);
  if (!res.ok) throw new Error(`YouTube search failed (${res.status})`);
  return await res.json();
}

/** The keys saved for each transcript service (null: none saved). */
function transcriptKeys(): Record<string, string | null> {
  return Object.fromEntries(PROVIDERS.map((p) => [p.name, keyFor(p, Deno.env)]));
}

async function readTranscript(url: string, keys: Record<string, string | null>, state: ChainState): Promise<string | null> {
  const segments = await readTranscriptChain(url, { keys, state });
  if (!segments) return null;
  const text = formatTranscript(segments);
  return text.length > 80 ? text : null;
}

/**
 * Search, then read transcripts until enough clips are found. Videos without
 * a readable transcript are left out, and the note says how many.
 */
export function youTubeId(url: string): string | null {
  return /(?:youtube\.com\/(?:watch\?(?:[^#\s]*&)?v=|shorts\/|embed\/)|youtu\.be\/)([\w-]{11})/.exec(url)?.[1] ?? null;
}

/**
 * A clip the teacher gave: its title, length and transcript, read directly
 * (no search). Null when it has no readable captions.
 */
export async function readGivenVideo(url: string, cache?: TranscriptCache): Promise<FoundVideo | null> {
  const id = youTubeId(url);
  const ytKey = Deno.env.get("YOUTUBE_API_KEY");
  const keys = transcriptKeys();
  if (!id || !ytKey || !Object.values(keys).some(Boolean)) return null;
  const watch = `https://www.youtube.com/watch?v=${id}`;
  const cached = await cache?.get(id).catch(() => null);
  const [details, transcript] = await Promise.all([
    youtube("videos", { part: "snippet,contentDetails", id }, ytKey).catch(() => null),
    cached
      ? Promise.resolve(cached.transcript)
      : readTranscript(watch, keys, newChain()).then(async (t) => {
        await cache?.set(id, t).catch(() => {});
        return t;
      }).catch(() => null),
  ]);
  if (!transcript) return null;
  const v = details?.items?.[0];
  return {
    url,
    title: v?.snippet?.title ?? "YouTube clip",
    channel: v?.snippet?.channelTitle ?? "",
    seconds: isoDurationSeconds(v?.contentDetails?.duration ?? ""),
    transcript,
  };
}

// Channels whose clips are usually accurate and suitable for a UK classroom.
const TRUSTED = /\b(bbc|nhs|hse|gov\.?uk|ted-?ed|open university|khan academy|nspcc|st john ambulance|red cross|citb|city ?& ?guilds|pearson|bitesize)\b/i;

type Candidate = { url: string; title: string; channel: string; seconds: number; captioned: boolean; views: number };

/**
 * Which videos are worth paying to read first: ones with proper captions,
 * from a trusted channel, watched widely, and short enough to use. Every
 * transcript read costs a credit with a service, so the likely ones go first.
 */
export function rankCandidates<T extends Candidate>(list: T[]): T[] {
  const score = (v: Candidate) =>
    (v.captioned ? 3 : 0) +
    (TRUSTED.test(v.channel) ? 2 : 0) +
    Math.min(3, Math.log10(Math.max(1, v.views)) / 2) +
    (v.seconds >= 60 && v.seconds <= 8 * 60 ? 1 : 0);
  return [...list].sort((a, b) => score(b) - score(a));
}

/**
 * Search, then read transcripts of the most likely videos until enough clips
 * are found or the read budget is spent. Videos without a readable transcript
 * are left out, and the note says how many.
 *   want      clips to find (default 3)
 *   maxReads  transcripts to pay for at most (default want + 1)
 */
export async function findVideos(
  query: string,
  opts: { want?: number; maxReads?: number; cache?: TranscriptCache } = {},
): Promise<{ videos: FoundVideo[]; note: string }> {
  const want = opts.want ?? READ_AT_MOST;
  const maxReads = opts.maxReads ?? want + 1;
  const ytKey = Deno.env.get("YOUTUBE_API_KEY");
  if (!ytKey) return { videos: [], note: "Video search is not set up (YOUTUBE_API_KEY is missing)." };
  const keys = transcriptKeys();
  if (!Object.values(keys).some(Boolean)) {
    return { videos: [], note: describeChain(newChain(), keys) };
  }
  const chain = newChain();

  const search = await youtube("search", {
    part: "snippet",
    q: query,
    type: "video",
    maxResults: String(SEARCH_RESULTS),
    videoEmbeddable: "true",
    safeSearch: "strict",
    relevanceLanguage: "en",
    regionCode: "GB",
  }, ytKey);
  const ids: string[] = (search.items ?? []).map((i: { id?: { videoId?: string } }) => i.id?.videoId).filter(Boolean);
  if (!ids.length) return { videos: [], note: `Nothing found on YouTube for "${query}".` };

  // Details and statistics cost no Supadata credit (YouTube quota only).
  const details = await youtube("videos", { part: "snippet,contentDetails,statistics", id: ids.join(",") }, ytKey);
  const candidates = rankCandidates(
    (details.items ?? [])
      .map((v: {
        id: string;
        snippet?: { title?: string; channelTitle?: string };
        contentDetails?: { duration?: string; caption?: string };
        statistics?: { viewCount?: string };
      }): Candidate => ({
        url: `https://www.youtube.com/watch?v=${v.id}`,
        title: v.snippet?.title ?? "",
        channel: v.snippet?.channelTitle ?? "",
        seconds: isoDurationSeconds(v.contentDetails?.duration ?? ""),
        captioned: v.contentDetails?.caption === "true",
        views: Number(v.statistics?.viewCount) || 0,
      }))
      .filter((v: Candidate) => v.seconds >= MIN_SECONDS && v.seconds <= MAX_SECONDS),
  );

  const videos: FoundVideo[] = [];
  let unreadable = 0;
  let reads = 0;
  let saved = 0;
  for (const v of candidates) {
    if (videos.length >= want) break;
    const id = youTubeId(v.url) ?? "";
    // A transcript already read costs nothing and does not count against the budget.
    const cached = id ? await opts.cache?.get(id).catch(() => null) : null;
    let transcript: string | null = null;
    if (cached) {
      transcript = cached.transcript;
      saved++;
    } else {
      if (reads >= maxReads) break;
      reads++;
      try {
        transcript = await readTranscript(v.url, keys, chain);
        if (id) await opts.cache?.set(id, transcript).catch(() => {});
      } catch (e) {
        if (e instanceof TranscriptServiceRefused) return { videos, note: describeChain(chain, keys) };
      }
    }
    const { url, title, channel, seconds } = v;
    if (transcript) videos.push({ url, title, channel, seconds, transcript });
    else unreadable++;
  }
  const note = `Searched YouTube for "${query}": read ${videos.length} transcript${videos.length === 1 ? "" : "s"}` +
    (chain.used.length ? ` (${[...new Set(chain.used)].join(", ")})` : "") +
    (saved ? `, ${saved} already saved` : "") +
    (unreadable ? `, left out ${unreadable} video${unreadable === 1 ? "" : "s"} with no captions` : "");
  return { videos, note };
}

/** What the model sees for each clip. */
export function videosForModel(found: { videos: FoundVideo[]; note: string }): string {
  if (!found.videos.length) return `${found.note}. No clips to suggest from this search.`;
  return `${found.note}.\n\n` + found.videos.map((v, i) =>
    `VIDEO ${i + 1}: ${v.title}\nchannel: ${v.channel} · length ${clock(v.seconds)}\nurl: ${v.url}\ntranscript:\n${v.transcript}`
  ).join("\n\n");
}
