import { test } from 'node:test';
import assert from 'node:assert/strict';
import { clock, formatTranscript, isoDurationSeconds, videosForModel } from './videos.ts';

test('YouTube lengths become seconds and clock times', () => {
  assert.equal(isoDurationSeconds('PT4M13S'), 253);
  assert.equal(isoDurationSeconds('PT1H2M'), 3720);
  assert.equal(isoDurationSeconds('nonsense'), 0);
  assert.equal(clock(253), '4:13');
  assert.equal(clock(3725), '1:02:05');
});

test('captions are grouped into timed lines of about 20 seconds', () => {
  const text = formatTranscript([
    { text: 'Fire extinguishers come', offset: 0 },
    { text: 'in five types.', offset: 4000 },
    { text: '[Music]', offset: 9000 },
    { text: 'Water is red.', offset: 21000 },
    { text: 'Foam is cream.', offset: 26000 },
  ]);
  assert.equal(text, '[0:00] Fire extinguishers come in five types.\n[0:21] Water is red. Foam is cream.');
});

test('a long transcript is cut and says so', () => {
  const segments = Array.from({ length: 200 }, (_, i) => ({ text: 'word '.repeat(20), offset: i * 20000 }));
  const text = formatTranscript(segments, 500);
  assert.ok(text.length < 600);
  assert.match(text, /only the first part is shown/);
});

test('a search with nothing readable tells the model not to suggest a clip', () => {
  assert.match(videosForModel({ videos: [], note: 'Searched YouTube for "x": read 0 transcripts' }), /No clips to suggest/);
});

// ── The transcript services, tried in turn (transcripts.ts) ──

import { newChain, parseSocialKit, parseSupadata, parseTranscriptApi, PROVIDERS, readTranscriptChain, TranscriptServiceRefused } from './transcripts.ts';

const json = (status, body, headers = {}) => new Response(JSON.stringify(body), { status, headers });
const keys = { Supadata: 'a', SocialKit: 'b', TranscriptAPI: 'c' };
const URL1 = 'https://www.youtube.com/watch?v=abcdefghijk';

test('each service\'s reply becomes caption lines in milliseconds', () => {
  assert.deepEqual(parseSupadata({ content: [{ text: 'Hi', offset: 8150, duration: 1200 }] }), [{ text: 'Hi', offset: 8150 }]);
  assert.deepEqual(parseSocialKit({ success: true, data: { transcriptSegments: [{ text: 'Hi', start: 8.15, duration: 1.2 }] } }), [{ text: 'Hi', offset: 8150 }]);
  assert.deepEqual(parseTranscriptApi({ transcript: [{ text: 'Hi', start: 8.15, duration: 1.2 }] }), [{ text: 'Hi', offset: 8150 }]);
  for (const f of [parseSupadata, parseSocialKit, parseTranscriptApi]) assert.equal(f({}), null);
});

test('a service that is out of credit is skipped and the next one reads the video', async () => {
  const asked = [];
  const f = async (url) => {
    asked.push(new URL(url).host);
    if (url.includes('supadata')) return json(429, { error: 'limit-exceeded', upgradeUrl: 'https://supadata.ai/pricing' });
    return json(200, { success: true, data: { transcriptSegments: [{ text: 'Fire needs three things.', start: 2, duration: 4 }] } });
  };
  const state = newChain();
  const got = await readTranscriptChain(URL1, { keys, state, f, sleep: async () => {} });
  assert.deepEqual(got, [{ text: 'Fire needs three things.', offset: 2000 }]);
  assert.deepEqual(asked, ['api.supadata.ai', 'api.socialkit.dev']);
  assert.ok(state.refused.has('Supadata'));
  // The next video does not ask Supadata again.
  asked.length = 0;
  await readTranscriptChain(URL1, { keys, state, f, sleep: async () => {} });
  assert.deepEqual(asked, ['api.socialkit.dev']);
});

test('a one-a-second limit waits a moment and asks again; a video with no captions stops the chain', async () => {
  let calls = 0;
  let waited = 0;
  const f = async (url) => {
    if (url.includes('supadata')) return ++calls === 1 ? json(429, { error: 'limit-exceeded' }) : json(206, { error: 'transcript-unavailable' });
    throw new Error('the other services are not asked about a video with no captions');
  };
  const got = await readTranscriptChain(URL1, { keys, state: newChain(), f, sleep: async (ms) => { waited += ms; } });
  assert.equal(got, null);
  assert.equal(calls, 2);
  assert.ok(waited >= 1000);
});

test('when every service refuses, or none has a key, it says so in plain words', async () => {
  const f = async () => json(402, {});
  await assert.rejects(
    () => readTranscriptChain(URL1, { keys, state: newChain(), f, sleep: async () => {} }),
    (e) => e instanceof TranscriptServiceRefused && /Supadata: refused.*SocialKit: refused.*TranscriptAPI: refused/.test(e.message),
  );
  await assert.rejects(
    () => readTranscriptChain(URL1, { keys: { Supadata: null, SocialKit: null, TranscriptAPI: null }, state: newChain(), f }),
    (e) => e instanceof TranscriptServiceRefused && /no key saved/.test(e.message),
  );
  assert.deepEqual(PROVIDERS.map((p) => p.name), ['Supadata', 'SocialKit', 'TranscriptAPI']);
});
