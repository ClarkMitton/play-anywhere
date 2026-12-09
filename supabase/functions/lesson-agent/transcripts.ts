// Where a YouTube clip's transcript comes from (Clark, 9 Dec 2026: "we need
// transcript or it's not relevant"; Supadata's free credit ran out, so three
// services with free monthly allowances are tried in turn).
//
//   1. Supadata       100 a month free, 1 request a second   (SUPADATA_API_KEY)
//   2. SocialKit      20 a month free, 40 a minute           (SOCIALKIT_API_KEY)
//   3. TranscriptAPI  100 free to try, one time              (TRANSCRIPTAPI_KEY)
//
// A service that refuses the account (credit used up, bad key, rate limited)
// is skipped for the rest of that request and the next is tried. A video one
// service says has no captions is not asked about again: they all read the same
// YouTube captions, so asking the others would only spend credit.
//
// Plain functions with the fetch function passed in, so the three reply shapes
// are tested without calling any service (videos.test.mjs).

/** One caption line: its words and its start in milliseconds. */
export type Segment = { text: string; offset: number };

/** The service refused the account (not the video): out of credit, a bad key, or too fast. */
export class TranscriptServiceRefused extends Error {
  constructor(public provider: string, message: string) {
    super(message);
  }
}

export type Fetcher = (url: string, init?: RequestInit) => Promise<Response>;

export type Provider = {
  name: string;
  /** Settings the key may be saved under: the first is the expected one. */
  keyNames: string[];
  read: (url: string, key: string, f: Fetcher, sleep: (ms: number) => Promise<void>) => Promise<Segment[] | null>;
};

const refusing = [401, 402, 403, 429];

/** Supadata: captions that exist on YouTube only ("native"), start in milliseconds. */
export function parseSupadata(json: unknown): Segment[] | null {
  // deno-lint-ignore no-explicit-any
  const content = (json as any)?.content;
  if (!Array.isArray(content) || !content.length) return null;
  return content.map((c: { text?: string; offset?: number }) => ({ text: String(c.text ?? ""), offset: Number(c.offset) || 0 }));
}

/** SocialKit: data.transcriptSegments, start in seconds. */
export function parseSocialKit(json: unknown): Segment[] | null {
  // deno-lint-ignore no-explicit-any
  const segs = (json as any)?.data?.transcriptSegments;
  if (!Array.isArray(segs) || !segs.length) return null;
  return segs.map((c: { text?: string; start?: number }) => ({ text: String(c.text ?? ""), offset: Math.round((Number(c.start) || 0) * 1000) }));
}

/** TranscriptAPI: transcript, start in seconds. */
export function parseTranscriptApi(json: unknown): Segment[] | null {
  // deno-lint-ignore no-explicit-any
  const segs = (json as any)?.transcript;
  if (!Array.isArray(segs) || !segs.length) return null;
  return segs.map((c: { text?: string; start?: number }) => ({ text: String(c.text ?? ""), offset: Math.round((Number(c.start) || 0) * 1000) }));
}

