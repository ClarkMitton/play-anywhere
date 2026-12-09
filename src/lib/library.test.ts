import { test } from "node:test";
import assert from "node:assert/strict";
import {
  ALL_SUBJECTS,
  fitsLength,
  groupByPhase,
  isFiltering,
  learnersDo,
  stepKind,
  matchesFilters,
  mostRun,
  phaseMinutes,
  pickCovers,
  quietLine,
  termStart,
  type LibraryLesson,
} from "./library";
import type { ContentDef } from "@/types/slot";

const lesson = (over: Partial<LibraryLesson> = {}): LibraryLesson => ({
  id: "a",
  title: "ESOL Past Simple: Who Ate the Cake?",
  description: "Regular and irregular verbs",
  estimated_duration_mins: 60,
  category: "ESOL",
  level: "Entry 2 & 3",
  featured: false,
  archived: false,
  ...over,
});

test("length bands", () => {
  assert.equal(fitsLength(45, "45 minutes or less"), true);
  assert.equal(fitsLength(46, "45 minutes or less"), false);
  assert.equal(fitsLength(60, "About an hour"), true);
  assert.equal(fitsLength(75, "About an hour"), true);
  assert.equal(fitsLength(90, "Longer"), true);
  assert.equal(fitsLength(90, "Any length"), true);
});

test("search needs every word, anywhere in title, description, subject or level", () => {
  const l = lesson();
  assert.equal(matchesFilters(l, "", ALL_SUBJECTS, "Any length"), true);
  assert.equal(matchesFilters(l, "cake verbs", ALL_SUBJECTS, "Any length"), true);
  assert.equal(matchesFilters(l, "CAKE entry", ALL_SUBJECTS, "Any length"), true);
  assert.equal(matchesFilters(l, "cake biscuits", ALL_SUBJECTS, "Any length"), false);
  assert.equal(matchesFilters(l, "", "SEND", "Any length"), false);
  assert.equal(matchesFilters(l, "", "ESOL", "Longer"), false);
  assert.equal(matchesFilters(lesson({ category: null }), "", "ESOL", "Any length"), false);
});

test("filtering is on when any filter is set", () => {
  assert.equal(isFiltering("", ALL_SUBJECTS, "Any length"), false);
  assert.equal(isFiltering("  ", ALL_SUBJECTS, "Any length"), false);
  assert.equal(isFiltering("x", ALL_SUBJECTS, "Any length"), true);
  assert.equal(isFiltering("", "ESOL", "Any length"), true);
  assert.equal(isFiltering("", ALL_SUBJECTS, "Longer"), true);
});

test("term starts", () => {
  assert.equal(termStart(new Date(2026, 11, 8)).toDateString(), new Date(2026, 8, 1).toDateString());
  assert.equal(termStart(new Date(2027, 1, 2)).toDateString(), new Date(2027, 0, 1).toDateString());
  assert.equal(termStart(new Date(2027, 4, 2)).toDateString(), new Date(2027, 3, 15).toDateString());
  assert.equal(termStart(new Date(2027, 7, 31)).toDateString(), new Date(2027, 3, 15).toDateString());
});

test("most run: most first, never-run left out, ties by title", () => {
  const list = [lesson({ id: "a", title: "B" }), lesson({ id: "b", title: "A" }), lesson({ id: "c", title: "C" })];
  assert.deepEqual(mostRun(list, { a: 3, b: 3, c: 0 }).map((l) => l.id), ["b", "a"]);
});

test("quiet line leaves out what is not set", () => {
  assert.equal(quietLine(lesson()), "60 min · Entry 2 & 3 · ESOL");
  assert.equal(quietLine(lesson({ level: null, category: null })), "60 min");
});

test("covers skip a Standing by first slide", () => {
  const img = { type: "image", url: "x.jpg" } as unknown as ContentDef;
  const wait = { type: "waiting" } as unknown as ContentDef;
  const covers = pickCovers([
    { lesson_id: "a", order_index: 1, host_content: img },
    { lesson_id: "a", order_index: 0, host_content: wait },
    { lesson_id: "b", order_index: 0, host_content: null },
  ]);
  assert.deepEqual(Object.keys(covers), ["a"]);
  assert.equal((covers.a as unknown as { url: string }).url, "x.jpg");
});

test("covers skip an empty text slide (it drew a card that just said Text)", () => {
  const empty = { type: "text_slide", text: "" } as unknown as ContentDef;
  const words = { type: "text_slide", text: "SEND 3 · 60 minutes" } as unknown as ContentDef;
  const covers = pickCovers([
    { lesson_id: "a", order_index: 0, host_content: empty },
    { lesson_id: "a", order_index: 1, host_content: words },
  ]);
  assert.equal((covers.a as unknown as { text: string }).text, "SEND 3 · 60 minutes");
});

test("running order groups by LEAD in order, other last", () => {
  const groups = groupByPhase([
    { lead_phase: "Apply" },
    { lead_phase: "Launch" },
    { lead_phase: null },
    { lead_phase: "Launch" },
  ]);
  assert.deepEqual(groups.map((g) => g.phase), ["Launch", "Apply", "Other"]);
  assert.deepEqual(groups[0].slots.map((s) => s.index), [1, 3]);
});

test("phase minutes", () => {
  const m = phaseMinutes([
    { lead_phase: "Launch", duration_mins: 3 },
    { lead_phase: "Launch", duration_mins: 2 },
    { lead_phase: "Demonstrate", duration_mins: 4 },
    { lead_phase: null, duration_mins: 9 },
  ]);
  assert.deepEqual(m.map((x) => x.mins), [5, 0, 0, 4]);
});

test("a step's kind: stored by Create first, else from the screens", () => {
  assert.equal(stepKind({ type: "designed_slide" }, null, "paper"), "paper");
  assert.equal(stepKind({ type: "designed_slide" }, null, "nonsense"), "slide");
  assert.equal(stepKind({ type: "youtube" }, { type: "waiting" }), "video");
  assert.equal(stepKind({ type: "designed_slide" }, { type: "multiple_choice" }), "check");
  assert.equal(stepKind({ type: "designed_slide" }, { type: "word_cloud" }), "activity");
  assert.equal(stepKind({ type: "host_timer" }, null), "talk");
  assert.equal(stepKind(null, null), "slide");
});

test("what learners do, in a line", () => {
  assert.equal(learnersDo({ type: "voting", question: "Which is safest?" }), "Vote: Which is safest?");
  assert.equal(learnersDo({ type: "question_round", questions: [1, 2, 3, 4, 5] }), "Answer the questions (5 questions)");
  assert.equal(learnersDo(null), "On screen");
});
