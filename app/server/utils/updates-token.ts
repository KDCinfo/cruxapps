// The confirmation link's token: the address it was made for and when it stops working, signed with HMAC-SHA-256
// under a runtime secret (NUXT_UPDATES_TOKEN_SECRET). Nothing is stored anywhere: the signature is the only proof
// that this site made the token, so confirming needs no database, and the address is only ever added to the list by
// someone holding the email.
//
// Shape: `v1.<payload>.<signature>`, both parts base64url. The payload is JSON, readable by anyone with the link
// (which is the address's owner); it's signed, not encrypted. The signature covers the version and the payload, and
// the payload names its purpose, so a token can't be repurposed if another kind is ever added. A token works until
// it expires, as often as it's used: confirming twice changes nothing. The signing itself is signed-token.ts.

import { z } from '../../shared/zod';
import { CONFIRM_TOKEN_TTL_HOURS } from '../../shared/constants/updates';
import { emailAddressSchema } from '../../shared/utils/updates-api';
import { signToken, verifyToken } from './signed-token';

const VERSION = 'v1';
const PURPOSE = 'confirm-updates';
const TTL_SECONDS = CONFIRM_TOKEN_TTL_HOURS * 3600;

const payloadSchema = z.strictObject({
  email: emailAddressSchema,
  // When the token stops working, in seconds since the epoch.
  expires: z.number().int().positive(),
  purpose: z.literal(PURPOSE),
});

/** What a token says, once it's checked: its address, or why it can't be used. */
export type TokenCheck = { email: string; ok: true } | { ok: false; reason: 'expired' | 'invalid' };

/**
 * Makes a confirmation token.
 * @param email - The address, already validated and normalized (emailAddressSchema).
 * @param secret - The signing secret.
 * @param now - The time it's made.
 * @returns The token, about 150 characters.
 */
export async function signConfirmToken(email: string, secret: string, now: Date): Promise<string> {
  return signToken(VERSION, { email, expires: Math.floor(now.getTime() / 1000) + TTL_SECONDS, purpose: PURPOSE }, secret);
}

/**
 * Checks a confirmation token: its signature first (crypto.subtle.verify compares in constant time), and only then
 * what it says. A tampered token is 'invalid' even if it also claims a later expiry.
 * @param token - The token, as the confirm page sent it.
 * @param secret - The signing secret.
 * @param now - The time it's checked.
 * @returns Its address, or 'expired' or 'invalid'.
 */
export async function verifyConfirmToken(token: string, secret: string, now: Date): Promise<TokenCheck> {
  const payload = payloadSchema.safeParse(await verifyToken(token, VERSION, secret));
  if (!payload.success) {
    return { ok: false, reason: 'invalid' };
  }
  if (payload.data.expires <= Math.floor(now.getTime() / 1000)) {
    return { ok: false, reason: 'expired' };
  }
  return { email: payload.data.email, ok: true };
}
