import { test } from "node:test";
import assert from "node:assert/strict";
import { addOwnStep, ownChoice, readLink, readTime, removeStep, ownOnStep, withOwnPhoto } from "./createEdits";
import { checkWithPicks, planToData } from "./createSession";
import { tidyPlan } from "../../supabase/functions/_shared/sessionPlan";
import { planSession } from "../../supabase/functions/_shared/sessionShapes";
import type { CreateReply } from "./shapedSession";

const flags = { topicType: "judgement" as const, printed: true, noVideo: true, level: "Level 1" };

/** A built session, drawn from a plan (every step has a slide), at 60 minutes. */
function session(): CreateReply {
  const steps = planSession("talk", 60, flags);
  const { plan } = tidyPlan(
    { steps: steps.map((p) => ({ step: p.id, activity: p.menu?.[0].id ?? null, name: `Name ${p.id}`, what: `Line ${p.id}` })) },
    steps,
  );
  const data = planToData(plan, steps) as Record<string, unknown> & { slots: Record<string, unknown>[] };
  for (const s of data.slots) {
    s.teacher_says = "Say this.";
    s.watch_for = "Watch for that.";
    s.host = { type: "designed_slide", layout: "steps", title: String(s.name), points: ["a", "b"] };
  }
  return { data, plan: steps, flags, videos: [] };
}
const minutes = (r: CreateReply) => r.plan.reduce((n, p) => n + p.mins, 0);

test("a pasted link is read as a YouTube clip, a Wordwall or another page", () => {
  assert.deepEqual(readLink("https://youtu.be/abcdefghijk"), { kind: "youtube", url: "https://youtu.be/abcdefghijk", id: "abcdefghijk" });
  assert.equal(readLink("https://wordwall.net/resource/12345/fire")?.kind, "wordwall");
  assert.equal(readLink("https://example.org/game")?.kind, "page");
  assert.deepEqual(readLink("https://edpuzzle.com/media/5f8a9b1c2d3e4f5a6b7c8d9e"), { kind: "edpuzzle", url: "https://edpuzzle.com/media/5f8a9b1c2d3e4f5a6b7c8d9e", id: "5f8a9b1c2d3e4f5a6b7c8d9e" });
  assert.equal(readLink("https://edpuzzle.com/embed/media/abc123")?.kind, "edpuzzle");
  // An assignment link needs a sign-in and does not embed: kept as a plain page.
  assert.equal(readLink("https://edpuzzle.com/assignments/abc123/watch")?.kind, "page");
  assert.equal(readLink("not a link"), null);
  assert.equal(readLink("http://insecure.example"), null);
  assert.equal(readTime("1:20"), 80);
  assert.equal(readTime("95"), 95);
  assert.equal(readTime(""), undefined);
});

test("a YouTube clip plays on the big screen; a Wordwall plays on the learners' screens, never the big one", () => {
  const clip = ownChoice({ kind: "youtube", url: "x", id: "abcdefghijk" }, { start: 80, end: 200, minutes: 5 });
  assert.equal((clip.host as { url: string }).url, "https://www.youtube.com/watch?v=abcdefghijk&start=80&end=200");
  assert.equal((clip.screen1 as { type: string }).type, "designed_slide");
  const ww = ownChoice({ kind: "wordwall", url: "https://wordwall.net/resource/1/x" }, { title: "Match the tools", minutes: 6 });
  assert.equal((ww.host as { type: string }).type, "designed_slide");
  assert.equal((ww.host as { timer_secs: number }).timer_secs, 360);
  assert.equal((ww.screen1 as { type: string; url: string }).type, "embed");
});

test("using your own link keeps the AI's version as a swap, and the checks accept it", () => {
  const r = session();
  // As built, the main task comes with two swaps from its menu.
  const menu = r.plan.find((p) => p.id === "A1")!.menu!;
  const slide = (title: string) => ({ type: "designed_slide", layout: "steps", title, points: ["a"], text: "Do it" });
  (r.data as { slots: Record<string, unknown>[] }).slots.find((s) => s.step === "A1")!.alternatives = menu
    .filter((m) => m.type === "designed_slide")
    .slice(1, 3)
    .map((m) => ({ activity: m.id, name: m.name, kind: m.kind, host: slide(m.name), screen1: slide(m.name), screen2: slide(m.name), teacher_says: "Say.", watch_for: "Watch." }));
  const ww = ownChoice({ kind: "wordwall", url: "https://wordwall.net/resource/1/x" }, { minutes: 6 });
  (r.data as { slots: Record<string, unknown>[] }).slots.find((x) => x.step === "A1")!.bring = "a red board and a green board";
  const done = ownOnStep(r, {}, "A1", ww)!;
  const a1 = (done.reply.data as { slots: Record<string, unknown>[] }).slots.find((s) => s.step === "A1")!;
  assert.equal(a1.own, true);
  assert.equal(a1.bring, undefined, "the AI's bring list does not stay on the tutor's own step");
  assert.equal((a1.alternatives as { name: string }[])[0].name, "Name A1");
  const problems = checkWithPicks(done.reply, done.picks).problems;
  assert.ok(!problems.some((p) => p.startsWith("A1")), problems.join("\n"));
  assert.equal(ownOnStep(r, {}, "L3", ww), null, "the opening question is not replaced");
});

