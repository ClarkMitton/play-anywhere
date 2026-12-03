import { test } from "node:test";
import assert from "node:assert/strict";
import { fetchAll } from "./paging";

const rows = Array.from({ length: 2345 }, (_, i) => i);

// Behaves like the API: returns at most `cap` rows of the range asked for.
const server = (cap: number) => async (from: number, to: number) => ({
  data: rows.slice(from, Math.min(to + 1, from + cap)),
  error: null,
});

test("reads past the first 1,000 rows", async () => {
  const { data, error } = await fetchAll(server(1000));
  assert.equal(error, null);
  assert.deepEqual(data, rows);
});

test("is right when the server's page limit is lower than ours", async () => {
  const { data } = await fetchAll(server(300));
  assert.deepEqual(data, rows);
});

test("stops on an error and keeps what it had", async () => {
  let calls = 0;
  const { data, error } = await fetchAll(async (from, to) => {
    calls++;
    return calls === 2 ? { data: null, error: new Error("boom") } : { data: rows.slice(from, to + 1), error: null };
  });
  assert.equal(data.length, 1000);
  assert.ok(error instanceof Error);
});

test("an empty table gives an empty list", async () => {
  const { data } = await fetchAll(async () => ({ data: [], error: null }));
  assert.deepEqual(data, []);
});
