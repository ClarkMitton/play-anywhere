// Phase 2, package 6: load test for tablet mode.
//
// Plays one or more whole tablet classes against the live database, exactly
// the way the app does it:
//   - a Host (signed in as an admin) starts a TEST session in tablet mode,
//     launches it and moves through the slides, writing the session row and
//     broadcasting each slide like the Host page;
//   - N simulated tablets join with the class code, listen on the session
//     channel, poll play_rev with jitter like /play, and answer each activity
//     through submit_response.
// It measures how long joining takes, how long each tablet takes to learn
// about each new slide, and whether answers are taken.
//
// Test sessions (kind 'test') never reach reports and are deleted by the
// housekeeping clean-up after a day, with their learners and answers.
//
// Run it outside class hours: it uses the same realtime limits as real rooms.
//
//   bun run loadtest -- --lesson "Cut It in Half"
//
// It asks for an admin's college email and password when it starts (the
// password is not shown as it is typed, and is never saved). LOADTEST_EMAIL
// and LOADTEST_PASSWORD can be set instead, for running it unattended.
//
// Options:
//   --lesson <id or part of the title>   required; any lesson with a few activities
//   --tablets <n>        tablets per class (default 40)
//   --classes <n>        classes at once (default 1)
//   --slides <n>         slides to step through (default 6)
//   --think <seconds>    time on each slide (default 15)
//   --no-realtime        tablets only poll (as if the college network blocks websockets)
//   --all-slides         step through the first slides as they are; by default only
//                        slides with something to answer (vote, confidence, word cloud,
//                        board, questions) are used, so answering is tested
//
// Pass marks (docs/phase-2-handover.md, package 6): every tablet joins; worst
// slide delay under 3 s with realtime (6 s without); no dropped connections;
// no errors.

import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { createInterface } from "node:readline";

/** Asks a question in the terminal. With hide, shows * for each character typed. */
function ask(question: string, hide = false): Promise<string> {
  if (!hide) {
    const rl = createInterface({ input: process.stdin, output: process.stdout });
    return new Promise((resolve) => rl.question(question, (a) => { rl.close(); resolve(a.trim()); }));
  }
  return new Promise((resolve) => {
    process.stdout.write(question);
    const stdin = process.stdin;
    let typed = "";
    stdin.setRawMode?.(true);
    stdin.resume();
    stdin.setEncoding("utf8");
    const onData = (chunk: string) => {
      for (const ch of chunk) {
        const code = ch.charCodeAt(0);
        if (code === 13 || code === 10) {
          // Enter
          stdin.setRawMode?.(false);
          stdin.pause();
          stdin.off("data", onData);
          process.stdout.write("\n");
          resolve(typed);
          return;
        }
        if (code === 3) process.exit(130); // Ctrl+C
        if (code === 8 || code === 127) {
          // Backspace
          if (typed) {
            typed = typed.slice(0, -1);
            process.stdout.write("\b \b");
          }
        } else if (code >= 32) {
          typed += ch;
          process.stdout.write("*");
        }
      }
    };
    stdin.on("data", onData);
    stdin.once("end", () => resolve(typed)); // input piped in rather than typed
  });
}

// ── Settings ───────────────────────────────────────────────────────────────

const URL = process.env.VITE_SUPABASE_URL ?? process.env.SUPABASE_URL ?? "";
const KEY = process.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? process.env.SUPABASE_PUBLISHABLE_KEY ?? "";

function arg(name: string, fallback?: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : fallback;
}
const LESSON = arg("lesson");
const TABLETS = Number(arg("tablets", "40"));
const CLASSES = Number(arg("classes", "1"));
const SLIDES = Number(arg("slides", "6"));
const THINK_MS = Number(arg("think", "15")) * 1000;
const REALTIME = !process.argv.includes("--no-realtime");
const ALL_SLIDES = process.argv.includes("--all-slides");
const ANSWERABLE = new Set(["voting", "confidence_checker", "word_cloud", "padlet", "multiple_choice", "true_or_false", "question_round"]);

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const jitter = () => Math.random() * 2000;
const client = () =>
  createClient(URL, KEY, { auth: { persistSession: false, autoRefreshToken: false }, realtime: { params: { eventsPerSecond: 20 } } });

// ── Measurements ───────────────────────────────────────────────────────────

