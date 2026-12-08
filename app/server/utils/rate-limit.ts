// The rate limits' decisions, kept apart from the middleware (middleware/rate-limit.ts) so tests can drive every
// path: which limits cover a request (the global safety net on every mutating request, and stricter ones on some
// routes) and whether one lets it through. Each fails open: a missing or broken binding, or a request with no
// client address, lets the request through. Throttling is for abuse; it must never block a real visitor because of
// our own misconfiguration or an outage. (From the Singing Orrery's, without its per-user tier: there's no sign-in
// here yet.)

import { MUTATIONS_BY_IP, RATE_LIMIT_EXEMPT_PATHS, RATE_LIMITS, type RateLimit } from '../../shared/constants/rate-limits';
import { logDebug, logError } from '../../shared/utils/log';

/** The Workers Rate Limiting binding's API. */
export interface RateLimitBinding {
  limit(options: { key: string }): Promise<{ success: boolean }>;
}

// What a limit can decide, and why (the tests check the why). Only 'limited' refuses.
export const RATE_LIMIT_OUTCOMES = [
  'allowed',
  'dev',
  'exempt',
  'failed-open',
  'limited',
  'no-binding',
  'no-client-address',
  'not-mutating',
] as const;
export type RateLimitOutcome = (typeof RATE_LIMIT_OUTCOMES)[number];

export const MUTATING_METHODS: ReadonlySet<string> = new Set(['DELETE', 'PATCH', 'POST', 'PUT']);

function isBinding(value: unknown): value is RateLimitBinding {
  return typeof value === 'object' && value !== null && typeof (value as RateLimitBinding).limit === 'function';
}

/**
 * The limits that cover a mutating request's path, in the order they're checked: the safety net, then any route's
 * stricter limit (UPDATES_BY_IP for /api/updates/…).
 * @param path - The URL's path (no query).
 * @param limits - Every binding (RATE_LIMITS unless a test says).
 * @returns The limits to check.
 */
export function rateLimitsFor(path: string, limits: readonly RateLimit[] = RATE_LIMITS): RateLimit[] {
  return limits.filter((limit) => limit.pathPrefix === undefined || path.startsWith(limit.pathPrefix));
}

// A missing binding is a deploy mistake worth hearing about, but once per isolate (and binding), not per request.
const reportedMissingBindings = new Set<string>();

/**
 * Decides whether a request gets past one rate limit (the IP safety net unless `limit` says otherwise).
 * @param request.method - The HTTP method.
 * @param request.path - The URL's path (no query).
 * @param request.clientAddress - CF-Connecting-IP, which Cloudflare sets on every request it forwards.
 * @param request.binding - env[limit.binding], whatever it is.
 * @param request.dev - Whether this is `npm run dev`, which never throttles.
 * @param request.exemptPaths - Paths that skip every limit (RATE_LIMIT_EXEMPT_PATHS unless a test says).
 * @param request.limit - Which limit this is (MUTATIONS_BY_IP by default), for its log lines.
 * @returns The outcome; only 'limited' refuses the request.
 */
export async function checkMutationRateLimit(request: {
  binding: unknown;
  clientAddress: string | null | undefined;
  dev: boolean;
  exemptPaths?: readonly string[];
  limit?: RateLimit;
  method: string;
  path: string;
}): Promise<RateLimitOutcome> {
  const name = (request.limit ?? MUTATIONS_BY_IP).binding;
  if (!MUTATING_METHODS.has(request.method.toUpperCase())) {
    return 'not-mutating';
  }
  if (request.dev) {
    return 'dev';
  }
  if ((request.exemptPaths ?? RATE_LIMIT_EXEMPT_PATHS).includes(request.path)) {
    return 'exempt';
  }
  if (!request.clientAddress) {
    if (!isBinding(request.binding)) {
      return reportMissingBinding(name);
    }
    logDebug('A mutating request had no client address; it was let through unthrottled.');
    return 'no-client-address';
  }
  return limitByKey(request.binding, request.clientAddress, name, `a ${request.method} to ${request.path}`);
}

// Logs a missing binding, once per isolate and binding.
function reportMissingBinding(name: string): RateLimitOutcome {
  if (!reportedMissingBindings.has(name)) {
    reportedMissingBindings.add(name);
    logError(`The ${name} rate-limit binding is missing; the requests it covers aren't throttled.`);
  }
  return 'no-binding';
}

// Asks a binding about one key, failing open.
async function limitByKey(binding: unknown, key: string, name: string, what: string): Promise<RateLimitOutcome> {
  if (!isBinding(binding)) {
    return reportMissingBinding(name);
  }
  // The binding is a network service; if it fails, the request goes through rather than failing.
  try {
    const { success } = await binding.limit({ key });
    if (!success) {
      logDebug(`Rate-limited ${what} (${name}).`);
    }
    return success ? 'allowed' : 'limited';
  } catch (error) {
    logError('The rate limiter failed; the request was let through.', error);
    return 'failed-open';
  }
}
