import { test } from "node:test";
import assert from "node:assert/strict";
import { slidePayload, slideState } from "./slideState";

const slot = {
  id: "s1",
  screen_delay_secs: 5,
  tablet_grouping: "teams",
  host_content: { type: "word_cloud" },
  screen1_content: { type: "word_cloud" },
  screen2_content: { type: "waiting" },
};

test("a slide keeps its grouping, delay and shared word cloud key", () => {
  const state = slideState(slot, 3);
  assert.equal(state.tablet_grouping, "teams");
  assert.equal(state.screen_delay_secs, 5);
  assert.deepEqual(state.indices, { host: 3, screen1: 3, screen2: 3 });
  assert.deepEqual(state.slot.screen1, { type: "word_cloud", cloud_key: "s1" });
  assert.deepEqual(state.slot.screen2, { type: "waiting" });
});

test("tablets are told the grouping with the slide", () => {
  const payload = slidePayload({ rev: 7, status: "active", current_slot_index: 3, state: slideState(slot, 3) });
  assert.equal(payload.grouping, "teams");
  assert.equal(payload.rev, 7);
  assert.equal(payload.host_type, "word_cloud");
});

test("a missing slide shows standby", () => {
  assert.deepEqual(slideState(undefined, 0).slot.host, { type: "waiting" });
});
