// Rate limits for the Worker's mutating routes (POST, PUT, PATCH, DELETE), on the Workers Rate Limiting binding.
// This is the one source of truth for the numbers: wrangler-staging.jsonc and wrangler-prod.jsonc mirror them in
// their `ratelimits` bindings (Cloudflare reads the limit from there), and a unit test fails if the three disagree.
// Change them together. (From Clock of Ages', with only the limits this site's routes need.)
//
// Cloudflare counts per data center, not globally, and allows a period of only 10 or 60 seconds.

import { UPDATES_API_PREFIX } from './site';

/** One rate-limit binding: its name in the Worker's env, and how many requests per period it allows. */
export interface RateLimit {
  binding: string;
  limit: number;
  period: 10 | 60;
  /** The paths it covers: every mutating request when absent, otherwise those under this prefix. */
  pathPrefix?: string;
}

// The global safety net (server/middleware/rate-limit.ts): every mutating request, keyed by client IP, so a new
// route is covered with no code of its own. Generous, since many people can share one address (an office, a
// school, a phone carrier's NAT).
export const MUTATIONS_BY_IP: RateLimit = { binding: 'RL_MUTATION_IP', limit: 60, period: 60 };

// The email updates' routes (POST /api/updates/subscribe and /api/updates/confirm) send email and change the list,
// so they get a stricter limit by client IP on top of the safety net. Signing up takes one or two sign-ups and a
// confirmation; a few a minute from one address is plenty for people and little use to anyone trying to flood an
// inbox (Turnstile is the main defense there).
export const UPDATES_BY_IP: RateLimit = { binding: 'RL_UPDATES_IP', limit: 5, pathPrefix: UPDATES_API_PREFIX, period: 60 };

// Every binding the middleware checks, each in turn for the requests it covers.
export const RATE_LIMITS: readonly RateLimit[] = [MUTATIONS_BY_IP, UPDATES_BY_IP];

// Every binding there is, as the wrangler files must declare them.
export const ALL_RATE_LIMITS: readonly RateLimit[] = [...RATE_LIMITS];

// Exact paths whose mutating requests skip every limit: only routes that authenticate with their own secret and
// must never be throttled by IP (a webhook, if there's ever one). None.
export const RATE_LIMIT_EXEMPT_PATHS: readonly string[] = [];
