// ─────────────────────────────────────────────────────────────
// fetch-image
//
// Fills one image placeholder, either from stock photography or by generating
// one, and stores the result in the lesson-media bucket. Returning a bucket URL
// matters: isAllowedImageUrl() in sessionRepair.ts trusts images only from that
// bucket, so anything arriving this way passes validation while a model-invented
// url still cannot.
//
// Two sources:
//   "stock"  Real photographs. Preferred for anything that must look like a
//            real workplace, because a generated image can quietly depict
//            unsafe practice as correct.
//   "ai"     Image generation through the Lovable AI Gateway. Better for staged
//            scenarios and diagrams stock does not have, and steerable for
//            representation.
//
// Stock photos come from three free libraries, each used only when it can be:
//   Pexels     PEXELS_API_KEY (no credit needed on the slide)
//   Pixabay    PIXABAY_API_KEY (no credit needed; its terms ask for a copy to be
//              kept rather than linking to theirs, which is what we do)
//   Openverse  no key needed; OPENVERSE_CLIENT_ID and OPENVERSE_CLIENT_SECRET
//              raise the daily allowance. Creative Commons pictures, so each one
//              comes back with a credit line that the slide shows.
//
// Two steps, so nothing is downloaded until it is chosen:
//   { mode: "search", query, orientation }  descriptions and thumbnails from
//                                           every library that is set up
//   { mode: "pick", source, id }            looks the photo up again by its id
//                                           (never a url from the browser),
//                                           stores it and returns url + credit
// The old { source: "stock", skip } call still works (Pexels only).
// ─────────────────────────────────────────────────────────────

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { preflight, json } from "../_shared/cors.ts";
import { requireAdmin, requireStaff } from "../_shared/requireAdmin.ts";
import { aiSwitchedOff, getClientIp, isAllowedOrigin, isRateLimited } from "../_shared/rateLimit.ts";

// Model id for image generation on the Lovable gateway. Overridable by env so a
// rename does not need a code change.
const IMAGE_MODEL = Deno.env.get("LOVABLE_IMAGE_MODEL") ??
  "google/gemini-2.5-flash-image-preview";

const BUCKET = "lesson-media";

function badRequest(message: string) {
  return json({ ok: false, error: message }, 400);
}

/**
 * Finds a real, embeddable YouTube video.
 *
 * Asking a language model for a video url does not work: it produces plausible
 * ids for videos that do not exist, which is why every generated lesson so far
 * has ended up with a placeholder instead of a clip. Searching the actual index
 * is the only way to get a url that resolves.
 */
async function findVideo(query: string): Promise<{ url: string; title: string }> {
  const key = Deno.env.get("YOUTUBE_API_KEY");
  if (!key) {
    throw new Error(
      "Video search is not configured. Add YOUTUBE_API_KEY, or paste a video link into the slot yourself.",
    );
  }

  const params = new URLSearchParams({
    key,
    q: query,
    part: "snippet",
    type: "video",
    maxResults: "1",
    // Only videos that can actually play inside the room's iframe.
    videoEmbeddable: "true",
    safeSearch: "strict",
    relevanceLanguage: "en",
    regionCode: "GB",
  });

  const res = await fetch(`https://www.googleapis.com/youtube/v3/search?${params}`);
  if (!res.ok) {
    const detail = (await res.text()).slice(0, 200);
    throw new Error(`YouTube search failed (${res.status}). ${detail}`);
  }

  const data = await res.json();
  const item = data?.items?.[0];
  const id = item?.id?.videoId;
  if (!id) throw new Error(`No embeddable video found for "${query}". Try different wording.`);

  return {
    url: `https://www.youtube.com/watch?v=${id}`,
    title: String(item?.snippet?.title ?? query),
  };
}