test("adding a step keeps the session at its length, and removing one gives its minutes back", () => {
  const r = session();
  const clip = ownChoice({ kind: "youtube", url: "x", id: "abcdefghijk" }, { minutes: 5 });
  const added = addOwnStep(r, "E1", clip, 5)!;
  assert.equal(minutes(added.reply), 60);
  assert.equal(added.id, "T1");
  const ids = added.reply.plan.map((p) => p.id);
  assert.equal(ids[ids.indexOf("E1") + 1], "T1");
  assert.equal(added.reply.plan.find((p) => p.id === "T1")!.mins, 5);
  assert.ok(added.reply.plan.every((p) => p.mins >= 2));
  const problems = checkWithPicks(added.reply, {}).problems;
  assert.ok(!problems.some((p) => p.startsWith("steps are") || p.startsWith("T1")), problems.join("\n"));

  const removed = removeStep(added.reply, "A2")!;
  assert.equal(minutes(removed), 60);
  assert.ok(!removed.plan.some((p) => p.id === "A2"));
  assert.ok(!(removed.data as { slots: { step: string }[] }).slots.some((s) => s.step === "A2"));
  for (const id of ["L2", "L3", "D3", "D4"]) assert.equal(removeStep(r, id), null, `${id} is protected`);
});

test("your own photo replaces the found one, turning a short list into a split; a slide with no room says so", () => {
  const r = session();
  const done = withOwnPhoto(r, {}, "E3", "https://example.supabase.co/storage/v1/object/public/lesson-media/lessons/x/me.jpg");
  assert.ok("reply" in done);
  const host = (done.reply.data as { slots: Record<string, unknown>[] }).slots.find((s) => s.step === "E3")!.host as Record<string, unknown>;
  assert.equal(host.layout, "split");
  assert.equal(host.image_search, undefined);
  assert.match(String(host.image_url), /me\.jpg$/);
  const busy = session();
  (busy.data as { slots: Record<string, unknown>[] }).slots.find((s) => s.step === "E3")!.host = {
    type: "designed_slide", layout: "compare", title: "Two sides", columns: [{ heading: "A", text: "a" }, { heading: "B", text: "b" }],
  };
  assert.ok("error" in withOwnPhoto(busy, {}, "E3", "https://x/y.jpg"));
  const quiz = session();
  (quiz.data as { slots: Record<string, unknown>[] }).slots.find((s) => s.step === "E4")!.host = { type: "question_round", questions: [] };
  assert.match(String((withOwnPhoto(quiz, {}, "E4", "https://x/y.jpg") as { error: string }).error), /activity, not a slide/);
});

test("timers follow the minutes when they move, and a removed step's minutes are spread out", () => {
  const r = session();
  const slots = (r.data as { slots: Record<string, unknown>[] }).slots;
  const a1 = slots.find((s) => s.step === "A1")!;
  (a1.host as Record<string, unknown>).timer_secs = r.plan.find((p) => p.id === "A1")!.mins * 60;
  const clip = ownChoice({ kind: "youtube", url: "x", id: "abcdefghijk" }, { minutes: 5 });
  const added = addOwnStep(r, "A1", clip, 5)!;
  const a1After = (added.reply.data as { slots: Record<string, unknown>[] }).slots.find((s) => s.step === "A1")!;
  assert.equal((a1After.host as { timer_secs: number }).timer_secs, added.reply.plan.find((p) => p.id === "A1")!.mins * 60);
  const before = Object.fromEntries(added.reply.plan.map((p) => [p.id, p.mins]));
  const removed = removeStep(added.reply, "T1")!;
  const grew = removed.plan.filter((p) => p.mins > before[p.id]);
  assert.ok(grew.length >= 2, "spread over more than one step");
  assert.ok(grew.every((p) => p.phase === "Apply"));
  assert.equal(minutes(removed), 60);
});

test("an Edpuzzle link is a video step watched on the learners' screens, with the task and timer on the big screen", () => {
  const c = ownChoice({ kind: "edpuzzle", url: "https://edpuzzle.com/media/abc123", id: "abc123" }, { title: "Fraction video", minutes: 6 });
  assert.equal(c.kind, "video");
  assert.equal(c.own, true);
  assert.equal((c.host as { type: string }).type, "designed_slide");
  assert.equal((c.host as { timer_secs: number }).timer_secs, 360);
  assert.deepEqual(c.screen1, { type: "embed", url: "https://edpuzzle.com/embed/media/abc123", description: "Fraction video" });
  assert.deepEqual(c.screen2, c.screen1);
});
