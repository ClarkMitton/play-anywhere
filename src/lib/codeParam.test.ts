import { test } from "node:test";
import assert from "node:assert/strict";
import { codeParam } from "./codeParam";

test("a code from the address comes back as text", () => {
  assert.equal(codeParam("482913"), "482913");
  assert.equal(codeParam(482913), "482913"); // what the router hands over
  assert.equal(codeParam("ABC123"), "ABC123"); // an old letter code
  assert.equal(codeParam(" 123456 "), "123456");
});

test("anything else is ignored", () => {
  assert.equal(codeParam(undefined), undefined);
  assert.equal(codeParam(""), undefined);
  assert.equal(codeParam(12.5), undefined);
  assert.equal(codeParam(-3), undefined);
  assert.equal(codeParam({ code: 1 }), undefined);
});
