// Traces and a line in the log for each request, for the two functions on Vercel in api/.
import type { IncomingMessage, ServerResponse } from 'node:http';
import { finished } from 'node:stream/promises';
import { context, propagation, SpanKind, trace, type ProxyTracerProvider } from '@opentelemetry/api';
import { registerOTel } from '@vercel/otel';
import { fail, TALLY, tally, tracer, type Tally } from './spans.ts';

registerOTel({ serviceName: 'indonesian-music-atlas' });
/** Hands the spans to Vercel before the function may be put to sleep. On its own, the package can be too early for a request over 50 ms. */
const handOver = () =>
  ((trace.getTracerProvider() as ProxyTracerProvider).getDelegate() as { forceFlush?: () => Promise<void> })
    .forceFlush?.()
    .catch((err) => console.error('The traces were not sent:', err));

/** Says which kind of address this request is for, such as /artists/:id. */
export function routeIs(route: string) {
  const counts = tally();
  if (counts) counts.route = route;
}

type Handler = (req: IncomingMessage, res: ServerResponse) => unknown;
/** Only the kind of address is written down. Vercel's own log has the full address, and nothing here reads a body. */
export const observed =
  (work: Handler): Handler =>
  (req, res) => {
    const counts: Tally = { route: 'unknown', queries: 0, queryMs: 0, connections: 0 },
      started = performance.now();
    // Joins the trace that Vercel started for this request.
    const incoming = propagation.extract(context.active(), req.headers).setValue(TALLY, counts);
    return tracer.startActiveSpan(`${req.method}`, { kind: SpanKind.SERVER }, incoming, async (span) => {
      try {
        const sent = finished(res).catch(() => fail(span, { code: 'left' })); // the visitor didn't wait for the answer
        await work(req, res);
        await sent;
      } catch (err) {
        fail(span, err);
        throw err;
      } finally {
        const { route, queries, queryMs, connections } = counts,
          status = res.statusCode;
        span.updateName(`${req.method} ${route}`);
        span.setAttributes({ 'http.method': `${req.method}`, 'http.route': route, 'http.status_code': status });
        if (status >= 500) fail(span, { code: status });
        span.end();
        const ms = Math.round(performance.now() - started);
        console.log(
          JSON.stringify({ method: req.method, route, status, ms, queries, queryMs: Math.round(queryMs), connections }),
        );
        await handOver();
      }
    });
  };
