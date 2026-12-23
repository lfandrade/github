import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/app.js';

async function withServer(env, fn) {
  const server = createApp(env);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    await fn(baseUrl);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

test('GET / retorna metadados da API', async () => {
  await withServer({}, async (baseUrl) => {
    const res = await fetch(`${baseUrl}/`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.name, 'github-actions-lab');
    assert.ok(Array.isArray(body.endpoints));
  });
});

test('GET /health retorna status ok', async () => {
  await withServer({}, async (baseUrl) => {
    const res = await fetch(`${baseUrl}/health`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.status, 'ok');
    assert.equal(typeof body.uptimeSeconds, 'number');
  });
});

test('GET /info reflete variáveis de ambiente de deploy', async () => {
  const customEnv = {
    APP_ENV: 'production',
    APP_COMMIT: 'abc1234',
    DEPLOYED_AT: '2026-01-01T00:00:00Z',
  };

  await withServer(customEnv, async (baseUrl) => {
    const res = await fetch(`${baseUrl}/info`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.env, 'production');
    assert.equal(body.commit, 'abc1234');
    assert.equal(body.deployedAt, '2026-01-01T00:00:00Z');
  });
});

test('GET /rota-inexistente retorna 404', async () => {
  await withServer({}, async (baseUrl) => {
    const res = await fetch(`${baseUrl}/nao-existe`);
    assert.equal(res.status, 404);
    const body = await res.json();
    assert.equal(body.error, 'Not Found');
  });
});