async function fromPexels(query: string, skip = 0): Promise<{ bytes: Uint8Array; contentType: string }> {
  const key = Deno.env.get("PEXELS_API_KEY");
  if (!key) {
    throw new Error(
      "Stock photo search is not configured. Add PEXELS_API_KEY, or switch the lesson to generated images.",
    );
  }

  // skip lets a caller ask for the 2nd, 3rd... result when an earlier one did not suit.
  const url =
    `https://api.pexels.com/v1/search?query=${encodeURIComponent(query)}&per_page=${skip + 1}&orientation=landscape`;
  const res = await fetch(url, { headers: { Authorization: key } });
  if (!res.ok) throw new Error(`Pexels search failed (${res.status}).`);

  const data = await res.json();
  const photo = data?.photos?.[skip];
  const src = photo?.src?.large2x ?? photo?.src?.large ?? photo?.src?.original;
  if (!src) throw new Error(`No stock photo found for "${query}". Try different wording.`);

  const img = await fetch(src);
  if (!img.ok) throw new Error("Could not download the stock photo.");
  return {
    bytes: new Uint8Array(await img.arrayBuffer()),
    contentType: img.headers.get("content-type") ?? "image/jpeg",
  };
}

async function fromModel(prompt: string): Promise<{ bytes: Uint8Array; contentType: string }> {
  const apiKey = Deno.env.get("LOVABLE_API_KEY");
  if (!apiKey) throw new Error("LOVABLE_API_KEY is not set, so images cannot be generated.");

  const res = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: IMAGE_MODEL,
      modalities: ["image", "text"],
      messages: [{ role: "user", content: prompt }],
    }),
  });

  if (!res.ok) {
    const detail = (await res.text()).slice(0, 300);
    throw new Error(`Image generation failed (${res.status}). ${detail}`);
  }

  const payload = await res.json();
  // Gateways differ on where the image lands, so accept the common shapes
  // rather than failing on a field name.
  const message = payload?.choices?.[0]?.message;
  const candidate: string | undefined =
    message?.images?.[0]?.image_url?.url ??
    message?.images?.[0]?.url ??
    payload?.data?.[0]?.b64_json ??
    payload?.data?.[0]?.url;

  if (typeof candidate !== "string" || !candidate) {
    throw new Error(
      "The image model returned no image. The model id may be wrong for this project; set LOVABLE_IMAGE_MODEL.",
    );
  }

  if (candidate.startsWith("data:")) {
    const [header, b64] = candidate.split(",", 2);
    const contentType = header.match(/data:([^;]+)/)?.[1] ?? "image/png";
    return { bytes: Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)), contentType };
  }
  if (candidate.startsWith("http")) {
    const img = await fetch(candidate);
    if (!img.ok) throw new Error("Could not download the generated image.");
    return {
      bytes: new Uint8Array(await img.arrayBuffer()),
      contentType: img.headers.get("content-type") ?? "image/png",
    };
  }
  // Bare base64
  return {
    bytes: Uint8Array.from(atob(candidate), (c) => c.charCodeAt(0)),
    contentType: "image/png",
  };
}

// ── Three stock libraries ────────────────────────────────────

type Orientation = "landscape" | "portrait";
type Candidate = {
  source: "pexels" | "pixabay" | "openverse" | "met" | "cleveland";
  id: string;
  thumb: string;
  /** What the photo shows, in words: the library's description, tags or title. */
  alt: string;
  width: number;
  height: number;
  /** Shown on the slide. Only Openverse pictures need one. */
  credit?: string;
};

// The biggest file we will keep. Lesson pictures are shown at most 1920 px wide.
const MAX_BYTES = 8 * 1024 * 1024;
// A stock photo is kept only at a sensible size (Clark, 8 Dec 2026: compress
// pictures). Pexels serves about 1880 px and Pixabay 1280 px, both compressed,
// well under this; Openverse serves the original, so a huge one is refused and
// the page tries the next photo. Openverse results wider than this are not offered.
const STOCK_MAX_BYTES = 1.5 * 1024 * 1024;
const OPENVERSE_MAX_WIDTH = 3200;

async function pexelsSearch(query: string, orientation: Orientation): Promise<Candidate[]> {
  const key = Deno.env.get("PEXELS_API_KEY");
  if (!key) return [];
  const url = `https://api.pexels.com/v1/search?query=${encodeURIComponent(query)}&per_page=20&orientation=${orientation}`;
  const res = await fetch(url, { headers: { Authorization: key } });
  if (!res.ok) throw new Error(`Pexels search failed (${res.status}).`);
  const data = await res.json();
  return (data?.photos ?? []).map((p: Record<string, any>) => ({
    source: "pexels", id: String(p.id), thumb: p.src?.medium ?? p.src?.small, alt: String(p.alt ?? ""),
    width: Number(p.width) || 0, height: Number(p.height) || 0,
  }));
}

