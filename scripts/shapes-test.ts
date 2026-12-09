// The shapes test (docs/create-handover.md, section 5).
//
// Builds every session shape for eight topics (24 sessions) plus six awkward
// runs, through the real lesson-agent "outline" and "create" modes, checks each
// one with exactly the checks the Create page uses (src/lib/shapedSession.ts),
// and writes the results to docs/lessons/SHAPES-TEST.md for Clark and two
// tutors to read. The raw replies are kept in docs/lessons/shapes-test/ so the
// checks can be run again without spending AI credits (--recheck).
//
//   bun scripts/shapes-test.ts                 everything (about 38 AI calls)
//   bun scripts/shapes-test.ts --only esol     one topic (any part of its id)
//   bun scripts/shapes-test.ts --recheck       re-run the checks on saved replies
//
// It asks for an admin's college email and password (the password is hidden
// as it is typed and never saved). SHAPES_EMAIL and SHAPES_PASSWORD can be set
// instead. The lesson-agent function must be deployed with the create mode
// (push first; Lovable deploys it).
//
// Pass (section 5): at least 20 of the 24 need no change to the order, and
// every awkward run gives a session that can be taught. The code checks below
// are the first half; the reading is the second.

import { createClient } from "@supabase/supabase-js";
import { createInterface } from "node:readline";
import { mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import {
  activityById,
  checkShapedSession,
  SHAPES,
  SWAPS_PER_STEP,
  type CreateReply,
  type CreateRequest,
  type SessionOutline,
  type ShapeId,
} from "../src/lib/shapedSession";

const URL = process.env.VITE_SUPABASE_URL ?? process.env.SUPABASE_URL ?? "";
const KEY = process.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? process.env.SUPABASE_PUBLISHABLE_KEY ?? "";
const FUNCTION_URL = `${URL}/functions/v1/lesson-agent`;
const OUT_DIR = "docs/lessons/shapes-test";
const REPORT = "docs/lessons/SHAPES-TEST.md";
const arg = (name: string) => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : undefined;
};
const RECHECK = process.argv.includes("--recheck");
const ONLY = arg("only");

type Input = CreateRequest["input"];
type Case = {
  id: string;
  group: "main" | "awkward";
  why: string;
  input: Input;
  shape: ShapeId;
  videos?: boolean;
};

const TOPICS: { id: string; why: string; input: Input }[] = [
  {
    id: "childcare",
    why: "Safeguarding, sensitive",
    input: {
      topic: "Safeguarding in early years: noticing when a child needs help and what to do",
      level: "Level 2",
      length: 60,
      printed: true,
    },
  },
  {
    id: "bricklaying",
    why: "Theory with site safety",
    input: {
      topic: "Mortar for bricklaying: mixing it right and working safely on site",
      level: "Level 1",
      length: 60,
      printed: true,
    },
  },
  {
    id: "engineering",
    why: "A method",
    input: {
      topic: "Ohm's law: working out voltage, current and resistance",
      level: "Level 2",
      length: 60,
      printed: true,
    },
  },
  {
    id: "esports",
    why: "Teamwork, new subject",
    input: {
      topic: "Team roles and communication in esports",
      level: "Level 2",
      length: 60,
      printed: true,
    },
  },
  {
    id: "esol",
    why: "Low reading",
    input: {
      topic: "Shopping for food: asking for things and prices",
      level: "Entry 1",
      length: 60,
      printed: true,
    },
  },
  {
    id: "maths",
    why: "Facts, nothing to argue",
    input: { topic: "Adding and subtracting fractions", level: "GCSE", length: 60, printed: true },
  },
  {
    id: "business",
    why: "Higher level",
    input: {
      topic: "Choosing a pricing strategy for a new product",
      level: "Level 3",
      length: 60,
      printed: true,
    },
  },
  {
    id: "hair",
    why: "Client care, practical subject",
    input: {
      topic: "Client care: the consultation before a hair treatment",
      level: "Level 1",
      length: 60,
      printed: true,
    },
  },
];
const SHAPE_IDS = Object.keys(SHAPES) as ShapeId[];
const topic = (id: string) => TOPICS.find((t) => t.id === id)!;

