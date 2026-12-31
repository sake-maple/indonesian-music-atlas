// Back returns you to where you were. The browser's history is made up here.
import assert from 'node:assert/strict';
import { test } from 'node:test';

test('Back finds the place and the filter of that visit, and a new visit to the same page starts fresh', async () => {
  const fake: any = {
    history: {
      state: null as unknown,
      replaceState(s: unknown) {
        this.state = s;
      },
    },
    sessionStorage: { getItem: () => null },
    scrollY: 0,
  };
  for (const [name, value] of Object.entries(fake))
    Object.defineProperty(globalThis, name, { value, writable: true, configurable: true });
  const { arrive, kept, leave } = await import('../web/src/state/place.ts');
  const { history } = fake;

  assert.equal(arrive(), undefined);
  const act = history.state;
  kept.value = 'main';
  (globalThis as any).scrollY = 1500;
  leave(null);

  history.state = null; // a click opens another page
  leave(null); // a second click, before that page is there, still saves the first one
  assert.deepEqual([arrive(), kept.value], [undefined, '']);
  (globalThis as any).scrollY = 0;
  leave(null);

  history.state = act; // Back
  assert.deepEqual([arrive(), kept.value], [{ panel: 0, page: 1500, kept: 'main' }, 'main']);
  history.state = null; // the same page again, from a link
  assert.deepEqual([arrive(), kept.value], [undefined, '']);
});
