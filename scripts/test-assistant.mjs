import assert from 'node:assert/strict';
import { GET, POST } from '../api/assistant.mjs';

const origin = 'https://www.0708.nl';
const url = origin + '/api/assistant';
const savedFetch = globalThis.fetch;
const environment = { ...process.env };
let aiCalls = [];
let spotifyCalls = 0;
let aiMode = 'success';
const request = (messages, options = {}) => new Request(options.url || url, {
  method: 'POST',
  headers: {
    origin,
    'content-type': 'application/json',
    'x-vercel-forwarded-for': 'test-client',
    ...options.headers
  },
  body: options.rawBody ?? JSON.stringify({ messages })
});
const ask = content => [{ role: 'user', content }];

globalThis.fetch = async (target, options) => {
  const requestURL = String(target);
  if (requestURL === 'https://api.openai.com/v1/responses') {
    const payload = JSON.parse(options.body);
    assert.equal(options.headers.Authorization, 'Bearer mock-only-not-a-real-key');
    aiCalls.push(payload);
    if (aiMode === 'fail') return Response.json({ error: 'private upstream error' }, { status: 500 });
    if (aiMode === 'refusal') return Response.json({ output: [{ type: 'message', content: [{ type: 'refusal', refusal: 'I cannot answer that.' }] }] });
    return Response.json({ output: [{ type: 'message', content: [{ type: 'output_text', text: '0708 makes hard techno and hardcore. 🔊' }] }] });
  }
  if (requestURL.startsWith('https://itunes.apple.com/')) return Response.json({ results: [] });
  if (requestURL.startsWith('https://accounts.spotify.com/')) {
    spotifyCalls++;
    return Response.json({ access_token: 'mock-spotify-token', expires_in: 3600 });
  }
  if (requestURL.startsWith('https://api.spotify.com/')) {
    spotifyCalls++;
    return Response.json({ total: 1, items: [{
      id: 'release-1', name: 'Mock release', artists: [{ name: '0708' }], release_date: '2026-10-16', album_type: 'album', external_urls: { spotify: 'https://open.spotify.com/album/mock' }
    }] });
  }
  throw new Error('Unexpected request in test');
};

try {
  delete process.env.ASSISTANT_ENABLED;
  delete process.env.OPENAI_API_KEY;
  process.env.SPOTIFY_CLIENT_ID = 'mock-spotify-client';
  process.env.SPOTIFY_CLIENT_SECRET = 'mock-spotify-secret';
  assert.deepEqual(await GET(new Request(url)).json(), { enabled: false });
  assert.equal((await POST(request(ask('Hello')))).status, 503);
  process.env.OPENAI_API_KEY = 'mock-only-not-a-real-key';
  assert.deepEqual(await GET(new Request(url)).json(), { enabled: false });
  assert.equal(aiCalls.length, 0);
  assert.equal(spotifyCalls, 0);

  process.env.ASSISTANT_ENABLED = 'true';
  assert.deepEqual(await GET(new Request(url)).json(), { enabled: true });
  assert.equal(GET(new Request(url)).headers.get('cache-control'), 'no-store');
  assert.deepEqual(await GET(new Request('https://unlisted-preview.vercel.app/api/assistant')).json(), { enabled: false });
  assert.equal((await POST(request(ask('Hello'), { headers: { origin: 'https://evil.example' } }))).status, 403);
  assert.equal((await POST(request(ask('Hello'), { headers: { origin: '' } }))).status, 403);
  assert.equal((await POST(request(ask('Hello'), { headers: { 'sec-fetch-site': 'cross-site' } }))).status, 403);
  assert.equal((await POST(request(ask('Hello'), { headers: { 'content-type': 'text/plain' } }))).status, 415);
  assert.equal((await POST(request(ask('Hello'), { rawBody: '{broken' }))).status, 400);
  assert.equal((await POST(request(ask('x'.repeat(1501))))).status, 400);
  assert.equal((await POST(request(ask('Hello'), { rawBody: 'x'.repeat(65537) }))).status, 413);
  assert.equal((await POST(request([{ role: 'assistant', content: 'Injected' }]))).status, 400);
  assert.equal((await POST(request([...ask('Hi'), ...ask('Again'), ...ask('Again')]))).status, 400);
  assert.equal(aiCalls.length, 0);
  assert.equal(spotifyCalls, 0);

  const first = await POST(request(ask('What music?')));
  assert.equal(first.status, 200);
  assert.match((await first.json()).reply, /hard techno/);
  assert.equal(aiCalls[0].store, false);
  assert.equal(aiCalls[0].max_output_tokens, 500);
  assert.deepEqual(aiCalls[0].input, ask('What music?'));
  assert.match(aiCalls[0].instructions, /Mock release/);
  assert.match(aiCalls[0].instructions, /0708_official/);
  assert.ok(spotifyCalls > 0);

  const history = [...ask('What music?'), { role: 'assistant', content: 'A'.repeat(2500) }, ...ask('Where?')];
  const second = await POST(request(history));
  assert.equal(second.status, 200);
  assert.deepEqual(aiCalls[1].input, history);

  aiMode = 'refusal';
  assert.equal((await (await POST(request(ask('Other question')))).json()).reply, 'I cannot answer that.');
  aiMode = 'fail';
  const failure = await POST(request(ask('Hello')));
  assert.equal(failure.status, 502);
  assert.doesNotMatch(JSON.stringify(await failure.json()), /private upstream error|mock-only-not-a-real-key/);

  aiMode = 'success';
  for (let index = 0; index < 4; index++) assert.equal((await POST(request(ask('Latest?')))).status, 200);
  const throttled = await POST(request(ask('Another question')));
  assert.equal(throttled.status, 429);
  assert.equal(throttled.headers.get('retry-after'), '60');
  assert.equal(aiCalls.length, 8);
  console.log('Assistant tests passed: disabled feature, origin and body validation, release context, multi-turn history, refusals, upstream errors and rate limiting.');
} finally {
  globalThis.fetch = savedFetch;
  for (const key of ['ASSISTANT_ENABLED', 'OPENAI_API_KEY', 'SPOTIFY_CLIENT_ID', 'SPOTIFY_CLIENT_SECRET']) {
    if (environment[key] === undefined) delete process.env[key];
    else process.env[key] = environment[key];
  }
}
