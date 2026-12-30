import pg from 'pg';
import { buildApi } from './api.ts';

const db = new pg.Pool({
  connectionString: process.env.DATABASE_URL ?? 'postgres://localhost/indonesian_music_atlas',
  statement_timeout: 5000,
});
const app = buildApi(db, { logger: true });
app.addHook('onClose', () => db.end());
for (const signal of ['SIGINT', 'SIGTERM'] as const) process.once(signal, () => void app.close());
await app.listen({ host: process.env.HOST ?? '127.0.0.1', port: Number(process.env.PORT ?? 3100) });