const CASES: Case[] = [
  ...TOPICS.flatMap((t) =>
    SHAPE_IDS.map(
      (shape): Case => ({
        id: `${t.id}-${shape}`,
        group: "main",
        why: t.why,
        input: t.input,
        shape,
      }),
    ),
  ),
  {
    id: "awkward-30min",
    group: "awkward",
    why: "30 minutes",
    input: { ...topic("hair").input, length: 30 },
    shape: "talk",
  },
  {
    id: "awkward-90min",
    group: "awkward",
    why: "90 minutes",
    input: { ...topic("business").input, length: 90 },
    shape: "make",
  },
  {
    id: "awkward-no-video",
    group: "awkward",
    why: "Video search off",
    input: topic("engineering").input,
    shape: "race",
    videos: false,
  },
  {
    id: "awkward-no-print",
    group: "awkward",
    why: "No printed resources",
    input: { ...topic("bricklaying").input, printed: false },
    shape: "make",
  },
  {
    id: "awkward-sensitive-race",
    group: "awkward",
    why: "Sensitive topic in Head to head",
    input: topic("childcare").input,
    shape: "race",
  },
  {
    id: "awkward-three-words",
    group: "awkward",
    why: "Three words, nothing else",
    input: { topic: "Fire safety awareness", level: "", length: 60, printed: true },
    shape: "talk",
  },
];

// ── Talking to the function ───────────────────────────────────────────────

function ask(question: string, hide = false): Promise<string> {
  if (!hide) {
    const rl = createInterface({ input: process.stdin, output: process.stdout });
    return new Promise((resolve) =>
      rl.question(question, (a) => {
        rl.close();
        resolve(a.trim());
      }),
    );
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
          stdin.setRawMode?.(false);
          stdin.pause();
          stdin.off("data", onData);
          process.stdout.write("\n");
          resolve(typed);
          return;
        }
        if (code === 3) process.exit(130);
        if (code === 8 || code === 127) {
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
    stdin.once("end", () => resolve(typed));
  });
}

type Usage = { prompt_tokens: number; completion_tokens: number };
type Reply<T> = ({ ok: true; usage: Usage } & T) | { ok: false; error: string; issues?: string[] };

/** One call, read as the page reads it: NDJSON lines, then exactly one result line. Sent again once if it goes quiet. */
async function call<T>(
  token: string,
  body: Record<string, unknown>,
  label: string,
  attempt = 0,
): Promise<Reply<T>> {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const watch = (ms: number) => {
    clearTimeout(timer);
    timer = setTimeout(() => controller.abort(), ms);
  };
  try {
    watch(45_000);
    const res = await fetch(FUNCTION_URL, {
      method: "POST",
      headers: {
        apikey: KEY,
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ ...body, stream: true }),
      signal: controller.signal,
    });
    if (!res.body) throw new Error(`no reply (${res.status})`);
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let pending = "";
    while (true) {
      watch(30_000);
      const { done, value } = await reader.read();
      pending += decoder.decode(value, { stream: !done });
      const lines = pending.split("\n");
      pending = done ? "" : (lines.pop() ?? "");
      for (const line of lines) {
        if (!line.trim()) continue;
        let e: { type?: string; [k: string]: unknown };
        try {
          e = JSON.parse(line);
        } catch {
          continue;
        }
        if (e.type === "result") {
          const { type: _t, ...r } = e;
          return r as Reply<T>;
        }
        if (e.type === "activity") console.log(`    ${label}: ${e.text}`);
      }
      if (done) break;
    }
    throw new Error("the reply ended with no result");
  } catch (e) {
    if (attempt < 1) {
      console.log(`    ${label}: ${e instanceof Error ? e.message : e}; sending again`);
      return call<T>(token, body, label, attempt + 1);
    }
    return { ok: false, error: e instanceof Error ? e.message : String(e) };
  } finally {
    clearTimeout(timer);
  }
}

// ── Saved results ─────────────────────────────────────────────────────────

type Saved = {
  case: Case;
  outline?: SessionOutline;
  reply?: CreateReply;
  error?: string;
  usage: Usage;
  seconds: number;
};
const savedPath = (id: string) => `${OUT_DIR}/${id}.json`;