const stats = {
  joinMs: [] as number[],
  joinFailed: [] as string[],
  slideDelayMs: [] as number[],
  slideMissed: 0,
  answers: {} as Record<string, number>,
  answerMs: [] as number[],
  errors: [] as string[],
  channelProblems: 0,
};
const note = (e: string) => {
  if (stats.errors.length < 50) stats.errors.push(e);
};
const pct = (xs: number[], p: number) => {
  if (!xs.length) return 0;
  const s = [...xs].sort((a, b) => a - b);
  return Math.round(s[Math.min(s.length - 1, Math.floor((p / 100) * s.length))]);
};

// ── One simulated tablet ───────────────────────────────────────────────────

type Slide = { rev: number; status: string; screen1: { type?: string; [k: string]: unknown } | null };

class Tablet {
  sb: SupabaseClient = client();
  secret = "";
  rev = -1;
  live = false;
  stopped = false;
  learnedAt = new Map<number, number>(); // rev -> time this tablet knew about it
  current: Slide | null = null;

  constructor(public no: number, public code: string, public sessionId = "") {}

  async join() {
    const t0 = Date.now();
    const { data, error } = await this.sb.rpc("join_session", {
      p_code: this.code,
      p_device: crypto.randomUUID(),
      p_label: `Load test ${this.no}`,
    });
    const r = data as { secret?: string; session_id?: string; error?: string } | null;
    if (error || !r?.secret) {
      stats.joinFailed.push(`tablet ${this.no}: ${error?.message ?? r?.error ?? "no answer"}`);
      return false;
    }
    stats.joinMs.push(Date.now() - t0);
    this.secret = r.secret;
    this.sessionId = r.session_id!;
    return true;
  }

  learn(s: Slide) {
    if (s.rev <= this.rev) return;
    this.rev = s.rev;
    this.current = s;
    if (!this.learnedAt.has(s.rev)) this.learnedAt.set(s.rev, Date.now());
  }

  async loadState() {
    const { data, error } = await this.sb.rpc("play_state", { p_secret: this.secret });
    if (error) return note(`play_state: ${error.message}`);
    this.learn(data as Slide);
  }

  start() {
    if (REALTIME) {
      const ch = this.sb.channel(`session:${this.sessionId}`, { config: { broadcast: { self: false } } });
      ch.on("broadcast", { event: "slide" }, ({ payload }) => this.learn(payload as Slide));
      ch.subscribe((status) => {
        const was = this.live;
        this.live = status === "SUBSCRIBED";
        if (!this.live && was && !this.stopped) stats.channelProblems++;
        if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") stats.channelProblems++;
      });
    }
    void this.loadState();
    const tick = async () => {
      if (this.stopped) return;
      const { data, error } = await this.sb.rpc("play_rev", { p_session_id: this.sessionId });
      if (error) note(`play_rev: ${error.message}`);
      const r = (Array.isArray(data) ? data[0] : data) as { rev?: number } | undefined;
      if (r && typeof r.rev === "number" && r.rev !== this.rev) await this.loadState();
      setTimeout(tick, (this.live ? 10_000 : 3_000) + jitter());
    };
    setTimeout(tick, 3_000 + jitter());
  }

  /** Answer the activity on screen, like a learner would. */
  async answer() {
    const c = this.current?.screen1;
    const type = c?.type;
    let data: Record<string, unknown> | null = null;
    if (type === "voting") data = { option: Math.floor(Math.random() * ((c!.options as unknown[])?.length || 2)), key: "loadtest" };
    else if (type === "confidence_checker") data = { score: 1 + Math.floor(Math.random() * 5), thoughts: [], checkpoint: c!.checkpoint ?? "start", max: 5 };
    else if (type === "word_cloud") data = { word: ["fast", "tidy", "kind", "brave"][this.no % 4], key: "loadtest" };
    else if (type === "padlet") data = { text: `Answer from tablet ${this.no}`, key: "loadtest" };
    else if (type === "multiple_choice") data = { type, answer: 0, questionId: "loadtest" };
    else if (type === "true_or_false") data = { type, answer: "true", questionId: "loadtest" };
    else if (type === "question_round") data = { type: "multiple_choice", answer: 0, questionId: "q0", qIndex: 0, round: "loadtest" };
    if (!data || !type) return;
    const t0 = Date.now();
    const { data: r, error } = await this.sb.rpc("submit_response", {
      p_secret: this.secret,
      p_type: type === "multiple_choice" || type === "true_or_false" || type === "question_round" ? "question" : type,
      p_data: data,
      p_slot_id: null,
      p_role: "screen1",
    });
    stats.answerMs.push(Date.now() - t0);
    const result = error ? `error: ${error.message}` : String(r);
    stats.answers[result] = (stats.answers[result] ?? 0) + 1;
  }