async function pexelsFile(id: string): Promise<{ url: string; credit?: string }> {
  const key = Deno.env.get("PEXELS_API_KEY");
  if (!key) throw new Error("Pexels is not set up (PEXELS_API_KEY).");
  const res = await fetch(`https://api.pexels.com/v1/photos/${encodeURIComponent(id)}`, { headers: { Authorization: key } });
  if (!res.ok) throw new Error(`That Pexels photo could not be found (${res.status}).`);
  const p = await res.json();
  return { url: p?.src?.large2x ?? p?.src?.large ?? p?.src?.original };
}

async function pixabaySearch(query: string, orientation: Orientation): Promise<Candidate[]> {
  const key = Deno.env.get("PIXABAY_API_KEY");
  if (!key) return [];
  const o = orientation === "portrait" ? "vertical" : "horizontal";
  const url = `https://pixabay.com/api/?key=${encodeURIComponent(key)}&q=${encodeURIComponent(query.slice(0, 100))}&image_type=photo&orientation=${o}&safesearch=true&per_page=20&lang=en`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Pixabay search failed (${res.status}).`);
  const data = await res.json();
  return (data?.hits ?? []).map((h: Record<string, any>) => ({
    source: "pixabay", id: String(h.id), thumb: h.webformatURL ?? h.previewURL, alt: String(h.tags ?? ""),
    width: Number(h.imageWidth) || 0, height: Number(h.imageHeight) || 0,
  }));
}

async function pixabayFile(id: string): Promise<{ url: string; credit?: string }> {
  const key = Deno.env.get("PIXABAY_API_KEY");
  if (!key) throw new Error("Pixabay is not set up (PIXABAY_API_KEY).");
  const res = await fetch(`https://pixabay.com/api/?key=${encodeURIComponent(key)}&id=${encodeURIComponent(id)}`);
  if (!res.ok) throw new Error(`That Pixabay photo could not be found (${res.status}).`);
  const h = (await res.json())?.hits?.[0];
  if (!h) throw new Error("That Pixabay photo could not be found.");
  return { url: h.largeImageURL ?? h.webformatURL };
}

// Openverse gives a token for a registered app; without one it still answers,
// with a smaller daily allowance. The token is kept while this function stays warm.
let openverseToken: { token: string; until: number } | null = null;
async function openverseHeaders(): Promise<Record<string, string>> {
  const id = Deno.env.get("OPENVERSE_CLIENT_ID"), secret = Deno.env.get("OPENVERSE_CLIENT_SECRET");
  if (!id || !secret) return {};
  if (openverseToken && openverseToken.until > Date.now()) return { Authorization: `Bearer ${openverseToken.token}` };
  try {
    const res = await fetch("https://api.openverse.org/v1/auth_tokens/token/", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ grant_type: "client_credentials", client_id: id, client_secret: secret }),
    });
    if (!res.ok) return {};
    const t = await res.json();
    openverseToken = { token: t.access_token, until: Date.now() + (Number(t.expires_in) || 3600) * 900 };
    return { Authorization: `Bearer ${openverseToken.token}` };
  } catch {
    return {};
  }
}

// Only licences that allow cropping and use in teaching without asking:
// public domain, CC0, CC BY and CC BY-SA. No "no derivatives" or "non-commercial".
const OPENVERSE_LICENCES = "cc0,pdm,by,by-sa";

function openverseCredit(r: Record<string, any>): string {
  const who = String(r.creator ?? "").trim() || "Unknown";
  const lic = String(r.license ?? "").toLowerCase();
  const name = lic === "cc0" ? "CC0" : lic === "pdm" ? "Public domain" : `CC ${lic.toUpperCase()}${r.license_version ? ` ${r.license_version}` : ""}`;
  return `Photo: ${who.slice(0, 80)}, ${name}, via Openverse`;
}

