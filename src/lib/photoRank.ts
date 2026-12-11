// Orders stock photos by their own descriptions before any is downloaded
// (used by lib/fetchImage.ts, the lesson agent and the slide designer).

export type PhotoSource = "pexels" | "pixabay" | "openverse" | "met" | "cleveland";
/** The museums' open-access collections: objects only, public domain. */
export const MUSEUMS: PhotoSource[] = ["met", "cleveland"];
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
  const order: Record<PhotoSource, number> = { pexels: 0, pixabay: 1, openverse: 2, met: 3, cleveland: 4 };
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


// Places, people and services look different in the UK, so "UK" helps there.
// An object, an animal or a museum piece is the same anywhere, and adding
// "UK" only narrows the search (Anglo-Saxons, 8 Dec 2026: "Anglo-Saxon museum
// display UK" found nothing in Openverse; "Anglo-Saxon" found twenty).
const PEOPLE_OR_PLACE =
  /\b(people|person|man|woman|men|women|child|children|baby|family|worker|staff|team|student|learner|teacher|tutor|nurse|doctor|carer|chef|cook|builder|stylist|client|customer|patient|receptionist|manager|apprentice|street|road|shop|supermarket|high street|house|home|flat|kitchen|office|school|college|classroom|hospital|ward|surgery|gp|clinic|pharmacy|nursery|salon|workshop|site|garage|cafe|café|restaurant|bus|train|station|town|city|village|park|market|bank|post office|council|police|fire)\b/i;
const FILLER = new Set(["a", "an", "the", "of", "and", "with", "in", "on", "at", "for", "to", "from", "by", "showing", "photo", "image", "picture", "diverse", "uk", "british", "close", "up", "closeup", "realistic"]);

/**
 * Whether to ask the museums too: for an object or a piece of history, never
 * for people or places (a museum's "nurse" is a painting, not a GP surgery).
 */
export function wantsMuseum(query: string): boolean {
  return !PEOPLE_OR_PLACE.test(query);
}

/**
 * The searches to try for one photo, best first: the words as asked (with
 * "UK" for people and places), then the same without "UK", then the first
 * four and the last two words that carry meaning. Stock libraries match every
 * word, so a long, exact description often finds nothing while a shorter one
 * finds plenty; the results are still ranked against the full description.
 */
export function searchLadder(query: string): string[] {
  const q = query.replace(/\s+/g, " ").trim();
  if (!q) return [];
  const placed = UK.test(q);
  const key = q
    .replace(/[^\p{L}\p{N}\s'-]/gu, " ")
    .split(/\s+/)
    .filter((w) => w && !FILLER.has(w.toLowerCase()));
  const tries = [
    !placed && PEOPLE_OR_PLACE.test(q) ? `${q} UK` : q,
    q,
    key.slice(0, 4).join(" "),
    // The last two words, where English puts the thing itself ("boxes blocking
    // fire exit" is a photo of a fire exit; its first two words found a box of
    // toy blocks, 11 Dec 2026).
    key.slice(-2).join(" "),
  ];
  return [...new Set(tries.map((t) => t.trim()).filter(Boolean))];
}