export const PROVIDERS: Provider[] = [
  {
    name: "Supadata",
    keyNames: ["SUPADATA_API_KEY"],
    async read(url, key, f, sleep) {
      const ask = () =>
        f(`https://api.supadata.ai/v1/transcript?${new URLSearchParams({ url, lang: "en", text: "false", mode: "native" })}`, {
          headers: { "x-api-key": key },
        });
      let res = await ask();
      // A 429 with an upgrade address means the month's credit is gone; without
      // one it is only the 1 a second limit, so wait a moment and ask once more.
      if (res.status === 429) {
        const body = await res.json().catch(() => ({}));
        if (!body?.upgradeUrl) {
          await sleep(1300);
          res = await ask();
        }
      }
      if (refusing.includes(res.status)) throw new TranscriptServiceRefused("Supadata", `answered ${res.status}`);
      if (res.status !== 200) return null; // 206: no captions; 202: a long job; 404: private or removed
      return parseSupadata(await res.json());
    },
  },
  {
    name: "SocialKit",
    keyNames: ["SOCIALKIT_API_KEY"],
    async read(url, key, f) {
      const res = await f(`https://api.socialkit.dev/youtube/transcript?${new URLSearchParams({ access_key: key, url })}`);
      if (refusing.includes(res.status)) throw new TranscriptServiceRefused("SocialKit", `answered ${res.status}`);
      if (res.status !== 200) return null; // 404 no_transcript, or a live stream not ready
      return parseSocialKit(await res.json());
    },
  },
  {
    name: "TranscriptAPI",
    keyNames: ["TRANSCRIPTAPI_KEY", "TRANSCRIPTAPI_API_KEY"],
    async read(url, key, f) {
      const res = await f(`https://transcriptapi.com/api/v2/youtube/transcript?${new URLSearchParams({ video_url: url, format: "json", include_timestamp: "true" })}`, {
        headers: { Authorization: `Bearer ${key}` },
      });
      if (refusing.includes(res.status)) throw new TranscriptServiceRefused("TranscriptAPI", `answered ${res.status}`);
      if (res.status !== 200) return null; // 404 no_captions
      return parseTranscriptApi(await res.json());
    },
  },
];

/**
 * The key for a service: its expected setting name, else any setting whose
 * name mentions the service (secrets added through a chat are easily saved as
 * "SOCIALKIT_KEY" or "Socialkit API Key").
 */
export function keyFor(p: Provider, env: { get: (n: string) => string | undefined; toObject?: () => Record<string, string> }): string | null {
  for (const n of p.keyNames) {
    const v = env.get(n);
    if (v?.trim()) return v.trim();
  }
  try {
    const word = new RegExp(p.name.replace(/\s+/g, ""), "i");
    for (const [name, value] of Object.entries(env.toObject?.() ?? {})) {
      if (word.test(name.replace(/[^a-z]/gi, "")) && value.trim()) return value.trim();
    }
  } catch {
    // reading every setting is not allowed here; the expected names still work
  }
  return null;
}

/** What one request has learned: which services refused, and why, so the next video does not ask them. */
export type ChainState = { refused: Map<string, string>; used: string[] };

export const newChain = (): ChainState => ({ refused: new Map(), used: [] });

/**
 * Read one video's transcript from the first service that will. Returns the
 * segments, or null when the video has no captions. Throws
 * TranscriptServiceRefused only when every service that has a key refused (or
 * none has a key).
 */
export async function readTranscriptChain(
  url: string,
  opts: {
    keys: Record<string, string | null>;
    state: ChainState;
    f?: Fetcher;
    sleep?: (ms: number) => Promise<void>;
    providers?: Provider[];
  },
): Promise<Segment[] | null> {
  const f = opts.f ?? ((u, i) => fetch(u, i));
  const sleep = opts.sleep ?? ((ms) => new Promise<void>((r) => setTimeout(r, ms)));
  let tried = 0;
  for (const p of opts.providers ?? PROVIDERS) {
    const key = opts.keys[p.name];
    if (!key || opts.state.refused.has(p.name)) continue;
    tried++;
    try {
      const segments = await p.read(url, key, f, sleep);
      opts.state.used.push(p.name);
      return segments;
    } catch (e) {
      if (!(e instanceof TranscriptServiceRefused)) throw e;
      opts.state.refused.set(p.name, e.message);
    }
  }
  if (!tried) throw new TranscriptServiceRefused("none", describeChain(opts.state, opts.keys));
  throw new TranscriptServiceRefused("all", describeChain(opts.state, opts.keys));
}

/** Plain words on where each service stands, for the note shown under the title. */
export function describeChain(state: ChainState, keys: Record<string, string | null>): string {
  const parts = PROVIDERS.map((p) =>
    !keys[p.name]
      ? `${p.name}: no key saved`
      : state.refused.has(p.name)
      ? `${p.name}: refused (${state.refused.get(p.name)}), most likely out of credit for the month`
      : `${p.name}: ok`
  );
  return `Transcripts: ${parts.join("; ")}. No clip can be checked without a transcript, so none is suggested.`;
}
