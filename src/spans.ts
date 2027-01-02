// What a request spends its time on, for Traces and Logs on Vercel. Without src/observe.ts, as on your computer, this only runs the work.
// Never add what visitors type: a span gets a name, a time and an error code.
import { context, createContextKey, SpanStatusCode, trace, type Span } from '@opentelemetry/api';

/** What one request did, for its line in the log. */
export interface Tally {
  route: string;
  queries: number;
  queryMs: number; // added up, so queries that run at the same time can take longer than the request
  connections: number; // new ones. The first after a quiet time also wakes Neon
}
export const TALLY = createContextKey('tally');
export const tally = () => context.active().getValue(TALLY) as Tally | undefined;

export const tracer = trace.getTracer('atlas');
/** The code, such as 57014 for a query that took too long. Not the message, which could repeat what a visitor typed. */
export function fail(span: Span, err: unknown) {
  const { code, name } = (err ?? {}) as { code?: string; name?: string };
  span.setStatus({ code: SpanStatusCode.ERROR });
  span.setAttribute('error.type', String(code ?? name ?? 'unknown'));
}

/** Runs a query and measures it. The name is the comment that the SQL starts with. */
export async function measured<T>(sql: string, run: () => Promise<T>): Promise<T> {
  const counts = tally(),
    started = performance.now();
  return tracer.startActiveSpan(`db: ${/^-- (.+)/.exec(sql)?.[1] ?? 'query'}`, async (span) => {
    try {
      return await run();
    } catch (err) {
      fail(span, err);
      throw err;
    } finally {
      span.end();
      if (counts) {
        counts.queries++;
        counts.queryMs += performance.now() - started;
      }
    }
  });
}
