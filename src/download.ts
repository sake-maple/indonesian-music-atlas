import { setTimeout as sleep } from 'node:timers/promises';

/** Streams a file, and picks up where it stopped if the connection drops or stalls. */
export async function* download(
  url: string,
  { retries = 10, stallMs = 60_000, waitMs = 5_000 } = {},
): AsyncGenerator<Buffer> {
  let at = 0,
    total = Infinity,
    failures = 0;
  while (at < total) {
    const stalled = new AbortController();
    let timer: NodeJS.Timeout | undefined;
    const alive = () => {
      clearTimeout(timer);
      timer = setTimeout(() => stalled.abort(new Error('The download stalled')), stallMs);
    };
    try {
      alive();
      const headers: Record<string, string> = { 'accept-encoding': 'identity', ...(at && { range: `bytes=${at}-` }) };
      const res = await fetch(url, { headers, signal: stalled.signal });
      if (res.status !== (at ? 206 : 200) || !res.body) throw new Error(`HTTP ${res.status}`);
      total = at + Number(res.headers.get('content-length'));
      for await (const chunk of res.body) {
        alive();
        at += chunk.length;
        failures = 0;
        yield Buffer.from(chunk);
      }
      if (at < total) throw new Error('The connection closed early');
    } catch (e) {
      if (++failures > retries) throw e;
      console.error(
        `Download interrupted at ${(at / 1e9).toFixed(2)} GB, resuming: ${e instanceof Error ? e.message : e}`,
      );
      await sleep(waitMs);
    } finally {
      clearTimeout(timer);
    }
  }
}