async function openverseSearch(query: string, orientation: Orientation): Promise<Candidate[]> {
  const aspect = orientation === "portrait" ? "tall" : "wide";
  const url = `https://api.openverse.org/v1/images/?q=${encodeURIComponent(query)}&license=${OPENVERSE_LICENCES}&category=photograph&aspect_ratio=${aspect}&mature=false&page_size=20`;
  const res = await fetch(url, { headers: await openverseHeaders() });
  if (res.status === 429) return []; // Over today's allowance: the other libraries still answer.
  if (!res.ok) throw new Error(`Openverse search failed (${res.status}).`);
  const data = await res.json();
  return (data?.results ?? [])
    .filter((r: Record<string, any>) => !(Number(r.width) > OPENVERSE_MAX_WIDTH))
    .map((r: Record<string, any>) => ({
      source: "openverse", id: String(r.id), thumb: r.thumbnail ?? r.url, alt: String(r.title ?? ""),
      width: Number(r.width) || 0, height: Number(r.height) || 0, credit: openverseCredit(r),
    }));
}

async function openverseFile(id: string): Promise<{ url: string; credit?: string }> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw new Error("Not an Openverse picture.");
  const res = await fetch(`https://api.openverse.org/v1/images/${id}/`, { headers: await openverseHeaders() });
  if (!res.ok) throw new Error(`That Openverse picture could not be found (${res.status}).`);
  const r = await res.json();
  if (!OPENVERSE_LICENCES.split(",").includes(String(r.license ?? "").toLowerCase()))
    throw new Error("That picture's licence does not allow it to be used here.");
  return { url: r.url, credit: openverseCredit(r) };
}

// ── Two museums' open-access collections (public domain, no key) ──
// For objects and history (Anglo-Saxons, 8 Dec 2026: the stock libraries had
// nothing; the Met had 21 Anglo-Saxon objects and Cleveland 7). Only objects:
// paintings, prints, drawings, photographs and sculpture are left out, which
// keeps the results on the thing itself and keeps nudes off college screens.
// Their picture servers refuse the browser, so "peek" below passes a small
// copy through for the photo check.
const ART_FORMS = /\b(paint|print|drawing|photograph|sculpt|statue|nude|figure|etching|engraving|lithograph|woodcut|watercolou?r|portrait)/i;

async function metSearch(query: string): Promise<Candidate[]> {
  const res = await fetch(`https://collectionapi.metmuseum.org/public/collection/v1.1/search?hasImages=true&q=${encodeURIComponent(query)}&limit=15&offset=0`);
  if (!res.ok) throw new Error(`The Met search failed (${res.status}).`);
  const ids: number[] = ((await res.json())?.objectIDs ?? []).slice(0, 12);
  const objects = await Promise.allSettled(ids.map((id) => metObject(String(id))));
  return objects
    .flatMap((o) => (o.status === "fulfilled" && o.value ? [o.value] : []))
    .filter((o) => o.isPublicDomain && o.primaryImageSmall && !ART_FORMS.test(`${o.objectName} ${o.classification}`))
    .map((o) => ({
      source: "met" as const, id: String(o.objectID), thumb: o.primaryImageSmall,
      alt: [o.title, o.objectName, o.culture, o.period].filter(Boolean).join(". "), width: 0, height: 0,
    }));
}

// deno-lint-ignore no-explicit-any
async function metObject(id: string): Promise<any> {
  if (!/^\d{1,9}$/.test(id)) throw new Error("Not a Met object.");
  const res = await fetch(`https://collectionapi.metmuseum.org/public/collection/v1/objects/${id}`);
  if (!res.ok) throw new Error(`That Met object could not be found (${res.status}).`);
  return await res.json();
}

async function metFile(id: string): Promise<{ url: string; credit?: string }> {
  const o = await metObject(id);
  if (!o?.isPublicDomain || !o?.primaryImageSmall) throw new Error("That Met picture is not free to use.");
  return { url: o.primaryImageSmall };
}

async function clevelandSearch(query: string): Promise<Candidate[]> {
  const res = await fetch(`https://openaccess-api.clevelandart.org/api/artworks/?q=${encodeURIComponent(query)}&cc0=1&has_image=1&limit=15`);
  if (!res.ok) throw new Error(`The Cleveland Museum search failed (${res.status}).`);
  // deno-lint-ignore no-explicit-any
  return ((await res.json())?.data ?? []).filter((a: any) => a?.images?.web?.url && !ART_FORMS.test(String(a.type ?? ""))).map((a: any) => ({
    source: "cleveland" as const, id: String(a.id), thumb: a.images.web.url,
    alt: [a.title, a.type, ...(Array.isArray(a.culture) ? a.culture.slice(0, 1) : [])].filter(Boolean).join(". "),
    width: Number(a.images.web.width) || 0, height: Number(a.images.web.height) || 0,
  }));
}

