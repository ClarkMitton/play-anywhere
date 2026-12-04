import { test } from "node:test";
import assert from "node:assert/strict";
import { lessonFileName, makeLessonFile, readLessonFile } from "./lessonFile";

const T = "3f2b1c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d";
const L = "9a8b7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d";

test("a lesson file made by an admin reads back", () => {
  const f = makeLessonFile(T, L, "Patient Zero", new Date("2026-12-04T10:00:00Z"));
  const r = readLessonFile(JSON.stringify(f));
  assert.ok(!("error" in r));
  if (!("error" in r)) {
    assert.equal(r.ticket, T);
    assert.equal(r.lesson_id, L);
    assert.equal(r.made, "2026-12-04");
  }
});

test("other files are turned away with a plain reason", () => {
  assert.match((readLessonFile("hello") as { error: string }).error, /isn't a lesson file/);
  assert.match((readLessonFile(JSON.stringify({ format: "x" })) as { error: string }).error, /isn't a lesson file/);
  const bad = { ...makeLessonFile(T, L, "x"), ticket: "not-a-ticket" };
  assert.match((readLessonFile(JSON.stringify(bad)) as { error: string }).error, /damaged/);
});

test("file names come from the title", () => {
  assert.equal(lessonFileName("Patient Zero: Cross Infection!"), "patient-zero-cross-infection.dlp");
  assert.equal(lessonFileName("???"), "lesson.dlp");
});
