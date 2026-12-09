/**
 * The five solo "thinking" activities from Clark's audit (DLP V2 Activity
 * Types, 8 Dec 2026): drag and drop matching or sorting, ranking, closest
 * answer wins, pairs and anagrams. One definition is shared by the big screen
 * and every learner screen (like questions_answers). Learners play on their
 * own screen with instant feedback; each finished game sends one result
 * (response type "game") that the Host totals and can reveal.
 */

/** A card: words, a picture, or both. An emoji goes in text. */
export type GameCard = { text?: string; image?: string };

export type MatchSortContent = {
  type: "match_sort";
  title?: string;
  prompt?: string;
  /** match: each item to its partner. sort: each item into a group. */
  mode: "match" | "sort";
  pairs?: { left: GameCard; right: GameCard; fact?: string }[];
  groups?: { name: string; image?: string; items: GameCard[] }[];
  /** Match only: a partner takes one card (default). Off lets several cards share a partner. */
  once?: boolean;
};

export type RankOrderContent = {
  type: "rank_order";
  title?: string;
  prompt?: string;
  /** In the right order, top first. Learners get them shuffled. */
  items: GameCard[];
  top_label?: string;
  bottom_label?: string;
};

export type ClosestNumberContent = {
  type: "closest_number";
  title?: string;
  question: string;
  answer: number;
  unit?: string;
  image?: string;
  /** Show 3, 2 and 1 points for the three closest. */
  points?: boolean;
};

export type PairsGameContent = {
  type: "pairs_game";
  title?: string;
  prompt?: string;
  /** b left out: the pair is two of the same card (emoji or picture pairs). */
  pairs: { a: GameCard; b?: GameCard }[];
  timer?: boolean;
  moves?: boolean;
};

export type AnagramContent = {
  type: "anagram";
  title?: string;
  words: { word: string; clue1?: string; clue2?: string }[];
};

export type GameContent = MatchSortContent | RankOrderContent | ClosestNumberContent | PairsGameContent | AnagramContent;

export const GAME_TYPES = ["match_sort", "rank_order", "closest_number", "pairs_game", "anagram"] as const;
export type GameType = (typeof GAME_TYPES)[number];
export const isGame = (t: string | undefined): t is GameType => !!t && (GAME_TYPES as readonly string[]).includes(t);

export const GAME_NAMES: Record<GameType, string> = {
  match_sort: "Drag and drop",
  rank_order: "Put in order",
  closest_number: "Closest answer wins",
  pairs_game: "Pairs",
  anagram: "Anagrams",
};

/** What a learner sends when they finish. value is the closest-answer guess. */
export type GameResult = {
  key: string;
  game: GameType;
  score?: number;
  of?: number;
  moves?: number;
  secs?: number;
  value?: number;
  /** Which screen sent it: the room's touch screens have no learner id. */
  side?: "screen1" | "screen2";
};

// ── Keys and shuffling ────────────────────────────────────────────────────

function hash(text: string): string {
  let h = 5381;
  for (let i = 0; i < text.length; i++) h = ((h << 5) + h + text.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36);
}

/** Which activity a result belongs to: from its words only, so the copies on each screen agree. */
export function gameKey(c: GameContent): string {
  const { live: _live, ...rest } = c as GameContent & { live?: unknown };
  return `${c.type}:${hash(JSON.stringify(rest))}`;
}

