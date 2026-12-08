// The rate limits: the IP safety net on every mutating request, the email updates' stricter limit, failing open
// whenever the limiter can't decide, and the wrangler files that declare the bindings agreeing with
// shared/constants/rate-limits.ts. (From Clock of Ages'.)
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { checkMutationRateLimit, rateLimitsFor, type RateLimitBinding } from '#server/utils/rate-limit';
import { resolveUpdatesSettings } from '#server/utils/updates-settings';
import { ALL_RATE_LIMITS, MUTATIONS_BY_IP, RATE_LIMIT_EXEMPT_PATHS, UPDATES_BY_IP } from '#shared/constants/rate-limits';
import { UPDATES_API_PATHS } from '#shared/utils/updates-api';

// A binding that allows `allowed` requests per key, recording the keys it's asked about.
function fakeBinding(allowed: number): RateLimitBinding & { keys: string[] } {
  const keys: string[] = [];
  return {
    keys,
    limit: async ({ key }) => {
      keys.push(key);
      return { success: keys.filter((seen) => seen === key).length <= allowed };
    },
  };
}

const post = (overrides: Partial<Parameters<typeof checkMutationRateLimit>[0]> = {}) => checkMutationRateLimit({
  binding: fakeBinding(10),
  clientAddress: '203.0.113.7',
  dev: false,
  method: 'POST',
  path: '/api/anything',
  ...overrides,
});

let consoleError: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  consoleError.mockRestore();
});

describe('the IP rate-limit safety net', () => {
  it('lets reads straight through, without asking the binding', async () => {
    const binding = fakeBinding(0);
    for (const method of ['GET', 'HEAD', 'OPTIONS']) {
      expect(await post({ binding, method })).toBe('not-mutating');
    }
    expect(binding.keys).toEqual([]);
  });

  it('throttles every mutating method by client address', async () => {
    const binding = fakeBinding(2);
    for (const method of ['POST', 'PUT', 'PATCH', 'DELETE']) {
      expect(await post({ binding, clientAddress: `198.51.100.${method.length}`, method })).toBe('allowed');
    }
    expect(await post({ binding })).toBe('allowed');
    expect(await post({ binding })).toBe('allowed');
    expect(await post({ binding })).toBe('limited');
    // Another address has its own count.
    expect(await post({ binding, clientAddress: '203.0.113.8' })).toBe('allowed');
    expect(binding.keys).toContain('203.0.113.7');
  });

  it('is off in npm run dev', async () => {
    expect(await post({ binding: fakeBinding(0), dev: true })).toBe('dev');
  });

  it('skips only exempt paths, exactly as listed (none yet)', async () => {
    expect(RATE_LIMIT_EXEMPT_PATHS).toEqual([]);
    const webhook = '/api/payments/webhook';
    expect(await post({ binding: fakeBinding(0), exemptPaths: [webhook], path: webhook })).toBe('exempt');
    // Exactly that path: nothing under it or beside it.
    expect(await post({ binding: fakeBinding(0), exemptPaths: [webhook], path: `${webhook}/x` })).toBe('limited');
    expect(await post({ binding: fakeBinding(0), path: UPDATES_API_PATHS.subscribe })).toBe('limited');
  });

  it('fails open when the binding is missing, reporting it once', async () => {
    expect(await post({ binding: undefined })).toBe('no-binding');
    expect(await post({ binding: { limit: 'not a function' } })).toBe('no-binding');
    expect(consoleError).toHaveBeenCalledTimes(1);
  });

  it('fails open when the binding fails, and logs it', async () => {
    const broken: RateLimitBinding = { limit: () => Promise.reject(new Error('rate limiter outage')) };
    expect(await post({ binding: broken })).toBe('failed-open');
    expect(consoleError).toHaveBeenCalledWith(expect.any(String), expect.stringContaining('failed'), expect.any(Error));
  });

  it('lets a request with no client address through', async () => {
    expect(await post({ binding: fakeBinding(0), clientAddress: null })).toBe('no-client-address');
    expect(await post({ binding: fakeBinding(0), clientAddress: '' })).toBe('no-client-address');
  });
});

describe('which limits cover a request', () => {
  it('the safety net covers every mutating route', () => {
    for (const path of ['/api/anything', UPDATES_API_PATHS.subscribe, UPDATES_API_PATHS.confirm]) {
      expect(rateLimitsFor(path), path).toContain(MUTATIONS_BY_IP);
    }
  });

  it('both email updates POSTs also get the stricter limit, and nothing else does', () => {
    for (const path of [UPDATES_API_PATHS.subscribe, UPDATES_API_PATHS.confirm]) {
      expect(rateLimitsFor(path), path).toEqual([MUTATIONS_BY_IP, UPDATES_BY_IP]);
    }
    expect(rateLimitsFor('/api/anything')).toEqual([MUTATIONS_BY_IP]);
    expect(UPDATES_BY_IP.limit).toBeLessThan(MUTATIONS_BY_IP.limit);
  });

  it('the stricter limit throttles by client address, on its own binding', async () => {
    const binding = fakeBinding(UPDATES_BY_IP.limit);
    const send = () => post({ binding, limit: UPDATES_BY_IP, path: UPDATES_API_PATHS.subscribe });
    for (let i = 0; i < UPDATES_BY_IP.limit; i++) {
      expect(await send()).toBe('allowed');
    }
    expect(await send()).toBe('limited');
    expect(await post({ binding, limit: UPDATES_BY_IP, path: UPDATES_API_PATHS.confirm })).toBe('limited');
  });

  it('a missing stricter binding fails open too, and is reported by its own name', async () => {
    expect(await post({ binding: undefined, limit: UPDATES_BY_IP, path: UPDATES_API_PATHS.confirm })).toBe('no-binding');
    expect(JSON.stringify(consoleError.mock.calls)).toContain(UPDATES_BY_IP.binding);
  });
});

