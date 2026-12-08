// Turnstile's server-side check: a pass only for this site and this form; a bot's or reused token
// fails; and an outage (no answer, a timeout, a 5xx, Cloudflare's own error) is reported as such, so
// the form can say "try again later" rather than "you look like a robot". Siteverify is a stand-in. (From the
// Singing Orrery's.)
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { verifyTurnstile, type TurnstileCheck } from '#server/utils/turnstile';
import { TURNSTILE } from '#shared/constants/updates';

const CHECK: TurnstileCheck = {
  action: TURNSTILE.action,
  hostname: 'cruxially.com',
  remoteIp: '203.0.113.7',
  secret: '0x4AAAAAAAB1c2d3E4f5G6h7i8j9k0l1m2n',
  testKey: false,
  token: 'a-token-from-the-widget',
};

const PASS = { 'action': TURNSTILE.action, 'challenge_ts': '2026-10-21T12:00:00.000Z', 'error-codes': [], 'hostname': 'cruxially.com', 'success': true };

// Siteverify answering with a status and a body, recording what it was sent.
function siteverify(status: number, body: unknown) {
  const fetchStub = vi.fn((_url: string, _init?: RequestInit) => Promise.resolve(new Response(
    typeof body === 'string' ? body : JSON.stringify(body),
    { headers: { 'content-type': 'application/json' }, status },
  )));
  vi.stubGlobal('fetch', fetchStub);
  return fetchStub;
}

let consoleError: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  consoleError.mockRestore();
  vi.unstubAllGlobals();
});

describe('a Turnstile check', () => {
  it('passes a token Siteverify passes for this site and this form', async () => {
    const fetchStub = siteverify(200, PASS);
    expect(await verifyTurnstile(CHECK)).toBe('passed');
    // One POST to Siteverify, form-encoded, with the secret, the token and the visitor's address.
    expect(fetchStub).toHaveBeenCalledTimes(1);
    const [url, init] = fetchStub.mock.calls[0] ?? [];
    expect(url).toBe(TURNSTILE.siteverifyUrl);
    expect(init?.method).toBe('POST');
    expect(init?.signal).toBeInstanceOf(AbortSignal);
    const sent = init?.body as URLSearchParams;
    expect(Object.fromEntries(sent)).toEqual({ remoteip: CHECK.remoteIp, response: CHECK.token, secret: CHECK.secret });
    expect(consoleError).not.toHaveBeenCalled();
  });

  it('sends no address when there isn\'t one', async () => {
    const fetchStub = siteverify(200, PASS);
    expect(await verifyTurnstile({ ...CHECK, remoteIp: null })).toBe('passed');
    expect((fetchStub.mock.calls[0]?.[1]?.body as URLSearchParams).has('remoteip')).toBe(false);
  });

  it('fails a token Siteverify refuses: a bot, an expired or a reused token', async () => {
    for (const codes of [['invalid-input-response'], ['timeout-or-duplicate'], ['missing-input-response'], []]) {
      siteverify(200, { 'error-codes': codes, 'success': false });
      expect(await verifyTurnstile(CHECK), codes.join() || 'no codes').toBe('failed');
    }
    expect(consoleError).not.toHaveBeenCalled();
  });

  it('fails a pass from another site or another form', async () => {
    siteverify(200, { ...PASS, hostname: 'example.com' });
    expect(await verifyTurnstile(CHECK)).toBe('failed');
    siteverify(200, { ...PASS, action: 'login' });
    expect(await verifyTurnstile(CHECK)).toBe('failed');
    siteverify(200, { error_codes: [], success: true });
    expect(await verifyTurnstile(CHECK)).toBe('failed');
  });

  it('skips those comparisons only for Cloudflare\'s test keys, whose answers are placeholders', async () => {
    // Siteverify's real answer to the always-pass test secret (checked for the Orrery on 2026-10-07): example.com, no action.
    siteverify(200, { 'challenge_ts': '2026-10-21T03:26:17.147Z', 'error-codes': [], 'hostname': 'example.com', 'metadata': { result_with_testing_key: true }, 'success': true });
    expect(await verifyTurnstile({ ...CHECK, secret: '1x0000000000000000000000000000000AA', testKey: true })).toBe('passed');
  });

  it('fails an empty or oversized token without asking Siteverify', async () => {
    const fetchStub = siteverify(200, PASS);
    expect(await verifyTurnstile({ ...CHECK, token: '' })).toBe('failed');
    expect(await verifyTurnstile({ ...CHECK, token: 'x'.repeat(TURNSTILE.tokenMaxLength + 1) })).toBe('failed');
    expect(fetchStub).not.toHaveBeenCalled();
  });

  it('reports an outage, not a failure, when Siteverify can\'t be reached or answers badly', async () => {
    vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new TypeError('fetch failed'))));
    expect(await verifyTurnstile(CHECK)).toBe('unavailable');
    siteverify(502, '<html>Bad gateway</html>');
    expect(await verifyTurnstile(CHECK)).toBe('unavailable');
    siteverify(200, 'not json');
    expect(await verifyTurnstile(CHECK)).toBe('unavailable');
    siteverify(200, { verdict: 'yes' });
    expect(await verifyTurnstile(CHECK)).toBe('unavailable');
    // Each is a real problem, logged as an error.
    expect(consoleError).toHaveBeenCalledTimes(4);
  });

  it('reports an outage when the fault is ours or Cloudflare\'s, not the token\'s', async () => {
    for (const code of ['internal-error', 'invalid-input-secret', 'missing-input-secret', 'bad-request']) {
      siteverify(200, { 'error-codes': [code], 'success': false });
      expect(await verifyTurnstile(CHECK), code).toBe('unavailable');
    }
    expect(consoleError).toHaveBeenCalledTimes(4);
  });

  it('gives up on a Siteverify that never answers, rather than holding the sign-up open', async () => {
    // A fetch that hangs until it's aborted.
    vi.stubGlobal('fetch', vi.fn((_url: string, init?: RequestInit) => new Promise<Response>((_, reject) => {
      init?.signal?.addEventListener('abort', () => reject(init.signal?.reason));
    })));
    const timeoutMs = 50;
    const started = performance.now();
    expect(await verifyTurnstile({ ...CHECK, timeoutMs })).toBe('unavailable');
    expect(performance.now() - started).toBeGreaterThanOrEqual(timeoutMs - 5);
    expect(performance.now() - started).toBeLessThan(2000);
  });
});
