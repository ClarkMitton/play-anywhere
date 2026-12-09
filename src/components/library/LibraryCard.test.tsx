import { test } from "node:test";
import assert from "node:assert/strict";
import { renderToStaticMarkup } from "react-dom/server";
import { FEATURE_LIMIT, LessonCard } from "./LibraryCard";
import type { LibraryLesson } from "@/lib/library";

const lesson = (featured: boolean) =>
  ({ id: "a", title: "Fire safety", description: "", estimated_duration_mins: 45, category: "Health", level: null, delivery: null, featured, archived: false }) as unknown as LibraryLesson;

test("the feature star is on a card only when an admin passes a handler, and shows the state", () => {
  const none = renderToStaticMarkup(<LessonCard lesson={lesson(false)} onOpen={() => {}} />);
  assert.ok(!/Feature Fire safety|Unfeature/.test(none), "staff see no star");
  const off = renderToStaticMarkup(<LessonCard lesson={lesson(false)} onOpen={() => {}} onToggleFeatured={() => {}} />);
  assert.match(off, /aria-label="Feature Fire safety"/);
  assert.match(off, /aria-pressed="false"/);
  assert.match(off, /☆/);
  const on = renderToStaticMarkup(<LessonCard lesson={lesson(true)} onOpen={() => {}} onToggleFeatured={() => {}} />);
  assert.match(on, /aria-label="Unfeature Fire safety"/);
  assert.match(on, /aria-pressed="true"/);
  assert.match(on, /★/);
  // The star is a sibling of the card's button, never inside it (a button cannot hold a button).
  assert.equal((on.match(/<button/g) ?? []).length, 2);
  assert.equal(FEATURE_LIMIT, 5);
});
