import { test } from "node:test";
import assert from "node:assert/strict";
import { personName, safeNext } from "./account";

test("after sign-in, only same-site paths are followed", () => {
  assert.equal(safeNext("/admin"), "/admin");
  assert.equal(safeNext("/preview/abc?x=1"), "/preview/abc?x=1");
  assert.equal(safeNext(undefined), "/staff");
  assert.equal(safeNext("https://evil.example"), "/staff");
  assert.equal(safeNext("//evil.example"), "/staff");
  assert.equal(safeNext("javascript:alert(1)"), "/staff");
});

test("a person's name falls back to their email", () => {
  assert.equal(personName({ display_name: "Clark Mitton", email: "c.mitton@x.ac.uk" }), "Clark Mitton");
  assert.equal(personName({ display_name: "  ", email: "c.mitton@x.ac.uk" }), "c.mitton");
  assert.equal(personName({}), "Unknown");
});
