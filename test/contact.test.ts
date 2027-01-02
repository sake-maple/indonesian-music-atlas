// The contact form, without a database and without sending anything.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Pool } from 'pg';
import { buildApi } from '../src/api.ts';
import { mailer, type Message } from '../src/contact.ts';

const db = { query: () => assert.fail('a message never touches the database') } as unknown as Pool;
const ana = { name: 'Ana', email: 'ana@example.com', message: 'Halo!' };
const post = (app: ReturnType<typeof buildApi>, payload: object | string, type = 'application/json') =>
  app.inject({ method: 'POST', url: '/contact', headers: { 'content-type': type }, payload });

test('a message is sent once, and only if it can be answered', async () => {
  const sent: Message[] = [];
  const app = buildApi(db, {}, async (m) => void sent.push(m));
  assert.equal((await post(app, ana)).statusCode, 204);
  assert.deepEqual(sent, [ana]);
  for (const wrong of [
    {},
    { ...ana, name: ' ' },
    { ...ana, message: '\n' },
    { ...ana, message: 'a'.repeat(5001) },
    { ...ana, email: 'ana' },
    { ...ana, email: 'ana@example.com, budi@example.com' },
    { ...ana, email: 'ana@example.com\nBcc: budi@example.com' },
  ])
    assert.equal((await post(app, wrong)).statusCode, 400, JSON.stringify(wrong));
  // What another website could send from a visitor's browser without asking first.
  assert.equal((await post(app, JSON.stringify(ana), 'text/plain')).statusCode, 400);
  assert.equal((await post(app, 'name=Ana', 'application/x-www-form-urlencoded')).statusCode, 415);
  assert.equal((await post(app, { ...ana, subject: 'Cheap watches' })).statusCode, 204);
  assert.equal(sent.length, 1);
});

test('a message that could not be sent says so, without the reason', async () => {
  for (const sender of [mailer('', ''), () => Promise.reject(new Error('secret'))]) {
    const res = await post(buildApi(db, {}, sender), ana);
    assert.equal(res.statusCode, 500);
    assert.doesNotMatch(res.body, /secret|RESEND/);
  }
});

test('the email goes to the owner, and Reply answers the visitor', async (t) => {
  let status = 200;
  const call = t.mock.method(globalThis, 'fetch', async () => new Response('{}', { status }));
  await mailer('key', 'owner@example.com')!({ ...ana, name: 'Ana\r\nBudi' });
  const [url, init] = call.mock.calls[0]!.arguments as unknown as [string, RequestInit];
  assert.equal(url, 'https://api.resend.com/emails');
  assert.equal((init.headers as Record<string, string>).authorization, 'Bearer key');
  const body = JSON.parse(init.body as string);
  assert.deepEqual([body.to, body.reply_to], [['owner@example.com'], 'ana@example.com']);
  assert.equal(body.subject, 'Music atlas: message from Ana Budi');
  assert.match(body.text, /^Halo!/);
  status = 403;
  await assert.rejects(mailer('key', 'owner@example.com')!(ana), /403/);
});
