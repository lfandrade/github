import http from 'node:http';
import { readFileSync } from 'node:fs';

const pkg = JSON.parse(
  readFileSync(new URL('../package.json', import.meta.url), 'utf-8')
);

function sendJson(res, statusCode, payload) {
  const body = JSON.stringify(payload, null, 2);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
  });
  res.end(body);
}

export function createApp(env = process.env) {
  const startedAt = Date.now();

  return http.createServer((req, res) => {
    const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);

    if (req.method === 'GET' && url.pathname === '/') {
      return sendJson(res, 200, {
        name: pkg.name,
        message: 'GitHub Actions Lab API está no ar!',
        endpoints: ['/', '/health', '/info'],
      });
    }

    if (req.method === 'GET' && url.pathname === '/health') {
      return sendJson(res, 200, {
        status: 'ok',
        uptimeSeconds: Math.floor((Date.now() - startedAt) / 1000),
      });
    }

    if (req.method === 'GET' && url.pathname === '/info') {
      return sendJson(res, 200, {
        version: pkg.version,
        node: process.version,
        env: env.APP_ENV || 'local',
        commit: env.APP_COMMIT || 'dev',
        deployedAt: env.DEPLOYED_AT || 'local',
      });
    }

    return sendJson(res, 404, {
      error: 'Not Found',
      path: url.pathname,
    });
  });
}
