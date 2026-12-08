import { test } from "node:test";
import assert from "node:assert/strict";
import { isInsideApp, nameFromUrl, printedKind, printedPath, readPrintedResources, totalPages } from "./printedResources";

test("reads a stored list, dropping anything without an address and old in-app packs", () => {
  const list = readPrintedResources([
    { title: "Ranking cards", url: "https://x.supabase.co/storage/v1/object/public/lesson-media/lessons/a/cards.pdf", pages: 3 },
    { url: "/lessons/pws1-safeguarding/printables.pdf", pages: null },
    { url: "https://x.supabase.co/storage/v1/object/public/lesson-media/lessons/a/printables.pdf", pages: null },
    { title: "No address" },
    null,
    "nonsense",
  ]);
  assert.equal(list.length, 2);
  assert.deepEqual(list[0], { title: "Ranking cards", url: list[0].url, pages: 3 });
  assert.equal(list[1].title, "printables.pdf");
  assert.equal(list[1].pages, null);
});

test("nothing stored (before script 14) reads as an empty list", () => {
  assert.deepEqual(readPrintedResources(undefined), []);
  assert.deepEqual(readPrintedResources({}), []);
});

test("addresses", () => {
  assert.equal(isInsideApp("/lessons/x.pdf"), true);
  assert.equal(isInsideApp("https://x/lesson-media/x.pdf"), false);
  assert.equal(printedKind("https://x/a.PDF?t=1"), "pdf");
  assert.equal(printedKind("a.jpg"), "image");
  assert.equal(printedKind("a.html"), "other");
  assert.equal(nameFromUrl("https://x/lessons/a/printed-1765200000000-Duty_rota.pdf"), "printed-1765200000000-Duty_rota.pdf");
  assert.equal(nameFromUrl("https://x/lessons/a/1765200000000_Duty_rota.pdf"), "Duty_rota.pdf");
});

test("pages and paths", () => {
  assert.equal(totalPages([{ title: "a", url: "a", pages: 4 }, { title: "b", url: "b", pages: null }]), 5);
  assert.equal(printedPath("L1", "Ranking cards (cut).pdf", 42), "lessons/L1/printed-42-Ranking_cards__cut_.pdf");
});
