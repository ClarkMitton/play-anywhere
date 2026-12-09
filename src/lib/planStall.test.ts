import { test } from "node:test";
import assert from "node:assert/strict";
import { planShapedSession } from "./lessonAgent";
import type { CreateRequest } from "./shapedSession";

const request = { topic: "Fractions" } as unknown as CreateRequest;
const wait = (ms: number, signal?: AbortSignal) =>
  new Promise<boolean>((r) => {
    const t = setTimeout(() => r(true), ms);
    signal?.addEventListener("abort", () => { clearTimeout(t); r(false); });
  });

// A fake call: the first `stuckCalls` asks send nothing until stopped; later ones send steps and answer.
function fakeCall(stuckCalls: number) {
  let calls = 0;
  // deno-lint-ignore no-explicit-any
  const call = (async (_body: any, onEvent: any, signal?: AbortSignal) => {
    const n = calls++;
    if (n < stuckCalls) {
      await wait(10_000, signal);
      return { ok: false, error: "Stopped." };
    }
    for (const id of ["L1", "L2"]) {
      if (!(await wait(5, signal))) return { ok: false, error: "Stopped." };
      onEvent?.({ type: "activity", text: `planstep:{"id":"${id}"}` });
    }
    return { ok: true, plan: {}, fixes: [], steps: [], flags: {}, videos: [] };
  }) as never;
  return { call, count: () => calls };
}

test("a plan that sends no step is stopped and asked again", async () => {
  const f = fakeCall(1);
  const events: string[] = [];
  const r = await planShapedSession(request, (e) => events.push(e.type), undefined, { firstMs: 30, quietMs: 30, call: f.call });
  assert.equal(r.ok, true);
  assert.equal(f.count(), 2);
  assert.deepEqual(events, ["retry", "activity", "activity"]);
});

test("the last ask is left to finish, however slow", async () => {
  const f = fakeCall(2);
  const started = Date.now();
  const stop = new AbortController();
  setTimeout(() => stop.abort(), 200);
  const r = await planShapedSession(request, undefined, stop.signal, { firstMs: 30, quietMs: 30, restarts: 1, call: f.call });
  // Two asks: the first stopped for silence, the second (the last) waited until the tutor stopped it.
  assert.equal(f.count(), 2);
  assert.equal(r.ok, false);
  assert.ok(Date.now() - started >= 190);
});

test("a plan that keeps sending steps is never stopped", async () => {
  const f = fakeCall(0);
  const r = await planShapedSession(request, undefined, undefined, { firstMs: 30, quietMs: 30, call: f.call });
  assert.equal(r.ok, true);
  assert.equal(f.count(), 1);
});
