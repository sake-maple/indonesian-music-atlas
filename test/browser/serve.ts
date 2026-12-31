// The whole site on test/data, for the browser tests: its own database, the API, and the built pages.
import { execFileSync } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import pg from 'pg';
import { build, preview } from 'vite';
import { buildApi } from '../../src/api.ts';

const NAME = 'indonesian_music_atlas_browser_test',
  root = resolve(import.meta.dirname, '../..'),
  dir = mkdtempSync(join(tmpdir(), 'atlas-'));
const admin = async (...queries: string[]) => {
  const client = new pg.Client('postgres://localhost/postgres');
  await client.connect();
  try {
    for (const q of queries) await client.query(q);
  } finally {
    await client.end();
  }
};
await admin(`drop database if exists ${NAME} with (force)`, `create database ${NAME}`);
try {
  // db:load reads data/ in the folder it runs in
  for (const path of ['db', 'src', 'web/src/lib', 'package.json'])
    cpSync(join(root, path), join(dir, path), { recursive: true });
  cpSync(join(root, 'test/data'), join(dir, 'data'), { recursive: true });
  symlinkSync(join(root, 'node_modules'), join(dir, 'node_modules'));
  execFileSync('npm', ['run', '--silent', 'db:load'], {
    cwd: dir,
    env: { ...process.env, PGDATABASE: NAME },
    stdio: ['ignore', 'ignore', 'inherit'],
  });
} finally {
  rmSync(dir, { recursive: true, force: true });
}

const db = new pg.Pool({ connectionString: `postgres://localhost/${NAME}` });
db.on('error', () => {}); // the forced drop below cuts the connections off
const app = buildApi(db);
process.env.API_URL = await app.listen({ host: '127.0.0.1', port: 0 });
const { headers } = JSON.parse(readFileSync(join(root, 'vercel.json'), 'utf8')).headers[0]; // as on the live site
await build({ root: join(root, 'web'), logLevel: 'warn' });
await preview({
  root: join(root, 'web'),
  logLevel: 'warn',
  preview: {
    port: Number(process.env.PORT),
    strictPort: true,
    host: '127.0.0.1',
    headers: Object.fromEntries(headers.map((h: { key: string; value: string }) => [h.key, h.value])),
  },
});

process.removeAllListeners('SIGTERM'); // Vite's own would exit before the database is gone
for (const signal of ['SIGINT', 'SIGTERM'] as const)
  process.once(signal, async () => {
    await admin(`drop database if exists ${NAME} with (force)`);
    process.exit();
  });
