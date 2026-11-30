import { loadAnalytics, type AnalyticsEnv, type AnalyticsSummary } from './analytics.ts';

const REPORT_PATH = '/api/analytics';
const CACHE_SECONDS = 900;

interface Env extends AnalyticsEnv {
  ASSETS: { fetch(request: Request): Promise<Response> };
}

interface WorkerContext {
  waitUntil(promise: Promise<unknown>): void;
}

// Coalesce simultaneous cache misses within the same Worker isolate.
let inFlight: Promise<AnalyticsSummary> | undefined;

export default {
  async fetch(request: Request, env: Env, ctx: WorkerContext): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname !== REPORT_PATH) {
      return url.pathname.startsWith('/api/')
        ? Response.json({ error: 'Not found' }, { status: 404 })
        : env.ASSETS.fetch(request);
    }
    if (request.method !== 'GET') {
      return Response.json({ error: 'Method not allowed' }, { status: 405, headers: { Allow: 'GET' } });
    }

    // The report is fixed: callers cannot change the property, filters, or cache key via query parameters.
    // Version the internal key so responses without the action counters are not reused.
    const cacheKey = new Request(new URL(`${REPORT_PATH}?schema=2`, url.origin));
    // Cloudflare adds `default` to the CacheStorage interface.
    const cache = (caches as CacheStorage & { default: Cache }).default;
    const cached = await cache.match(cacheKey);
    if (cached) return cached;

    try {
      inFlight ??= loadAnalytics(env).finally(() => { inFlight = undefined; });
      const summary = await inFlight;
      const response = Response.json(summary, {
        headers: { 'Cache-Control': `public, max-age=${CACHE_SECONDS}` },
      });
      ctx.waitUntil(cache.put(cacheKey, response.clone()));
      return response;
    } catch (error) {
      console.warn('GA4 report unavailable:', error instanceof Error ? error.message : 'Unknown error');
      return Response.json({ error: 'Analytics report unavailable' }, {
        status: 503,
        headers: { 'Cache-Control': 'no-store' },
      });
    }
  },
};