describe('the wrangler configs', () => {
  // The environments' wrangler files, parsed the way wrangler reads them (JSON with comments).
  function wranglerConfig(environment: 'prod' | 'staging') {
    const file = fileURLToPath(new URL(`../../wrangler-${environment}.jsonc`, import.meta.url));
    const parsed = ts.parseConfigFileTextToJson(file, readFileSync(file, 'utf8'));
    expect(parsed.error).toBeUndefined();
    return parsed.config as {
      name: string;
      ratelimits: { name: string; namespace_id: string; simple: { limit: number; period: number } }[];
      vars?: Record<string, string>;
    };
  }

  // The rate-limit namespaces other projects hold in the same Cloudflare account, whose counters these must never
  // share: the toys' and Keith's other sites', and the ranges set aside for the toys being built (40xx to 43xx). This
  // site takes 50xx and 51xx (.agent/rules/01-app-architecture.md).
  const TAKEN_NAMESPACE_IDS = [
    '1001', '1002', '1003', '1004',
    '2001', '2002', '2003', '2004', '2005', '2101', '2102', '2103', '2104', '2105',
    '3001', '3002', '3003', '3101', '3102', '3103',
  ];
  const TAKEN_NAMESPACE_RANGE = /^4[0-3]\d\d$/;

  it('mirror every limit in shared/constants/rate-limits.ts, and have no others', () => {
    for (const environment of ['prod', 'staging'] as const) {
      const { ratelimits } = wranglerConfig(environment);
      expect(ratelimits.map((entry) => entry.name).sort(), environment).toEqual(ALL_RATE_LIMITS.map((limit) => limit.binding).sort());
      for (const limit of ALL_RATE_LIMITS) {
        const binding = ratelimits.find((entry) => entry.name === limit.binding);
        expect(binding?.simple, `${environment} ${limit.binding}`).toEqual({ limit: limit.limit, period: limit.period });
      }
    }
  });

  it('give each environment its own rate-limit counters, clear of the account\'s other projects', () => {
    const ids = (environment: 'prod' | 'staging') => wranglerConfig(environment).ratelimits.map((entry) => entry.namespace_id);
    const all = [...ids('prod'), ...ids('staging')];
    expect(new Set(all).size).toBe(all.length);
    for (const id of all) {
      expect(TAKEN_NAMESPACE_IDS).not.toContain(id);
      expect(id).not.toMatch(TAKEN_NAMESPACE_RANGE);
      expect(id).toMatch(/^[1-9]\d*$/);
    }
  });

  // NUXT_RESEND_TOPIC_ID isn't per environment (a topic belongs to the Resend account, and it's this site's in both),
  // so it's compared like the rest: the two files must agree on it.
  it('differ only in their Worker name, namespace IDs and per-environment variables', () => {
    const normalized = (environment: 'prod' | 'staging') => {
      const { name: _, ratelimits, vars = {}, ...rest } = wranglerConfig(environment);
      const { NUXT_RESEND_SEGMENT_ID: __, ...otherVars } = vars;
      return { ...rest, ratelimits: ratelimits.map(({ namespace_id: ___, ...entry }) => entry), vars: otherVars };
    };
    expect(normalized('staging')).toEqual(normalized('prod'));
    expect(wranglerConfig('staging').name).toBe('cruxapps-staging');
    expect(wranglerConfig('prod').name).toBe('cruxapps');
  });

  it('give each environment its own Resend segment and this site\'s topic once they\'re set, in the shape the Worker accepts', () => {
    const vars = (environment: 'prod' | 'staging') => wranglerConfig(environment).vars ?? {};
    for (const environment of ['prod', 'staging'] as const) {
      // Declared in both (the topic empty until Keith creates it): the values belong here, since each deploy replaces the
      // dashboard's text variables with the file's.
      expect(vars(environment), environment).toHaveProperty('NUXT_RESEND_SEGMENT_ID');
      expect(vars(environment), environment).toHaveProperty('NUXT_RESEND_TOPIC_ID');
      const settings = resolveUpdatesSettings({
        resendApiKey: '',
        resendSegmentId: vars(environment).NUXT_RESEND_SEGMENT_ID ?? '',
        resendTopicId: vars(environment).NUXT_RESEND_TOPIC_ID ?? '',
        turnstileSecretKey: '',
        updatesTokenSecret: '',
      }, { dev: false });
      expect(settings.problems, environment).toEqual([]);
    }
    // Staging's sign-ups must never reach the real list.
    if (vars('prod').NUXT_RESEND_SEGMENT_ID) {
      expect(vars('staging').NUXT_RESEND_SEGMENT_ID).not.toBe(vars('prod').NUXT_RESEND_SEGMENT_ID);
    }
  });
});