  stop() {
    this.stopped = true;
    void this.sb.removeAllChannels();
  }
}

// ── One class: a Host and its tablets ──────────────────────────────────────

async function runClass(n: number, host: SupabaseClient, lessonId: string, slots: Record<string, unknown>[]) {
  const label = `class ${n}`;
  const { data, error } = await host.rpc("create_session", { p_lesson_id: lessonId, p_kind: "test", p_room_id: null, p_mode: "tablet" });
  const s = (Array.isArray(data) ? data[0] : data) as { id: string; class_code: string } | null;
  if (error || !s?.class_code) throw new Error(`${label}: could not start a session: ${error?.message ?? "no class code"}`);
  console.log(`${label}: session started, class code ${s.class_code}`);

  const hostCh = host.channel(`session:${s.id}`, { config: { broadcast: { self: false } } });
  await new Promise<void>((resolve) => hostCh.subscribe((st) => st === "SUBSCRIBED" && resolve()));

  // The Host's write + broadcast, as in src/routes/host.tsx (pushSlot + tellTablets).
  const push = async (index: number, status: "active" | "ended") => {
    const slot = slots[index] ?? {};
    const state = {
      slot: { host: slot.host_content, screen1: slot.screen1_content, screen2: slot.screen2_content },
      indices: { host: index, screen1: index, screen2: index },
      screen_delay_secs: 0,
      tablet_grouping: slot.tablet_grouping ?? "everyone",
    };
    const t0 = Date.now();
    const { data: row, error: e } = await host
      .from("sessions")
      .update(status === "ended" ? { status, ended_at: new Date().toISOString() } : { status, current_slot_index: index, state })
      .eq("id", s.id)
      .select("rev, status, current_slot_index, state")
      .single();
    if (e || !row) throw new Error(`${label}: Host could not move the lesson on: ${e?.message}`);
    await hostCh.send({
      type: "broadcast",
      event: "slide",
      payload: { rev: row.rev, status: row.status, current_slot_index: row.current_slot_index, screen1: row.state?.slot?.screen1 ?? null, screen2: row.state?.slot?.screen2 ?? null, grouping: "everyone", input_paused: false },
    });
    return { rev: row.rev as number, t0 };
  };

  // Tablets join over about 10 seconds, as a class arriving.
  const tablets = Array.from({ length: TABLETS }, (_, i) => new Tablet(i + 1, s.class_code));
  await Promise.all(tablets.map(async (t) => {
    await sleep(Math.random() * 10_000);
    if (await t.join()) t.start();
  }));
  const joined = tablets.filter((t) => t.secret);
  console.log(`${label}: ${joined.length}/${TABLETS} tablets joined`);
  await sleep(3_000);

  const steps = Math.min(SLIDES, slots.length);
  for (let i = 0; i < steps; i++) {
    const { rev, t0 } = await push(i, "active");
    // Give every tablet the slide time plus one slow-poll window to hear about it.
    await sleep(Math.min(THINK_MS, 5_000));
    await Promise.all(joined.map(async (t) => { await sleep(Math.random() * 3_000); await t.answer(); }));
    await sleep(Math.max(0, THINK_MS - 8_000));
    for (const t of joined) {
      const at = t.learnedAt.get(rev);
      if (at === undefined) stats.slideMissed++;
      else stats.slideDelayMs.push(at - t0);
    }
    console.log(`${label}: slide ${i + 1}/${steps} (${(slots[i]?.screen1_content as { type?: string })?.type ?? "?"}) heard by ${joined.filter((t) => t.learnedAt.has(rev)).length}/${joined.length}`);
  }
  await push(steps - 1, "ended");
  await sleep(2_000);
  tablets.forEach((t) => t.stop());
  await host.removeChannel(hostCh);
}

// ── Main ───────────────────────────────────────────────────────────────────

