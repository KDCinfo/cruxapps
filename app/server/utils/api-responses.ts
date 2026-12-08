// The JSON API's responses and request bodies (so far, the email updates' routes). Refusals say as little as
// possible: a client learns that something didn't work, not why. (From the Singing Orrery's.)

import { getRequestHeader, readRawBody, type H3Event } from 'h3';

const JSON_TYPE = 'application/json; charset=utf-8';
export const NO_STORE = 'no-store';

/**
 * A JSON response, never cached: each answer is about one request.
 * @param body - Anything JSON can hold.
 * @param options.status - The status (200 by default).
 * @returns The response.
 */
export function jsonResponse(body: unknown, options: { status?: number } = {}): Response {
  return new Response(JSON.stringify(body), {
    headers: { 'cache-control': NO_STORE, 'content-type': JSON_TYPE },
    status: options.status ?? 200,
  });
}

// A request the API understood but won't accept (a malformed body, say).
export function badRequestResponse(status: 400 | 413 | 415 = 400): Response {
  return jsonResponse({ error: 'Bad request.' }, { status });
}

// Not set up in this environment, or an outside service didn't answer. The page carries on without it.
export function unavailableResponse(): Response {
  return jsonResponse({ error: 'Unavailable.' }, { status: 503 });
}

// Throttled by a rate limit: try again after its period (server/middleware/rate-limit.ts).
export function tooManyRequestsResponse(retryAfterSeconds: number): Response {
  const response = jsonResponse({ error: 'Too many requests.' }, { status: 429 });
  response.headers.set('retry-after', String(retryAfterSeconds));
  return response;
}

/** A request body read as JSON, or why it couldn't be. */
export type JsonBody = { ok: true; value: unknown } | { ok: false; status: 400 | 413 | 415 };

// JSON.parse only reports invalid text by throwing, and an invalid body is an expected outcome, so it becomes a
// result here.
function parseJsonBody(text: string): JsonBody {
  try {
    return { ok: true, value: JSON.parse(text) };
  } catch {
    return { ok: false, status: 400 };
  }
}

/**
 * Reads a small JSON request body. Requiring the JSON content type also means a browser can't send it from another
 * site without a CORS preflight, which this API never grants.
 * @param event - The request.
 * @param maxBytes - The largest body accepted.
 * @returns The parsed value, or the status to refuse it with.
 */
export async function readJsonBody(event: H3Event, maxBytes: number): Promise<JsonBody> {
  if (!/^application\/json\s*(?:;|$)/i.test(getRequestHeader(event, 'content-type') ?? '')) {
    return { ok: false, status: 415 };
  }
  if (Number(getRequestHeader(event, 'content-length') ?? 0) > maxBytes) {
    return { ok: false, status: 413 };
  }
  const text = (await readRawBody(event, 'utf8')) ?? '';
  if (new TextEncoder().encode(text).length > maxBytes) {
    return { ok: false, status: 413 };
  }
  return parseJsonBody(text);
}
