// POST /api/updates/subscribe: the sign-up form on /updates. The body is { email, turnstileToken }, nothing else. A
// Turnstile pass sends a confirmation email whose link adds the address to the list once pressed; the answer is the
// same whether or not the address is already on it (utils/updates-responses.ts).
//
// Both rate limits apply before anything is read (middleware/rate-limit.ts): the IP safety net and the updates
// routes' stricter one.

import { UPDATES_MAX_BODY_BYTES } from '../../../shared/constants/updates';
import { logDebug } from '../../../shared/utils/log';
import { subscribeRequestSchema } from '../../../shared/utils/updates-api';
import { badRequestResponse, readJsonBody } from '../../utils/api-responses';
import { subscribeResponse } from '../../utils/updates-responses';
import { reportUpdatesSettings, resolveUpdatesSettings } from '../../utils/updates-settings';

export default defineEventHandler(async (event) => {
  const body = await readJsonBody(event, UPDATES_MAX_BODY_BYTES);
  if (!body.ok) {
    return badRequestResponse(body.status);
  }
  const request = subscribeRequestSchema.safeParse(body.value);
  if (!request.success) {
    // The issues name the fields, never their values.
    logDebug('A sign-up was refused.', request.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.code}`));
    return badRequestResponse();
  }
  const config = useRuntimeConfig(event);
  const settings = resolveUpdatesSettings(config, { dev: import.meta.dev });
  reportUpdatesSettings(config, settings, { dev: import.meta.dev });
  return subscribeResponse(request.data, {
    clientIp: getRequestHeader(event, 'cf-connecting-ip') ?? null,
    dev: import.meta.dev,
    now: new Date(),
    settings,
    siteUrl: config.public.siteUrl,
  });
});