async function run(): Promise<Saved[]> {
  const cases = CASES.filter((c) => !ONLY || c.id.includes(ONLY));
  if (RECHECK) {
    return cases
      .filter((c) => existsSync(savedPath(c.id)))
      .map((c) => JSON.parse(readFileSync(savedPath(c.id), "utf8")) as Saved);
  }
  if (!URL || !KEY)
    throw new Error(
      "VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY are needed (they are in .env; run from the project folder).",
    );
  const email = process.env.SHAPES_EMAIL ?? (await ask("Admin email: "));
  const password = process.env.SHAPES_PASSWORD ?? (await ask("Password: ", true));
  const supabase = createClient(URL, KEY, {
    auth: { persistSession: false, autoRefreshToken: true },
  });
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error || !data.session)
    throw new Error(`Could not sign in: ${error?.message ?? "no session"}`);
  const token = () =>
    supabase.auth
      .getSession()
      .then((s) => s.data.session?.access_token ?? data.session.access_token);
  mkdirSync(OUT_DIR, { recursive: true });

  // One outline per distinct input, shared by that topic's three shapes.
  const outlines = new Map<string, { outline?: SessionOutline; error?: string; usage: Usage }>();
  const results: Saved[] = [];
  for (const [n, c] of cases.entries()) {
    console.log(`[${n + 1}/${cases.length}] ${c.id}`);
    const started = Date.now();
    const usage: Usage = { prompt_tokens: 0, completion_tokens: 0 };
    const key = JSON.stringify(c.input);
    if (!outlines.has(key)) {
      const o = await call<{ outline: SessionOutline }>(
        await token(),
        { mode: "outline", input: c.input },
        "outline",
      );
      if (!o.ok && /Unknown mode/i.test(o.error)) {
        console.log(
          "\nThe lesson-agent function on the server is an older version without the Create modes." +
            "\nLovable has not deployed the latest push yet. Open the project in Lovable, check it shows the" +
            "\nlatest commit, and if this still happens ask Lovable to redeploy the lesson-agent edge function." +
            "\nNothing was spent.",
        );
        process.exit(1);
      }
      outlines.set(
        key,
        o.ok
          ? { outline: o.outline, usage: o.usage }
          : { error: o.error, usage: { prompt_tokens: 0, completion_tokens: 0 } },
      );
      if (o.ok) {
        usage.prompt_tokens += o.usage.prompt_tokens;
        usage.completion_tokens += o.usage.completion_tokens;
      }
    }
    const o = outlines.get(key)!;
    const saved: Saved = { case: c, outline: o.outline, usage, seconds: 0 };
    if (!o.outline) {
      saved.error = `outline failed: ${o.error}`;
    } else {
      const request: CreateRequest = {
        input: c.input,
        shape: c.shape,
        aims: o.outline.aims,
        flags: o.outline.flags,
        topic_type: o.outline.topic_type,
        setting: o.outline.setting,
        mistakes: o.outline.mistakes,
        video_search: o.outline.video_search,
        videos: c.videos !== false,
      };
      const r = await call<CreateReply>(await token(), { mode: "create", ...request }, "create");
      if (r.ok) {
        saved.reply = { data: r.data, plan: r.plan, flags: r.flags, videos: r.videos };
        usage.prompt_tokens += r.usage.prompt_tokens;
        usage.completion_tokens += r.usage.completion_tokens;
      } else {
        saved.error = `create failed: ${r.error}${r.issues?.length ? ` (${r.issues.join("; ")})` : ""}`;
      }
    }
    saved.seconds = Math.round((Date.now() - started) / 1000);
    writeFileSync(savedPath(c.id), JSON.stringify(saved, null, 2));
    console.log(`    ${saved.error ?? "made"} in ${saved.seconds}s`);
    results.push(saved);
  }
  return results;
}

// ── The report ────────────────────────────────────────────────────────────