async function main() {
  if (!URL || !KEY) throw new Error("Run from the project folder so the app's .env is read (VITE_SUPABASE_URL and key).");
  if (!LESSON) throw new Error('Say which lesson: --lesson "part of the title" (or its id).');
  const email = process.env.LOADTEST_EMAIL || (await ask("Admin college email: "));
  const password = process.env.LOADTEST_PASSWORD || (await ask("Password (hidden): ", true));
  if (!email || !password) throw new Error("An admin email and password are needed.");

  const host = client();
  const { error: signErr } = await host.auth.signInWithPassword({ email, password });
  if (signErr) throw new Error(`Could not sign in: ${signErr.message}`);

  const byId = /^[0-9a-f-]{36}$/i.test(LESSON);
  const { data: lessons } = await host.from("lessons").select("id, title").filter(byId ? "id" : "title", byId ? "eq" : "ilike", byId ? LESSON : `%${LESSON}%`).limit(2);
  const lesson = lessons?.[0];
  if (!lesson) throw new Error(`No lesson matches "${LESSON}".`);
  const { data: slots } = await host
    .from("slots")
    .select("order_index, host_content, screen1_content, screen2_content, tablet_grouping")
    .eq("lesson_id", lesson.id)
    .is("session_id", null)
    .order("order_index");
  if (!slots?.length) throw new Error("That lesson has no slides.");
  const typeOf = (x: Record<string, unknown>) => (x.screen1_content as { type?: string } | null)?.type ?? "";
  const answerable = slots.filter((x) => ANSWERABLE.has(typeOf(x)));
  if (!ALL_SLIDES && answerable.length === 0)
    throw new Error("That lesson has nothing for tablets to answer (votes, word clouds, questions...). Pick another, or add --all-slides.");
  const used = ALL_SLIDES ? slots : answerable;

  console.log(`Load test: "${lesson.title}", ${CLASSES} class(es) of ${TABLETS} tablets, ${Math.min(SLIDES, used.length)} slides${ALL_SLIDES ? "" : " with answers"}, realtime ${REALTIME ? "on" : "OFF"}`);
  const started = Date.now();
  const results = await Promise.allSettled(Array.from({ length: CLASSES }, (_, i) => runClass(i + 1, host, lesson.id, used)));
  results.forEach((r) => r.status === "rejected" && note(String(r.reason)));

  const limit = REALTIME ? 3000 : 6000;
  const worst = stats.slideDelayMs.length ? Math.max(...stats.slideDelayMs) : 0;
  const expected = TABLETS * CLASSES;
  const answered = Object.values(stats.answers).reduce((a, b) => a + b, 0);
  const ok = {
    joined: stats.joinFailed.length === 0 && stats.joinMs.length === expected,
    delay: stats.slideMissed === 0 && worst < limit,
    connections: !REALTIME || stats.channelProblems === 0,
    errors: stats.errors.length === 0 && Object.keys(stats.answers).every((k) => k === "ok" || k === "wait" || k === "limit"),
  };

  console.log("\n══ Results ═════════════════════════════════════");
  console.log(`Time taken: ${Math.round((Date.now() - started) / 1000)} s`);
  console.log(`Joined: ${stats.joinMs.length}/${expected}  (median ${pct(stats.joinMs, 50)} ms, slowest ${pct(stats.joinMs, 100)} ms)  ${ok.joined ? "PASS" : "FAIL"}`);
  stats.joinFailed.slice(0, 10).forEach((f) => console.log(`   join failed: ${f}`));
  console.log(`Slide delay: median ${pct(stats.slideDelayMs, 50)} ms, 95% ${pct(stats.slideDelayMs, 95)} ms, worst ${worst} ms, missed ${stats.slideMissed} (limit ${limit} ms)  ${ok.delay ? "PASS" : "FAIL"}`);
  console.log(`Connections dropped or refused: ${stats.channelProblems}  ${ok.connections ? "PASS" : "FAIL"}`);
  console.log(
    answered
      ? `Answers: ${JSON.stringify(stats.answers)}  (median ${pct(stats.answerMs, 50)} ms, slowest ${pct(stats.answerMs, 100)} ms)`
      : "Answers: NOT TESTED (no slide had anything to answer)",
  );
  console.log(`Errors: ${stats.errors.length}  ${ok.errors ? "PASS" : "FAIL"}`);
  stats.errors.slice(0, 10).forEach((e) => console.log(`   ${e}`));
  const pass = Object.values(ok).every(Boolean);
  console.log(`\nOVERALL: ${pass ? "PASS" : "FAIL"}`);
  await host.auth.signOut();
  process.exit(pass ? 0 : 1);
}

main().catch((e) => {
  console.error(`Load test could not run: ${e instanceof Error ? e.message : e}`);
  process.exit(2);
});
