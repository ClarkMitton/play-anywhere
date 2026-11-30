import { test } from "node:test";
import assert from "node:assert/strict";
import { filterLessons, hasLevels } from "./categories";
const L = [
  { id: 1, category: "ESOL", level: "Entry 1" },
  { id: 2, category: "ESOL", level: "Entry 2 & 3" },
  { id: 3, category: "Library", level: null },
  { id: 4, category: null, level: null },
];
test("levels only for ESOL and SEND", () => {
  assert.equal(hasLevels("ESOL"), true);
  assert.equal(hasLevels("SEND"), true);
  assert.equal(hasLevels("Library"), false);
});
test("All shows every lesson", () => assert.equal(filterLessons(L, "All", "All").length, 4));
test("filters by category", () => assert.deepEqual(filterLessons(L, "ESOL", "All").map((l) => l.id), [1, 2]));
test("filters by level", () => assert.deepEqual(filterLessons(L, "ESOL", "Entry 1").map((l) => l.id), [1]));
test("Other is a category and Pre-entry is a level", async () => {
  const { CATEGORIES, LEVELS } = await import("./categories");
  assert.ok((CATEGORIES as readonly string[]).includes("Other"));
  assert.ok((LEVELS as readonly string[]).includes("Pre-entry"));
  assert.deepEqual(filterLessons([{ id: 9, category: "ESOL", level: "Pre-entry" }, ...L], "ESOL", "Pre-entry").map((l) => l.id), [9]);
});