type Screen = Record<string, unknown> & { type?: string };
function says(c?: Screen): string {
  if (!c) return "";
  const t = String(c.type);
  const q = (c.questions as unknown[] | undefined)?.length;
  const text =
    t === "designed_slide"
      ? String(c.title ?? "")
      : t === "voting"
        ? String(c.question ?? "")
        : t === "word_cloud"
          ? String(c.prompt ?? "")
          : t === "padlet"
            ? String(c.question ?? "")
            : t === "whiteboard"
              ? String(c.title ?? "")
              : t === "wheel_spinner"
                ? String(c.prompt ?? "")
                : t === "match_sort"
                  ? `${String(c.mode)}, ${((c.pairs as unknown[] | undefined) ?? (c.groups as unknown[] | undefined) ?? []).length} ${c.mode === "sort" ? "groups" : "pairs"}`
                  : t === "rank_order"
                    ? `${(c.items as unknown[] | undefined)?.length ?? 0} to put in order`
                    : t === "closest_number"
                      ? String(c.question ?? "")
                      : t === "pairs_game"
                        ? `${(c.pairs as unknown[] | undefined)?.length ?? 0} pairs`
                        : t === "anagram"
                          ? `${(c.words as unknown[] | undefined)?.length ?? 0} words`
                          : t === "multiple_choice" || t === "true_or_false"
                  ? String(c.text ?? "")
                  : t === "question_round"
                    ? `${q} questions`
                    : t === "quiz_buzzer"
                      ? `${q} buzzer questions`
                      : t === "youtube"
                        ? String(c.url ?? "")
                        : "";
  const name = t
    .replace(/_/g, " ")
    .replace("designed slide", "slide")
    .replace("padlet", "message wall");
  return `${name}: ${text}`.replace(/\|/g, "/").replace(/\n/g, " ").slice(0, 110);
}