async function clevelandFile(id: string): Promise<{ url: string; credit?: string }> {
  if (!/^\d{1,9}$/.test(id)) throw new Error("Not a Cleveland object.");
  const res = await fetch(`https://openaccess-api.clevelandart.org/api/artworks/${id}`);
  if (!res.ok) throw new Error(`That Cleveland object could not be found (${res.status}).`);
  const a = (await res.json())?.data;
  if (a?.share_license_status !== "CC0" || !a?.images?.web?.url) throw new Error("That Cleveland picture is not free to use.");
  return { url: a.images.web.url };
}

/** The file for a photo, looked up again by its library and id (never an address from the browser). */
function fileFor(src: string, id: string) {
  return src === "pexels" ? pexelsFile(id)
    : src === "pixabay" ? pixabayFile(id)
    : src === "openverse" ? openverseFile(id)
    : src === "met" ? metFile(id)
    : src === "cleveland" ? clevelandFile(id)
    : null;
}

/** Every library that is set up, side by side. One failing does not stop the others. */
async function searchAll(query: string, orientation: Orientation, museums = false) {
  const runs = await Promise.allSettled([
    pexelsSearch(query, orientation),
    pixabaySearch(query, orientation),
    openverseSearch(query, orientation),
    ...(museums ? [metSearch(query), clevelandSearch(query)] : []),
  ]);
  const candidates = runs.flatMap((r) => (r.status === "fulfilled" ? r.value : [])).filter((c) => c.thumb);
  const errors = runs.flatMap((r) => (r.status === "rejected" ? [String((r.reason as Error)?.message ?? r.reason)] : []));
  return {
    candidates,
    errors,
    libraries: { pexels: !!Deno.env.get("PEXELS_API_KEY"), pixabay: !!Deno.env.get("PIXABAY_API_KEY"), openverse: true, met: museums, cleveland: museums },
  };
}

