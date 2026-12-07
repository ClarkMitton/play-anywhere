// Orders stock photos by their own descriptions before any is downloaded
// (used by lib/fetchImage.ts, the lesson agent and the slide designer).

export type PhotoSource = "pexels" | "pixabay" | "openverse";
export type PhotoCandidate = {
  source: PhotoSource;
  id: string;
  thumb: string;
  /** What the photo shows, in the library's words (description, tags or title). */
  alt: string;
  width: number;
  height: number;
  /** Openverse pictures carry a credit the slide must show. */
  credit?: string;
};
const STOP = new Set(["uk", "the", "and", "with", "for", "a", "an", "of", "in", "on", "at", "to", "photo", "image", "picture", "diverse"]);
const words = (s: string) => s.toLowerCase().replace(/[^a-z0-9\s-]/g, " ").split(/[\s,-]+/).filter((w) => w.length > 2 && !STOP.has(w));
const stem = (w: string) => w.replace(/(ies|es|s|ing|ed)$/, "");
const UK = /\b(uk|british|britain|england|english|london|scotland|wales|nhs|yorkshire|bradford|manchester|leeds)\b/i;
const ABROAD = /\b(usa|american|america|india|indian|china|chinese|africa|african village|dollar)\b/i;

/**
 * Orders photos by how well their own words match what was asked for, before
 * anything is downloaded: each asked-for word found in the description counts,
 * a UK place or service counts a little extra, and clearly foreign settings
 * count against. Openverse pictures need a credit line, so on a tie they come
 * after Pexels and Pixabay. The best few are then downloaded and checked.
 */
export function rankPhotos(candidates: PhotoCandidate[], wanted: string): PhotoCandidate[] {
  const want = [...new Set(words(wanted).map(stem))];
  const order: Record<PhotoSource, number> = { pexels: 0, pixabay: 1, openverse: 2 };
  const score = (c: PhotoCandidate) => {
    const have = new Set(words(c.alt).map(stem));
    let s = want.filter((w) => have.has(w)).length / Math.max(1, want.length);
    if (UK.test(c.alt)) s += 0.15;
    if (ABROAD.test(c.alt)) s -= 0.3;
    if (!c.alt.trim()) s -= 0.2; // No description: we cannot tell what it shows.
    return s;
  };
  return candidates
    .map((c, i) => ({ c, s: score(c), i }))
    .sort((a, b) => b.s - a.s || order[a.c.source] - order[b.c.source] || a.i - b.i)
    .map((x) => x.c);
}

