import { test } from "node:test";
import assert from "node:assert/strict";
import { isTestCopy, SITE_HOST } from "./siteAddress";

test("learners are always sent to the college address", () => {
  assert.equal(SITE_HOST, "screend.online");
  assert.equal(isTestCopy("screend.online"), false);
  // The old address is not a test copy either: its links send people to the new one.
  assert.equal(isTestCopy("digitallearningportal.online"), false);
  assert.equal(isTestCopy("play-anywhere.lovable.app"), false);
});

test("a developer's machine and Lovable's preview keep their own address", () => {
  assert.equal(isTestCopy("localhost"), true);
  assert.equal(isTestCopy("id-preview--3b68b998.lovable.app"), true);
  assert.equal(isTestCopy("3b68b998.lovableproject.com"), true);
});