/** A shuffle that is the same every time for the same seed, so a reload keeps the board. */
export function seededShuffle<T>(list: T[], seed: string): T[] {
  let s = parseInt(hash(seed), 36) || 1;
  const rand = () => {
    s = (Math.imul(s ^ (s >>> 15), 1 | s) + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 7), 61 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** A shuffle that never leaves the list as it was (when it has two or more different things). */
export function shuffleAway<T>(list: T[], seed: string, same: (a: T, b: T) => boolean = (a, b) => a === b): T[] {
  for (let n = 0; n < 8; n++) {
    const out = seededShuffle(list, `${seed}:${n}`);
    if (out.some((x, i) => !same(x, list[i]))) return out;
  }
  return [...list].reverse();
}

export const cardLabel = (c: GameCard | undefined) => (c?.text ?? "").trim() || (c?.image ? "picture" : "");
const cardSame = (a: GameCard, b: GameCard) => cardLabel(a).toLowerCase() === cardLabel(b).toLowerCase() && (a.image ?? "") === (b.image ?? "");

// ── Drag and drop ────────────────────────────────────────────────────────

export type Board = {
  targets: { id: string; card: GameCard }[];
  items: { id: string; card: GameCard; target: string; fact?: string }[];
  /** A target holds at most one item. */
  once: boolean;
};

/** Targets (partners or groups) and the cards that go on them. Identical partners become one target. */
export function boardOf(c: MatchSortContent): Board {
  if (c.mode === "sort") {
    const groups = (c.groups ?? []).filter((g) => g.name.trim());
    return {
      targets: groups.map((g, i) => ({ id: `g${i}`, card: { text: g.name, image: g.image } })),
      items: groups.flatMap((g, i) => g.items.filter((it) => cardLabel(it)).map((card, j) => ({ id: `g${i}i${j}`, card, target: `g${i}` }))),
      once: false,
    };
  }
  const targets: Board["targets"] = [];
  const items: Board["items"] = [];
  (c.pairs ?? []).forEach((p, i) => {
    if (!cardLabel(p.left) || !cardLabel(p.right)) return;
    let t = targets.find((x) => cardSame(x.card, p.right));
    if (!t) {
      t = { id: `t${i}`, card: p.right };
      targets.push(t);
    }
    items.push({ id: `i${i}`, card: p.left, target: t.id, fact: p.fact?.trim() || undefined });
  });
  return { targets, items, once: c.once !== false && targets.length === items.length };
}

export function matchSortReady(c: MatchSortContent): string | null {
  const b = boardOf(c);
  if (c.mode === "sort" && b.targets.length < 2) return "Add at least two groups.";
  if (b.items.length < 3) return "Add at least three cards.";
  return null;
}

// ── Ranking ──────────────────────────────────────────────────────────────

/** How many are in the right place. order holds indexes into the right order. */
export function rankScore(order: number[]): number {
  return order.filter((v, i) => v === i).length;
}

// ── Closest answer ───────────────────────────────────────────────────────

/** Guesses closest first; ties keep the earlier guess first. */
export function closestFirst<T extends { value: number }>(answer: number, guesses: T[]): (T & { off: number; points: number })[] {
  const sorted = guesses
    .map((g, i) => ({ g, i, off: Math.abs(g.value - answer) }))
    .sort((a, b) => a.off - b.off || a.i - b.i);
  // Equal guesses share the same points.
  let rank = 0;
  let last = -1;
  return sorted.map((s, n) => {
    if (s.off !== last) {
      rank = n;
      last = s.off;
    }
    return { ...s.g, off: s.off, points: Math.max(0, 3 - rank) };
  });
}

/** A typed number: "1,200", "£3.50", "12 kg" all read; anything else is null. */
export function readNumber(text: string): number | null {
  const t = text.replace(/[,£$€%\s]/g, "").match(/^-?\d*\.?\d+/);
  if (!t) return null;
  const n = Number(t[0]);
  return Number.isFinite(n) ? n : null;
}

// ── Pairs ────────────────────────────────────────────────────────────────

export type PairCard = { id: string; pair: number; card: GameCard };

export function pairsDeck(c: PairsGameContent, seed: string): PairCard[] {
  const cards = c.pairs
    .filter((p) => cardLabel(p.a))
    .flatMap((p, i) => [
      { id: `${i}a`, pair: i, card: p.a },
      { id: `${i}b`, pair: i, card: p.b && cardLabel(p.b) ? p.b : p.a },
    ]);
  return seededShuffle(cards, seed);
}

/** Columns and rows that fit n cards on a screen of this shape (width over height). */
export function gridFor(n: number, aspect: number): { cols: number; rows: number } {
  let best = { cols: n, rows: 1, score: Infinity };
  for (let cols = 2; cols <= n; cols++) {
    const rows = Math.ceil(n / cols);
    // Cards are best a little taller than wide: aim for cell shape about 0.8.
    const cell = aspect * rows / cols;
    const score = Math.abs(Math.log(cell / 0.8)) + (rows * cols - n) * 0.08;
    if (score < best.score) best = { cols, rows, score };
  }
  return { cols: best.cols, rows: best.rows };
}

// ── Anagrams ─────────────────────────────────────────────────────────────

/** The word's letters, scrambled (never left as the word itself). Spaces are not tiles. */
export function scramble(word: string, seed: string): string[] {
  const letters = [...word.toUpperCase().replace(/\s+/g, "")];
  return shuffleAway(letters, seed);
}

export const anagramAnswer = (word: string) => word.toUpperCase().replace(/\s+/g, "");

// ── Readiness for the designer and the AI checks ─────────────────────────

/** Why this activity cannot run yet, or null when it can. */
export function gameProblem(c: GameContent): string | null {
  switch (c.type) {
    case "match_sort":
      return matchSortReady(c);
    case "rank_order":
      return c.items.filter((i) => cardLabel(i)).length < 3 ? "Add at least three things to put in order." : null;
    case "closest_number":
      return !c.question?.trim() ? "Write the question." : !Number.isFinite(c.answer) ? "Give the right number." : null;
    case "pairs_game":
      return c.pairs.filter((p) => cardLabel(p.a)).length < 3 ? "Add at least three pairs." : null;
    case "anagram":
      return c.words.filter((w) => anagramAnswer(w.word).length >= 2).length < 1 ? "Add a word." : null;
  }
}

/** A starting definition for the designer. */
export function newGame(type: GameType): GameContent {
  switch (type) {
    case "match_sort":
      return { type, title: "", prompt: "", mode: "match", pairs: [
        { left: { text: "" }, right: { text: "" } },
        { left: { text: "" }, right: { text: "" } },
        { left: { text: "" }, right: { text: "" } },
      ], once: true };
    case "rank_order":
      return { type, title: "", prompt: "", items: [{ text: "" }, { text: "" }, { text: "" }], top_label: "", bottom_label: "" };
    case "closest_number":
      return { type, title: "", question: "", answer: 0, unit: "", points: true };
    case "pairs_game":
      return { type, title: "", prompt: "", pairs: Array.from({ length: 10 }, () => ({ a: { text: "" }, b: { text: "" } })), timer: true, moves: true };
    case "anagram":
      return { type, title: "", words: [{ word: "", clue1: "", clue2: "" }] };
  }
}

/** Results to count on the Host: one per learner, and one per room touch screen. */
export function latestPerPlayer<T extends { participant_id: string | null; data: GameResult }>(rows: T[]): T[] {
  const by = new Map<string, T>();
  for (const r of rows) by.set(r.participant_id ?? `side:${r.data.side ?? "screen1"}`, r);
  return [...by.values()];
}
