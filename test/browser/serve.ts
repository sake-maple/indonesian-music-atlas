// The whole site on test/data, for the browser tests: its own database, the API, and the built pages.
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import pg from 'pg';
import { build, preview, type Plugin } from 'vite';
import { buildApi } from '../../src/api.ts';
import { buildPages } from '../../src/pages.ts';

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
  // As if the newest 60 releases on Discogs were new this month.
  const lines = readFileSync(join(dir, 'data/releases.jsonl'), 'utf8').trim().split('\n'),
    newest = lines.map((l) => JSON.parse(l).id as number).sort((a, b) => b - a)[59]!;
  writeFileSync(join(dir, 'data/previous.jsonl'), lines.filter((l) => JSON.parse(l).id < newest).join('\n'));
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
process.env.VERCEL = '1'; // so that the site counts visits, as on Vercel. Here nobody answers, unless a test does
await build({ root: join(root, 'web'), logLevel: 'warn' });
const dist = join(root, 'web/dist'),
  answer = buildPages(db, readFileSync(join(dist, 'index.html'), 'utf8'));
/** As on Vercel: a file if there is one, then the API, then api/page.ts. */
const pages: Plugin = {
  name: 'pages',
  configurePreviewServer(server) {
    server.middlewares.use(async (req, res, next) => {
      const path = req.url!.split('?')[0]!;
      if (path === '/' || path.startsWith('/api/') || existsSync(join(dist, path))) return next();
      const { status, type, body } = await answer(req.url!);
      res.writeHead(status, { 'content-type': type }).end(body);
    });
  },
};
await preview({
  plugins: [pages],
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