async function download(url: string): Promise<{ bytes: Uint8Array; contentType: string }> {
  if (!/^https:\/\//.test(url)) throw new Error("That picture has no safe address.");
  const img = await fetch(url);
  if (!img.ok) throw new Error("Could not download the photo.");
  const contentType = img.headers.get("content-type") ?? "image/jpeg";
  if (!/^image\/(jpeg|png|webp)/.test(contentType)) throw new Error("That file is not a photo we can use.");
  const bytes = new Uint8Array(await img.arrayBuffer());
  if (bytes.byteLength > MAX_BYTES) throw new Error("That photo is too big to use. Pick another.");
  return { bytes, contentType };
}

async function store(bytes: Uint8Array, contentType: string): Promise<string> {
  const supabase = createClient(Deno.env.get("SUPABASE_URL") ?? "", Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "");
  const ext = contentType.includes("png") ? "png" : contentType.includes("webp") ? "webp" : "jpg";
  // Not under lessons/<id>/ because the lesson does not exist yet at review time.
  const path = `generated/${new Date().toISOString().slice(0, 7)}/${crypto.randomUUID()}.${ext}`;
  const { error: uploadError } = await supabase.storage
    .from(BUCKET)
    // A year: every picture gets a new name, so it never changes under the same address
    // and a device that has it already does not download it again (lib/pictures.ts).
    .upload(path, bytes, { contentType, upsert: false, cacheControl: "31536000" });
  if (uploadError) throw new Error(`Could not store the image: ${uploadError.message}`);
  return supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
}

serve(async (req) => {
  const pre = preflight(req);
  if (pre) return pre;

  try {
    if (!isAllowedOrigin(req)) return json({ ok: false, error: "Origin not allowed." }, 403);
    const ip = getClientIp(req);
    const body = await req.json().catch(() => null);
    // Stock photo search and pick are free and are how Create fills its
    // slides, so staff may use them; AI pictures cost credits: admins only.
    const stock = body?.mode === "search" || body?.mode === "pick" || body?.mode === "peek";
    const who = stock ? await requireStaff(req) : await requireAdmin(req);
    if ("error" in who) return who.error;

    // A lesson can ask for several photos in a row (the lesson agent fills up to six).
    // Create looks for up to a dozen photos, each with a few searches and checks.
    if (isRateLimited(ip, stock ? 180 : 60)) {
      return json({ ok: false, error: "Too many image requests. Wait a moment." }, 429);
    }

    // Search the three libraries: words and thumbnails only, nothing stored.
    if (body?.mode === "search") {
      const q = String(body?.query ?? "").trim().slice(0, 120);
      if (!q) return badRequest("A description is required.");
      const orientation: Orientation = body?.orientation === "portrait" ? "portrait" : "landscape";
      return json({ ok: true, ...(await searchAll(q, orientation, body?.museums === true)) });
    }

    // A small copy of a museum picture for the photo check: the museums'
    // picture servers refuse the browser. Looked up by library and id, never a
    // url from the browser; nothing is stored.
    if (body?.mode === "peek") {
      const src = String(body?.source ?? ""), id = String(body?.id ?? "").slice(0, 64);
      if (src !== "met" && src !== "cleveland") return badRequest("Only museum pictures need a peek.");
      const found = await fileFor(src, id);
      if (!found?.url) return badRequest("Unknown photo.");
      const { bytes, contentType } = await download(found.url);
      if (bytes.byteLength > STOCK_MAX_BYTES) return json({ ok: false, error: "That photo is too big to use." }, 422);
      let bin = "";
      for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
      return json({ ok: true, dataUrl: `data:${contentType};base64,${btoa(bin)}` });
    }

    // Keep one chosen photo: looked up again by its id, then stored in lesson media.
    if (body?.mode === "pick") {
      const src = String(body?.source ?? ""), id = String(body?.id ?? "").slice(0, 64);
      if (!id) return badRequest("Which photo?");
      const found = await fileFor(src, id);
      if (!found?.url) return badRequest("Unknown photo library.");
      const { bytes, contentType } = await download(found.url);
      if (bytes.byteLength > STOCK_MAX_BYTES) return json({ ok: false, error: "That photo is too big to use. Pick another." }, 422);
      const url = await store(bytes, contentType);
      return json({ ok: true, url, source: src, ...(found.credit ? { credit: found.credit } : {}) });
    }

    const source = String(body?.source ?? "stock");
    const skip = Math.max(0, Math.min(4, Number(body?.skip) || 0));
    const drawing = body?.style === "drawing";
    const query = String(body?.query ?? "").trim();
    const context = String(body?.context ?? "").trim();

    if (!query) return badRequest("A description is required.");

    // Video is a link, not a stored file, so it short-circuits before upload.
    if (String(body?.kind ?? "image") === "youtube") {
      const video = await findVideo(query);
      return json({ ok: true, url: video.url, title: video.title, source: "youtube" });
    }

    if (source !== "stock" && source !== "ai") return badRequest("source must be stock or ai.");
    // AI pictures cost credits; the admin team can switch AI off (app_settings).
    if (source === "ai") {
      const settings = createClient(Deno.env.get("SUPABASE_URL") ?? "", Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "");
      if (await aiSwitchedOff(settings)) return json({ ok: false, error: "AI is switched off by the admin team." }, 503);
    }

    const prompt = source === "ai" && drawing
      ? [
        // A background learners draw and write on (a floor plan, a map, an outline).
        `A simple, clean black line drawing on a plain white background: ${query}.`,
        context ? `It is used to: ${context}` : "",
        "Thick clear lines, lots of empty space to write in, no shading, no colour.",
        "No text, no labels, no numbers, no letters, no logos anywhere in the image.",
      ].filter(Boolean).join(" ")
      : source === "ai"
      ? [
        `A clear, realistic photograph for a UK further education lesson: ${query}.`,
        context ? `It is used to: ${context}` : "",
        "Documentary style, natural lighting, a real workplace rather than a studio.",
        "Show people of varied ethnicities, ages and genders doing skilled work competently.",
        "No text, no logos, no watermarks, no captions in the image.",
      ].filter(Boolean).join(" ")
      : query;

    const { bytes, contentType } =
      source === "ai" ? await fromModel(prompt) : await fromPexels(query, skip);

    const url = await store(bytes, contentType);
    return json({ ok: true, url, source });
  } catch (err) {
    const message = err instanceof Error ? err.message : "unknown error";
    console.error("fetch-image failed:", message);
    return json({ ok: false, error: message }, 500);
  }
});
