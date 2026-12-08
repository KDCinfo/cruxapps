// The email updates' API contract, shared by the browser and the Worker: the routes' paths, what each takes, the
// statuses each answers with, and how the browser reads them. The Worker treats every request as untrusted
// (server/api/updates/). (From Clock of Ages', from the Singing Orrery's.)
//
// POST /api/updates/subscribe  { email, turnstileToken }: checks the Turnstile token and emails a confirmation
//                              link. Its answer is the same whether or not the address is already on the list, so
//                              the form can't be used to find out who is.
// POST /api/updates/confirm    { token }: the confirm page's button. Adds the address the token was made for to the
//                              list. Never a GET: email scanners open links by themselves.

import { z } from '../zod';
import { PATHS, UPDATES_API_PREFIX } from '../constants/site';
import { CONFIRM_TOKEN_MAX_LENGTH, EMAIL_MAX_LENGTH, TURNSTILE } from '../constants/updates';

export const UPDATES_API_PATHS = {
  confirm: `${UPDATES_API_PREFIX}confirm`,
  subscribe: `${UPDATES_API_PREFIX}subscribe`,
} as const;

// The statuses that mean something to the form and the confirm page. Anything else (413, 415, 5xx other than 503)
// is a plain "something went wrong".
export const UPDATES_STATUS = {
  // The address the token was made for is on the list (or already was).
  confirmed: 204,
  // The confirmation link has expired; a new sign-up sends a fresh one.
  expired: 410,
  // A malformed address, or a token that isn't one of ours (tampered, cut short).
  invalid: 400,
  // Turnstile didn't pass the sign-up.
  notVerified: 403,
  // The confirmation email is on its way, if the address can take one.
  sent: 202,
  tooMany: 429,
  // Not set up in this environment, or Resend or Turnstile didn't answer.
  unavailable: 503,
} as const;

/**
 * An email address as someone types it: trimmed and lowercased (so one inbox is one contact), at most
 * EMAIL_MAX_LENGTH characters, in the everyday shape Zod checks (no quoted or international forms). The real check
 * is the confirmation email arriving.
 */
export const emailAddressSchema = z.string().trim().toLowerCase().max(EMAIL_MAX_LENGTH).pipe(z.email());

/** POST /api/updates/subscribe's body. The token is empty when this build has no Turnstile site key. */
export const subscribeRequestSchema = z.strictObject({
  email: emailAddressSchema,
  turnstileToken: z.string().max(TURNSTILE.tokenMaxLength),
});

export type SubscribeRequest = z.infer<typeof subscribeRequestSchema>;

/**
 * A confirmation token's shape: a version, then two base64url parts (server/utils/updates-token.ts). Only the
 * server can tell whether one is genuine; the shape lets the confirm page spot a link that was cut short without
 * asking.
 */
export const confirmTokenSchema = z.string().max(CONFIRM_TOKEN_MAX_LENGTH).regex(/^v\d+\.[\w-]+\.[\w-]+$/);

/** POST /api/updates/confirm's body. */
export const confirmRequestSchema = z.strictObject({ token: confirmTokenSchema });

// The confirmation link carries its token in the fragment (#token=…), which browsers never send to a server: it
// stays out of request logs and Referer headers, and the confirm page reads it itself.
const CONFIRM_TOKEN_PARAM = 'token';

/**
 * The link a confirmation email carries.
 * @param siteUrl - The site's origin (the build's own, so staging's emails point at staging).
 * @param token - A confirmation token.
 * @returns The absolute link.
 */
export function confirmLink(siteUrl: string, token: string): string {
  return `${siteUrl}${PATHS.updatesConfirm}#${new URLSearchParams({ [CONFIRM_TOKEN_PARAM]: token })}`;
}

/**
 * The token in the confirm page's fragment.
 * @param hash - location.hash ("#token=…").
 * @returns The token, or null if there's none or it isn't a token's shape (a link cut short).
 */
export function readConfirmToken(hash: string): string | null {
  const token = new URLSearchParams(hash.replace(/^#/, '')).get(CONFIRM_TOKEN_PARAM);
  return confirmTokenSchema.safeParse(token).success ? token : null;
}

/** How a sign-up went, as the form tells it. */
export type SubscribeOutcome = 'error' | 'invalid-email' | 'not-verified' | 'offline' | 'sent' | 'too-many' | 'unavailable';

/**
 * Reads the answer to POST /api/updates/subscribe.
 * @param status - The response's status, or null if the request got no answer.
 * @returns The outcome to show.
 */
export function readSubscribeAnswer(status: number | null): SubscribeOutcome {
  switch (status) {
    case null: return 'offline';
    case UPDATES_STATUS.sent: return 'sent';
    case UPDATES_STATUS.invalid: return 'invalid-email';
    case UPDATES_STATUS.notVerified: return 'not-verified';
    case UPDATES_STATUS.tooMany: return 'too-many';
    case UPDATES_STATUS.unavailable: return 'unavailable';
    default: return 'error';
  }
}

/** How a confirmation went, as the confirm page tells it. */
export type ConfirmOutcome = 'confirmed' | 'error' | 'expired' | 'invalid' | 'offline' | 'too-many' | 'unavailable';

/**
 * Reads the answer to POST /api/updates/confirm.
 * @param status - The response's status, or null if the request got no answer.
 * @returns The outcome to show.
 */
export function readConfirmAnswer(status: number | null): ConfirmOutcome {
  switch (status) {
    case null: return 'offline';
    case UPDATES_STATUS.confirmed: return 'confirmed';
    case UPDATES_STATUS.expired: return 'expired';
    case UPDATES_STATUS.invalid: return 'invalid';
    case UPDATES_STATUS.tooMany: return 'too-many';
    case UPDATES_STATUS.unavailable: return 'unavailable';
    default: return 'error';
  }
}
