import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';

const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf-8'));

rmSync('dist', { recursive: true, force: true });
mkdirSync('dist', { recursive: true });

cpSync('src', 'dist/src', { recursive: true });
cpSync('package.json', 'dist/package.json');

const buildInfo = {
  name: pkg.name,
  version: pkg.version,
  commit: (process.env.GITHUB_SHA || 'local').slice(0, 7),
  builtAt: new Date().toISOString(),
  node: process.version,
};

writeFileSync('dist/build-info.json', JSON.stringify(buildInfo, null, 2) + '\n', 'utf-8');
console.log('[build] Artefato de produção gerado em dist/:', buildInfo);
