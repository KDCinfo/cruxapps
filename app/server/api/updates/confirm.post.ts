// POST /api/updates/confirm: the confirm page's button. The body is { token }, from the confirmation email's link; a
// genuine, unexpired token adds its address to the list (utils/updates-responses.ts). Confirming is only ever a POST
// from that button, never the link's own GET, because email scanners open links by themselves.
//
// Both rate limits apply before anything is read (middleware/rate-limit.ts): the IP safety net and the updates
// routes' stricter one.

import { UPDATES_MAX_BODY_BYTES } from '../../../shared/constants/updates';
import { logDebug } from '../../../shared/utils/log';
import { confirmRequestSchema } from '../../../shared/utils/updates-api';
import { badRequestResponse, readJsonBody } from '../../utils/api-responses';
import { confirmResponse } from '../../utils/updates-responses';
import { reportUpdatesSettings, resolveUpdatesSettings } from '../../utils/updates-settings';

export default defineEventHandler(async (event) => {
  const body = await readJsonBody(event, UPDATES_MAX_BODY_BYTES);
  if (!body.ok) {
    return badRequestResponse(body.status);
  }
  const request = confirmRequestSchema.safeParse(body.value);
  if (!request.success) {
    logDebug('A confirmation was refused: not a token.');
    return badRequestResponse();
  }
  const config = useRuntimeConfig(event);
  const settings = resolveUpdatesSettings(config, { dev: import.meta.dev });
  reportUpdatesSettings(config, settings, { dev: import.meta.dev });
  return confirmResponse(request.data.token, { dev: import.meta.dev, now: new Date(), settings });
});
