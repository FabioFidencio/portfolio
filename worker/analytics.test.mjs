import assert from 'node:assert/strict';
import { generateKeyPairSync, verify } from 'node:crypto';
import { test } from 'node:test';
import worker from './index.ts';

const endpoint = 'https://portfolio.example/api/analytics';
const { publicKey, privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const env = {
  GA4_PROPERTY_ID: '123456789',
  GA4_REPORT_HOSTNAMES: 'portfolio.example',
  GA4_SERVICE_ACCOUNT_JSON: JSON.stringify({
    client_email: 'reports@example.iam.gserviceaccount.com',
    private_key: privateKey.export({ format: 'pem', type: 'pkcs8' }),
  }),
};
const row = (n, dimension) => ({
  ...(dimension ? { dimensionValues: [{ value: dimension }] } : {}),
  metricValues: [{ value: String(n) }],
});

function mockCache(t) {
  const entries = new Map();
  // Workers supplies caches.default; in Node use a minimal in-memory equivalent.
  const original = Object.getOwnPropertyDescriptor(globalThis, 'caches');
  Object.defineProperty(globalThis, 'caches', { configurable: true, value: { default: {
    match: async ({ url }) => entries.get(url)?.clone(),
    put: async ({ url }, response) => { entries.set(url, response); },
  } } });
  t.after(() => {
    if (original) Object.defineProperty(globalThis, 'caches', original);
    else delete globalThis.caches;
  });
}

test('reads the property using a signed read-only token, publishes aggregates, and caches results', async (t) => {
  mockCache(t);
  const ctx = { waitUntil() {} };
  const fetch = t.mock.method(globalThis, 'fetch', async (url, request) => {
    if (url === 'https://oauth2.googleapis.com/token') {
      assert.equal(request.redirect, 'manual');
      const [header, payload, signature] = request.body.get('assertion').split('.');
      const claims = JSON.parse(Buffer.from(payload, 'base64url').toString());
      assert.equal(claims.iss, 'reports@example.iam.gserviceaccount.com');
      assert.equal(claims.scope, 'https://www.googleapis.com/auth/analytics.readonly');
      assert.equal(claims.aud, url);
      assert(verify('RSA-SHA256', Buffer.from(`${header}.${payload}`), publicKey, Buffer.from(signature, 'base64url')));
      return Response.json({ access_token: 'test-token' });
    }
    assert.equal(url, 'https://analyticsdata.googleapis.com/v1beta/properties/123456789:batchRunReports');
    assert.equal(request.headers.Authorization, 'Bearer test-token');
    assert.equal(request.redirect, 'manual');
    const { requests } = JSON.parse(request.body);
    assert.deepEqual(requests.map(({ metrics }) => metrics[0].name), [
      'eventCount', 'customEvent:click_count', 'eventCount',
    ]);
    assert.deepEqual(requests.map(({ dimensions }) => dimensions?.[0]?.name), [
      'eventName', undefined, 'customEvent:section_id',
    ]);
    for (const report of requests) {
      assert.deepEqual(report.dateRanges, [{ startDate: '29daysAgo', endDate: 'today' }]);
      const [{ filter }] = report.dimensionFilter.andGroup.expressions;
      assert.equal(filter.fieldName, 'hostName');
      assert.deepEqual(filter.inListFilter.values, ['portfolio.example']);
    }
    assert.deepEqual(requests[0].dimensionFilter.andGroup.expressions[1].filter, {
      fieldName: 'eventName',
      inListFilter: {
        values: ['page_view', 'portfolio_section_access', 'portfolio_resume_download', 'portfolio_email_compose'],
        caseSensitive: true,
      },
    });
    return Response.json({ reports: [
      { rows: [
        row(6, 'portfolio_email_compose'),
        row(1200, 'page_view'),
        row(9, 'portfolio_resume_download'),
        row(10, 'portfolio_section_access'),
      ] },
      { rows: [row(52)] },
      { rows: [row(7, 'work'), row(3, '(not set)')] },
    ] });
  });

  const result = await worker.fetch(new Request(endpoint), env, ctx);
  assert.equal(result.status, 200);
  assert.match(result.headers.get('cache-control'), /max-age=900/);
  const { updatedAt, ...report } = await result.json();
  assert(Number.isFinite(Date.parse(updatedAt)));
  assert.deepEqual(report, {
    pageViews: 1200,
    totalClicks: 52,
    resumeDownloadClicks: 9,
    emailComposeClicks: 6,
    sectionAccessCount: 10,
    sectionAccesses: { work: 7 },
    days: 30,
  });
  const cached = await worker.fetch(new Request(`${endpoint}?property=999`), env, ctx);
  assert.deepEqual(await cached.json(), { ...report, updatedAt });
  assert.equal(fetch.mock.callCount(), 2);
});

test('returns zero for new actions with no GA4 rows and ignores reports cached before the update', async (t) => {
  mockCache(t);
  await caches.default.put(new Request(endpoint), Response.json({ pageViews: 999 }));
  t.mock.method(globalThis, 'fetch', async (url) => {
    if (url === 'https://oauth2.googleapis.com/token') {
      return Response.json({ access_token: 'test-token' });
    }
    return Response.json({ reports: [
      { rows: [row(12, 'page_view')] },
      { rows: [row(3)] },
      {},
    ] });
  });

  const result = await worker.fetch(new Request(endpoint), env, { waitUntil() {} });
  assert.equal(result.status, 200);
  const report = await result.json();
  assert.equal(report.pageViews, 12);
  assert.equal(report.resumeDownloadClicks, 0);
  assert.equal(report.emailComposeClicks, 0);
});

test('returns unavailable instead of fake totals if reporting is not configured', async (t) => {
  mockCache(t);
  t.mock.method(console, 'warn', () => {});
  const fetch = t.mock.method(globalThis, 'fetch', async () => { throw new Error('Unexpected request'); });
  const result = await worker.fetch(new Request(endpoint), {}, { waitUntil() {} });
  assert.equal(result.status, 503);
  assert.equal(result.headers.get('cache-control'), 'no-store');
  assert.deepEqual(await result.json(), { error: 'Analytics report unavailable' });
  assert.equal(fetch.mock.callCount(), 0);
});
