// The email updates' API in the Workers runtime, as a build with no email secrets (like CI) serves it: requests are
// checked before anything else, a well-formed one gets the friendly 503, and both POSTs share the stricter rate limit
// on the real Workers Rate Limiting binding (simulated locally), on top of the global safety net. (From Clock of
// Ages'.)
import { expect, test } from '@playwright/test';
import { MUTATIONS_BY_IP, UPDATES_BY_IP } from '#shared/constants/rate-limits';
import { UPDATES_API_PATHS, UPDATES_STATUS } from '#shared/utils/updates-api';

// One file, one worker, in order: the flood test uses up its own address's allowance.
test.describe.configure({ mode: 'serial' });

// Each test sends from its own address, new each run: the local limiter keeps its counts across runs in
// .wrangler/state. (Documentation addresses, 2001:db8::/32.)
const RUN = Date.now().toString(16).slice(-8);
const from = (host: number) => ({ 'cf-connecting-ip': `2001:db8:${RUN.slice(0, 4)}:${RUN.slice(4)}::${host + 200}` });

const SIGN_UP = { email: 'ada@example.com', turnstileToken: 'a-token' };
const CONFIRM = { token: 'v1.eyJlbWFpbCI6ImFkYUBleGFtcGxlLmNvbSJ9.c2lnbmF0dXJl' };

test('without the secrets, a well-formed sign-up or confirmation is a friendly 503, never cached', async ({ request }) => {
  for (const [path, data, host] of [[UPDATES_API_PATHS.subscribe, SIGN_UP, 1], [UPDATES_API_PATHS.confirm, CONFIRM, 2]] as const) {
    const response = await request.post(path, { data, headers: from(host) });
    expect(response.status(), path).toBe(UPDATES_STATUS.unavailable);
    expect(response.headers()['cache-control']).toBe('no-store');
    // The security headers reach the API too.
    expect(response.headers()['x-content-type-options']).toBe('nosniff');
  }
});

test('a malformed request is refused before anything else', async ({ request }) => {
  const post = (path: string, data: unknown, headers: Record<string, string> = {}) => request.post(path, { data, headers: { ...from(3), ...headers } });
  expect((await post(UPDATES_API_PATHS.subscribe, { email: 'not-an-address', turnstileToken: '' })).status()).toBe(400);
  expect((await post(UPDATES_API_PATHS.subscribe, { ...SIGN_UP, extra: true })).status()).toBe(400);
  expect((await post(UPDATES_API_PATHS.subscribe, 'email=ada@example.com', { 'content-type': 'application/x-www-form-urlencoded' })).status()).toBe(415);
  expect((await post(UPDATES_API_PATHS.confirm, 'x'.repeat(8192), { 'content-type': 'application/json' })).status()).toBe(413);
  // The routes take only POSTs: a link scanner's GET confirms nothing.
  for (const path of [UPDATES_API_PATHS.subscribe, UPDATES_API_PATHS.confirm]) {
    expect([404, 405], path).toContain((await request.get(path)).status());
  }
});

test('both POSTs share a stricter limit by address than the safety net', async ({ request }) => {
  expect(UPDATES_BY_IP.limit).toBeLessThan(MUTATIONS_BY_IP.limit);
  const statuses: number[] = [];
  // The limiter counts in fixed windows, so a burst that straddles two may need up to twice the limit.
  for (let i = 0; i <= 2 * UPDATES_BY_IP.limit && !statuses.includes(429); i++) {
    statuses.push((await request.post(UPDATES_API_PATHS.subscribe, { data: {}, headers: from(99) })).status());
  }
  expect(statuses.slice(0, UPDATES_BY_IP.limit)).not.toContain(429);
  expect(statuses).toContain(429);
  // The confirm route counts against the same allowance, and says when to come back.
  const limited = await request.post(UPDATES_API_PATHS.confirm, { data: {}, headers: from(99) });
  expect(limited.status()).toBe(429);
  expect(limited.headers()['retry-after']).toBe(String(UPDATES_BY_IP.period));
  // Another address still gets through (to its 400), and so do this address's other mutating requests, which only
  // the safety net covers (a POST to a route that doesn't exist).
  expect((await request.post(UPDATES_API_PATHS.subscribe, { data: {}, headers: from(98) })).status()).toBe(400);
  expect((await request.post('/api/no-such-route', { data: {}, headers: from(99) })).status()).toBe(404);
});
