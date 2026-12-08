// The rate limits: every mutating request (POST, PUT, PATCH, DELETE) the Worker handles is throttled by client IP
// (the global safety net), so each new route is covered without any code of its own, and some routes also get a
// stricter limit of their own (the email updates' routes). Everything else returns at once: GETs, and so every page
// and file. The decisions and their fail-open rules are in utils/rate-limit.ts; the limits in
// shared/constants/rate-limits.ts.

import { tooManyRequestsResponse } from '../utils/api-responses';
import { checkMutationRateLimit, MUTATING_METHODS, rateLimitsFor } from '../utils/rate-limit';

export default defineEventHandler(async (event) => {
  if (!MUTATING_METHODS.has(event.method)) {
    return;
  }
  const env = event.context.cloudflare?.env as Record<string, unknown> | undefined;
  const path = getRequestURL(event).pathname;
  const clientAddress = getRequestHeader(event, 'cf-connecting-ip');
  for (const limit of rateLimitsFor(path)) {
    const outcome = await checkMutationRateLimit({
      binding: env?.[limit.binding],
      clientAddress,
      dev: import.meta.dev,
      limit,
      method: event.method,
      path,
    });
    if (outcome === 'limited') {
      return tooManyRequestsResponse(limit.period);
    }
  }
});
