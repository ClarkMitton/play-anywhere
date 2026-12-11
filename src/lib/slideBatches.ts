// Writing the slides of a Create session in small batches (9 Dec 2026).
// One call wrote every slide in one reply: over a minute, the order was the
// model's, and a stuck provider restarted all of it. Now the plan's steps are
// split in clock order (a small first batch so something real shows within
// seconds), each batch is its own call, a stuck batch is asked again for only
// the steps it has not delivered, and slides are shown strictly round the clock.
// No database or network import here (tested in slideBatches.test.ts): the
// call is given to writeSlides.

export const FIRST_BATCH = 2;
export const BATCH_SIZE = 3;
export const MAX_IN_FLIGHT = 4;
/** Asks for one batch, and for the missing steps of one that came back short, this many times in all. */
export const MAX_TRIES = 3;

/** The step ids in clock order as batches: the first small, the rest about three each. */
export function splitBatches(ids: string[], first = FIRST_BATCH, size = BATCH_SIZE): string[][] {
  const out: string[][] = [];
  let i = 0;
  if (ids.length) {
    out.push(ids.slice(0, first));
    i = first;
  }
  for (; i < ids.length; i += size) out.push(ids.slice(i, i + size));
  // A last batch of one joins the one before when that stays small.
  if (out.length > 2 && out[out.length - 1].length === 1 && out[out.length - 2].length < size + 1) {
    out[out.length - 2].push(...out.pop()!);
  }
  return out;
}

/**
 * The steps that may be shown now: from the first one not yet shown, in clock
 * order, as long as each is ready (written, or given up on). A step is never
 * shown before an earlier one.
 */
export function revealable(order: string[], shown: ReadonlySet<string>, ready: ReadonlySet<string>): string[] {
  const out: string[] = [];
  for (const id of order) {
    if (shown.has(id)) continue;
    if (!ready.has(id)) break;
    out.push(id);
  }
  return out;
}

export type BatchAnswer =
  | { ok: true; slots: Record<string, unknown>[]; fields: Record<string, unknown> }
  | { ok: false; error: string };

/** Asks for these steps; each finished slide is given to onSlot as it arrives. */
export type BatchCall = (ids: string[], onSlot: (slot: Record<string, unknown>) => void, signal?: AbortSignal) => Promise<BatchAnswer>;

/**
 * Write every step in batches, at most `inFlight` calls at once. Each slide is
 * handed to onSlot once, the first time it arrives (from the live lines, or
 * from a batch's finished reply). A batch that fails, or comes back short, is
 * asked again for only the steps still missing, up to `tries` calls in all;
 * the others carry on meanwhile. Steps still missing after that are `failed`.
 */
export async function writeSlides(opts: {
  ids: string[];
  call: BatchCall;
  onSlot: (slot: Record<string, unknown>) => void;
  /**
   * False for a slide the screens could not show (the model wrote a broken
   * one): it is treated as not written, so only that step is asked for again
   * and one bad slide never spoils the session (9 Dec 2026).
   */
  accept?: (slot: Record<string, unknown>) => boolean;
  /** Whatever a finished batch sends besides slides (tutor notes, printed pieces). */
  onFields?: (fields: Record<string, unknown>, ids: string[]) => void;
  /** A batch gave up on these steps. */
  onFailed?: (ids: string[], error: string) => void;
  signal?: AbortSignal;
  batches?: string[][];
  inFlight?: number;
  tries?: number;
}): Promise<{ failed: string[] }> {
  const { ids, call, onSlot, onFields, onFailed, signal } = opts;
  const tries = opts.tries ?? MAX_TRIES;
  const queue = [...(opts.batches ?? splitBatches(ids))];
  const got = new Set<string>();
  const failed: string[] = [];
  const take = (slot: Record<string, unknown>) => {
    const id = String(slot?.step ?? "");
    if (!id || got.has(id) || !ids.includes(id)) return;
    if (opts.accept && !opts.accept(slot)) return;
    got.add(id);
    onSlot(slot);
  };
  const runBatch = async (batch: string[]) => {
    let error = "The slides did not come back.";
    for (let attempt = 0; attempt < tries; attempt++) {
      if (signal?.aborted) return;
      const missing = batch.filter((id) => !got.has(id));
      if (!missing.length) return;
      const answer = await call(missing, take, signal);
      if (signal?.aborted) return;
      if (answer.ok) {
        for (const s of answer.slots) take(s);
        onFields?.(answer.fields, missing);
      } else error = answer.error;
    }
    const left = batch.filter((id) => !got.has(id));
    if (left.length) {
      failed.push(...left);
      onFailed?.(left, error);
    }
  };
  const workers = Array.from({ length: Math.max(1, Math.min(opts.inFlight ?? MAX_IN_FLIGHT, queue.length)) }, async () => {
    for (let b = queue.shift(); b; b = queue.shift()) await runBatch(b);
  });
  await Promise.all(workers);
  return { failed: ids.filter((id) => failed.includes(id)) };
}

/**
 * Steps that follow the plan almost word for word (aims, the opening question,
 * both again at the end). The lesson-agent writes a call of only these on its
 * fast model (index.ts QUICK_STEPS); keep the two lists the same.
 */
export const QUICK_STEPS = ["L2", "L3", "D3", "D4"];

/**
 * The three calls a Create build makes at once (11 Dec 2026): the quick
 * bookends, the opening and teaching (with L1, so it writes the tutor notes),
 * and the tasks and ending (Apply and Demonstrate). Empty groups are left out.
 */
export function groupSteps(order: string[]): string[][] {
  const quick = order.filter((id) => QUICK_STEPS.includes(id));
  const rest = order.filter((id) => !QUICK_STEPS.includes(id));
  const firstTask = rest.findIndex((id) => /^[AD]\d/.test(id));
  const opening = firstTask < 0 ? rest : rest.slice(0, firstTask);
  const tasks = firstTask < 0 ? [] : rest.slice(firstTask);
  return [quick, opening, tasks].filter((g) => g.length > 0);
}
