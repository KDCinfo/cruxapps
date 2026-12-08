// Small requests to the site's own API whose answer is just a status (the email updates' routes). (From the Singing
// Orrery's.)

import { logDebug } from '#shared/utils/log';

/**
 * Posts a small JSON body (never in the address) and reads only the status.
 * @param path - The route.
 * @param body - The body, sent as JSON.
 * @returns The status, or null if there was no answer (fetch reports a network failure only by rejecting). Never
 *   rejects.
 */
export function postForStatus(path: string, body: object): Promise<number | null> {
  return $fetch.raw(path, { body, ignoreResponseError: true, method: 'POST' }).then(
    (response) => response.status,
    (error: unknown) => {
      logDebug(`${path} couldn't be reached.`, error);
      return null;
    },
  );
}