function report(results: Saved[]): string {
  const checked = results.map((r) => ({
    r,
    check: r.reply
      ? checkShapedSession(r.reply.data, r.reply.plan, {
          videos: r.reply.videos.map((v) => v.url),
          flags: r.reply.flags,
        })
      : null,
  }));
  const main = checked.filter((x) => x.r.case.group === "main");
  const awkward = checked.filter((x) => x.r.case.group === "awkward");
  const clean = main.filter((x) => x.check && !x.check.problems.length).length;
  const ordered = main.filter(
    (x) =>
      x.check && !x.check.problems.some((p) => p.startsWith("steps are") || p.includes("phase is")),
  ).length;
  const tokens = results.reduce(
    (n, r) => ({ p: n.p + r.usage.prompt_tokens, c: n.c + r.usage.completion_tokens }),
    { p: 0, c: 0 },
  );
  const row = (x: (typeof checked)[number]) => {
    const c = x.check;
    const status = !c
      ? `failed: ${x.r.error}`
      : c.problems.length
        ? `${c.problems.length} problem${c.problems.length === 1 ? "" : "s"}`
        : "passes";
    const clip = x.r.reply?.videos.length ? "yes" : "no";
    return `| [${x.r.case.id}](#${x.r.case.id}) | ${SHAPES[x.r.case.shape].name} | ${x.r.outline?.topic_type ?? ""} | ${x.r.case.why} | ${status} | ${c ? `${c.stats.awayPct}%` : ""} | ${c ? `${c.stats.swapsReady}/${c.stats.swaps * SWAPS_PER_STEP}` : ""} | ${c ? c.stats.activities : ""} | ${c ? c.stats.printables : ""} | ${clip} | ${x.r.seconds}s | |`;
  };
  const head =
    "| Session | Shape | Topic type | Why it is here | Code checks | Talk and paper | Swaps ready | Activities | Printed | Clip | Time | Would you teach it tomorrow? |\n|---|---|---|---|---|---|---|---|---|---|---|---|";
  const detail = checked.map((x) => {
    const r = x.r;
    const o = r.outline;
    const lines = [
      `### ${r.case.id}`,
      "",
      `**${SHAPES[r.case.shape].name}** · ${r.case.input.topic} · ${r.case.input.level || "no level given"} · ${r.case.input.length} min · printed resources ${r.case.input.printed ? "yes" : "no"}`,
      "",
    ];
    if (o) {
      lines.push(`Aims: ${o.aims.map((a, i) => `${i + 1}. ${a}`).join(" ")}`, "");
      const fit = o.shapes[r.case.shape];
      lines.push(
        `Outline said this shape is **${fit.fit.replace("_", " ")}** for the topic${fit.why ? ` (${fit.why})` : ""}. Flags: ${
          Object.entries(o.flags)
            .filter(([, v]) => v)
            .map(([k]) => k.replace(/_/g, " "))
            .join(", ") || "none"
        }.`,
        "",
      );
    }
    if (!r.reply) return [...lines, `Failed: ${r.error}`, ""].join("\n");
    const data = r.reply.data as {
      lesson?: { title?: string };
      printables?: { title?: string; piece?: string; per?: string; step?: string; items?: string[] }[];
      slots?: (Record<string, unknown> & {
        step?: string;
        name?: string;
        kind?: string;
        screen1?: Screen;
        teacher_says?: string;
        activity?: string;
        alternatives?: { activity?: string; name?: string; kind?: string }[];
      })[];
    };
    lines.push(
      `Title: **${data.lesson?.title ?? ""}**${r.reply.videos.length ? ` · clip: ${r.reply.videos.map((v) => `${v.title} (${v.channel})`).join("; ")}` : " · no clip"}`,
      "",
    );
    lines.push(
      "| Step | Min | Activity | Kind | Learners see | Or swap to |",
      "|---|---|---|---|---|---|",
    );
    const clean = (t: unknown) => String(t ?? "").replace(/\|/g, "/");
    const named = (id?: string) => (id ? (activityById(id)?.name ?? id) : "");
    for (const s of data.slots ?? []) {
      const p = r.reply.plan.find((x) => x.id === s.step);
      const swaps = (s.alternatives ?? []).map((a) => `${named(a.activity)}: ${clean(a.name)}`).join("<br>");
      lines.push(
        `| ${s.step} | ${p?.mins ?? ""} | ${s.activity ? `**${named(s.activity)}**: ` : ""}${clean(s.name)} | ${s.kind} | ${says(s.screen1)} | ${swaps} |`,
      );
    }
    if (data.printables?.length)
      lines.push(
        "",
        "**Printed resources**",
        ...data.printables.map(
          (p) => `- ${p.step ?? ""} · **${clean(p.title)}** (${p.piece ?? "?"}, per ${p.per ?? "?"}): ${(p.items ?? []).slice(0, 12).map(clean).join(" · ")}`,
        ),
      );
    const c = x.check!;
    lines.push(
      "",
      c.problems.length
        ? `**Problems**\n${c.problems.map((p) => `- ${p}`).join("\n")}`
        : "**Code checks: no problems.**",
    );
    if (c.notes.length)
      lines.push(
        "",
        `<details><summary>${c.notes.length} notes</summary>\n\n${c.notes.map((n) => `- ${n}`).join("\n")}\n\n</details>`,
      );
    lines.push(
      "",
      "<details><summary>What the tutor says at each step</summary>\n",
      ...(data.slots ?? []).map(
        (s) => `- **${s.step}** ${String(s.teacher_says ?? "").replace(/\n/g, " ")}`,
      ),
      "\n</details>",
      "",
    );
    return lines.join("\n");
  });
  return `# Shapes test

Run ${new Date().toLocaleString("en-GB", { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" })} by \`scripts/shapes-test.ts\`${RECHECK ? " (checks re-run on saved replies)" : ""}. What it is for: [create-handover.md](../create-handover.md), section 5. The shapes: [SHAPES.md](SHAPES.md).

## Result

- **Code checks:** ${clean} of ${main.length} sessions with no problems; ${ordered} of ${main.length} in the shape's exact order and phases.
- **Awkward runs:** ${awkward.filter((x) => x.check && !x.check.problems.length).length} of ${awkward.length} with no problems.
- **Tokens:** ${tokens.p.toLocaleString("en-GB")} in, ${tokens.c.toLocaleString("en-GB")} out.
- **Pass mark:** at least 20 of the 24 need no change to the order, and every awkward run can be taught. The code checks are half of it; fill in the last column after reading each session.

## The 24

${head}
${main.map(row).join("\n")}

## The awkward runs

${head}
${awkward.map(row).join("\n")}

## Each session

${detail.join("\n")}`;
}

const results = await run();
if (!results.length) {
  console.log("Nothing to report.");
  process.exit(1);
}
writeFileSync(REPORT, report(results));
console.log(`\nWritten ${REPORT}`);
process.exit(0);
