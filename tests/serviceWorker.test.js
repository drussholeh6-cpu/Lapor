const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const test = require('node:test');

const source = fs.readFileSync(path.join(__dirname, '..', 'public', 'sw.js'), 'utf8');

function loadWorker({ caches, fetch } = {}) {
  const listeners = {};
  const self = {
    location: { origin: 'https://app.example.test' },
    clients: { claim: async () => {} },
    skipWaiting: async () => {},
    addEventListener: (type, listener) => { listeners[type] = listener; },
  };
  const workerCaches = caches || {
    match: async () => undefined,
    open: async () => ({ put: async () => {}, addAll: async () => {} }),
  };

  vm.runInNewContext(source, {
    URL,
    caches: workerCaches,
    fetch: fetch || (async () => new Response('network')),
    self,
  });

  return listeners;
}

function dispatchFetch(listener, request) {
  let responsePromise;
  let lifetimePromise;
  listener({
    request,
    respondWith: (response) => { responsePromise = Promise.resolve(response); },
    waitUntil: (promise) => { lifetimePromise = promise; },
  });
  return { responsePromise, lifetimePromise };
}

test('does not intercept or cache API and cross-origin requests', () => {
  let networkCalls = 0;
  const listeners = loadWorker({
    fetch: async () => {
      networkCalls += 1;
      return new Response('network');
    },
  });

  const apiRequest = dispatchFetch(listeners.fetch, {
    method: 'GET',
    url: 'https://app.example.test/api/chat/status',
  });
  const externalRequest = dispatchFetch(listeners.fetch, {
    method: 'GET',
    url: 'https://fonts.example.test/font.woff2',
  });

  assert.equal(apiRequest.responsePromise, undefined);
  assert.equal(apiRequest.lifetimePromise, undefined);
  assert.equal(externalRequest.responsePromise, undefined);
  assert.equal(networkCalls, 0);
});

test('serves cached static assets while updating the cache in the background', async () => {
  const listeners = loadWorker({
    caches: {
      match: async () => new Response('cached'),
      open: async () => ({ put: async () => {} }),
    },
    fetch: async () => new Response('fresh'),
  });

  const event = dispatchFetch(listeners.fetch, {
    method: 'GET',
    url: 'https://app.example.test/style.css',
  });

  assert.ok(event.responsePromise);
  assert.ok(event.lifetimePromise);
  assert.equal(await (await event.responsePromise).text(), 'cached');
  await event.lifetimePromise;
});

test('serves a fresh asset even when updating the cache fails', async () => {
  const listeners = loadWorker({
    caches: {
      match: async () => undefined,
      open: async () => ({ put: async () => { throw new Error('cache unavailable'); } }),
    },
    fetch: async () => new Response('fresh'),
  });
  const originalWarn = console.warn;
  console.warn = () => {};

  try {
    const event = dispatchFetch(listeners.fetch, {
      method: 'GET',
      url: 'https://app.example.test/style.css',
    });

    assert.equal(await (await event.responsePromise).text(), 'fresh');
    await event.lifetimePromise;
  } finally {
    console.warn = originalWarn;
  }
});

test('fails installation when a precache asset cannot be added', async () => {
  const listeners = loadWorker({
    caches: {
      open: async () => ({
        addAll: async () => { throw new Error('asset unavailable'); },
      }),
    },
  });
  let installPromise;

  listeners.install({
    waitUntil: (promise) => { installPromise = promise; },
  });

  await assert.rejects(installPromise, /asset unavailable/);
});
