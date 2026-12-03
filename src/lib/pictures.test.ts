import { test } from "node:test";
import assert from "node:assert/strict";
import { fitWithin, PICTURE_RULES, renamedFor } from "./pictures";

test("a phone photo is fitted to the screen it is shown on, never enlarged", () => {
  assert.deepEqual(fitWithin(4032, 3024, PICTURE_RULES.host.maxPx), { w: 1920, h: 1440 });
  assert.deepEqual(fitWithin(3024, 4032, PICTURE_RULES.learner.maxPx), { w: 960, h: 1280 });
  assert.deepEqual(fitWithin(800, 600, 1920), { w: 800, h: 600 });
});

test("the shrunk copy gets the right file ending", () => {
  assert.equal(renamedFor("Surgery photo.HEIC.png", "image/jpeg"), "Surgery photo.HEIC.jpg");
  assert.equal(renamedFor("logo.png", "image/webp"), "logo.webp");
  assert.equal(renamedFor("noext", "image/jpeg"), "noext.jpg");
});
