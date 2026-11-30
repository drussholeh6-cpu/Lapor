const assert = require('node:assert/strict');
const { after, before, beforeEach, test } = require('node:test');
const express = require('express');
const { registerGlobalMiddleware } = require('../core/middleware');
const chatRoutes = require('../routes/chatRoutes');

const originalFetch = global.fetch;
const originalApiKey = process.env.GEMINI_API_KEY;
const originalModel = process.env.GEMINI_MODEL;
const app = express();
let server;
let baseUrl;
let providerFetch;

registerGlobalMiddleware(app);
app.use('/api/chat', chatRoutes);
app.use((error, req, res, next) => {
  res.status(error.status || 500).json({ message: error.message, code: error.code });
});

before(async () => {
  server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;

  global.fetch = (input, options) => {
    const url = new URL(input);
    if (url.hostname === 'generativelanguage.googleapis.com') {
      return providerFetch(input, options);
    }
    return originalFetch(input, options);
  };
});

beforeEach(() => {
  process.env.GEMINI_API_KEY = 'test-gemini-key';
  process.env.GEMINI_MODEL = 'gemini-test';
  providerFetch = async () => {
    throw new Error('Unexpected Gemini request');
  };
});

after(async () => {
  global.fetch = originalFetch;
  if (originalApiKey === undefined) delete process.env.GEMINI_API_KEY;
  else process.env.GEMINI_API_KEY = originalApiKey;
  if (originalModel === undefined) delete process.env.GEMINI_MODEL;
  else process.env.GEMINI_MODEL = originalModel;
  await new Promise((resolve) => server.close(resolve));
});

test('reports whether the assistant is configured without returning its key', async () => {
  delete process.env.GEMINI_API_KEY;
  const response = await originalFetch(`${baseUrl}/api/chat/status`);

  assert.equal(response.status, 200);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.deepEqual(await response.json(), { available: false });
});

test('returns an explicit unavailable response when the server key is missing', async () => {
  delete process.env.GEMINI_API_KEY;
  const response = await originalFetch(`${baseUrl}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message: 'Bagaimana membuat aduan?' }),
  });

  assert.equal(response.status, 503);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.equal((await response.json()).code, 'CHAT_UNAVAILABLE');
});

test('rejects empty and overlong messages without calling Gemini', async () => {
  const emptyResponse = await originalFetch(`${baseUrl}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message: '  ' }),
  });
  const longResponse = await originalFetch(`${baseUrl}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message: 'a'.repeat(601) }),
  });

  assert.equal(emptyResponse.status, 400);
  assert.equal(longResponse.status, 400);
});

test('sends the configured key only to Gemini and returns its text response', async () => {
  let providerUrl;
  let providerRequest;
  let providerHeaders;
  providerFetch = async (input, options) => {
    providerUrl = new URL(input);
    providerRequest = JSON.parse(options.body);
    providerHeaders = options.headers;
    return new Response(JSON.stringify({
      candidates: [{ content: { parts: [{ text: 'Gunakan menu Buat aduan.' }] } }],
    }), { status: 200, headers: { 'Content-Type': 'application/json' } });
  };

  const response = await originalFetch(`${baseUrl}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message: 'Bagaimana membuat aduan?' }),
  });
  const result = await response.json();

  assert.equal(response.status, 200);
  assert.deepEqual(result, { reply: 'Gunakan menu Buat aduan.' });
  assert.equal(providerUrl.searchParams.has('key'), false);
  assert.equal(providerHeaders['x-goog-api-key'], 'test-gemini-key');
  assert.equal(providerUrl.pathname.endsWith('/gemini-test:generateContent'), true);
  assert.equal(providerRequest.contents[0].parts[0].text, 'Bagaimana membuat aduan?');
  assert.equal(JSON.stringify(result).includes('test-gemini-key'), false);
});

test('uses the supported default model when no model is configured', async () => {
  delete process.env.GEMINI_MODEL;
  let providerPath;
  providerFetch = async (input) => {
    providerPath = new URL(input).pathname;
    return new Response(JSON.stringify({
      candidates: [{ content: { parts: [{ text: 'Jawaban.' }] } }],
    }), { status: 200, headers: { 'Content-Type': 'application/json' } });
  };

  const response = await originalFetch(`${baseUrl}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message: 'Tanya layanan.' }),
  });

  assert.equal(response.status, 200);
  assert.equal(providerPath.endsWith('/gemini-4-hydrogen:generateContent'), true);
});

test('retries a transient Gemini 503 and returns the recovered response', async () => {
  let attempts = 0;
  providerFetch = async () => {
    attempts += 1;
    if (attempts === 1) return new Response('Unavailable', { status: 503 });
    return new Response(JSON.stringify({
      candidates: [{ content: { parts: [{ text: 'Jawaban.' }] } }],
    }), { status: 200, headers: { 'Content-Type': 'application/json' } });
  };

  const response = await originalFetch(`${baseUrl}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message: 'Tanya layanan.' }),
  });

  assert.equal(response.status, 200);
  assert.equal(attempts, 2);
  assert.deepEqual(await response.json(), { reply: 'Jawaban.' });
});
