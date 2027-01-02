// What the functions on Vercel write down about a request, with a made-up Vercel around them.
import assert from 'node:assert/strict';
import { createServer, get, request, type IncomingMessage, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { mock, test } from 'node:test';
import type { Pool } from 'pg';
import { buildApi } from '../src/api.ts';
import { observed, routeIs } from '../src/observe.ts';
import { measured } from '../src/spans.ts';
import { kindOf } from '../web/src/lib/pages.ts';

interface Sent {
  name: string;
  traceId: string;
  spanId: string;
  parentSpanId?: string;
  status: { code: number };
}
/** Runs one request and returns the spans that Vercel has by the time the function is done, and the lines in its log. */
async function run(
  work: (req: IncomingMessage, res: ServerResponse) => unknown,
  send: (port: number) => void = (port) => get({ port }, (r) => r.resume()),
) {
  const reports: any[] = [];
  const rootSpanContext = { traceId: '0af7651916cd43dd8448eb211c80319c', spanId: 'b7ad6b7169203331', traceFlags: 1 };
  Object.assign(globalThis, {
    [Symbol.for('@vercel/request-context')]: {
      get: () => ({
        headers: {},
        url: '/',
        waitUntil: (p: unknown) => void (typeof p === 'function' && p()),
        telemetry: { rootSpanContext, reportSpans: (data: unknown) => reports.push(data) },
      }),
    },
  });
  const log = mock.method(console, 'log', () => {});
  try {
    await new Promise<void>((done, failed) => {
      const server = createServer(async (req, res) => {
        try {
          await observed(work)(req, res);
          done();
        } catch (err) {
          failed(err);
        } finally {
          server.close();
        }
      }).listen(0, '127.0.0.1', () => send((server.address() as AddressInfo).port));
    });
    const spans: Sent[] = reports.flatMap((r) =>
      r.resourceSpans.flatMap((x: any) => x.scopeSpans.flatMap((y: any) => y.spans)),
    );
    return { spans, all: JSON.stringify(reports), lines: log.mock.calls.map((c) => String(c.arguments[0])) };
  } finally {
    log.mock.restore();
    Reflect.deleteProperty(globalThis, Symbol.for('@vercel/request-context'));
  }
}

test('a slow request is in the traces with its queries, and has one line in the log', async () => {
  const { spans, lines } = await run(async (_req, res) => {
    routeIs('/artists/:id');
    await measured('-- artist\nselect 1', () => new Promise((r) => setTimeout(r, 120)));
    res.end('{}');
  });
  const root = spans.find((s) => s.name === 'GET /artists/:id')!,
    query = spans.find((s) => s.name === 'db: artist')!;
  assert.equal(root.parentSpanId, 'b7ad6b7169203331'); // part of the trace that Vercel started
  assert.equal(query.parentSpanId, root.spanId);
  assert.equal(lines.length, 1);
  const { ms, queryMs, ...line } = JSON.parse(lines[0]!);
  assert.deepEqual(line, { method: 'GET', route: '/artists/:id', status: 200, queries: 1, connections: 0 });
  assert.ok(queryMs >= 100 && ms >= queryMs - 1);
});

test('a failed query is marked, without what the database said about it', async () => {
  const { spans, all } = await run(async (_req, res) => {
    const err = Object.assign(new Error('canceled: chrisye'), { code: '57014' });
    await measured('-- artist\nselect 1', () => Promise.reject(err)).catch(() => {});
    res.statusCode = 500;
    res.end();
  });
  assert.deepEqual(
    spans.map((s) => s.status.code),
    [2, 2],
  );
  assert.match(all, /57014/);
  assert.doesNotMatch(all, /chrisye/);
});

test('a contact message is in no trace and no log', async () => {
  const errors: string[] = [];
  const message = { name: 'Ana Rahasia', email: 'ana@example.com', message: 'Rahasia sekali' };
  for (const works of [true, false]) {
    const app = buildApi(
      {} as Pool,
      { logger: { level: 'warn', stream: { write: (line: string) => void errors.push(line) } } },
      async () => {
        if (!works) throw new Error('Resend answered 500');
      },
    );
    await app.ready();
    const { spans, all, lines } = await run(
      (req, res) => app.routing(req, res),
      (port) =>
        request({ port, method: 'POST', path: '/contact', headers: { 'content-type': 'application/json' } }, (r) =>
          r.resume(),
        ).end(JSON.stringify(message)),
    );
    assert.equal(spans.length, 1);
    assert.equal(JSON.parse(lines[0]!).status, works ? 204 : 500);
    assert.doesNotMatch(all + lines.join() + errors.join(), /rahasia|ana@/i);
  }
  assert.equal(errors.length, 1); // the failure itself is there
});

test('statistics are per kind of page', () => {
  assert.equal(kindOf('/'), '/');
  assert.equal(kindOf('/id'), '/id');
  assert.equal(kindOf('/artist/7'), '/artist/[id]');
  assert.equal(kindOf('/id/artist/7'), '/id/artist/[id]');
  assert.equal(kindOf('/route/1/2/all'), '/route/[id]/[id]/all');
  assert.equal(kindOf('/wp-login.php'), 'unknown');
});
