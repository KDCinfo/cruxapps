// The email updates routes' answers once their requests are read (POST /api/updates/subscribe and
// POST /api/updates/confirm), apart from the runtime so every path can be tested: not set up, Turnstile passing,
// failing or out, Resend failing, and links that are good, expired or tampered with. (From Clock of Ages'.)
//
// Nothing is stored by the site. A sign-up only sends an email; the address joins the list (at Resend) when someone
// holding that email presses the confirm page's button.
//
// A sign-up's answer never depends on whether the address is already on the list: the route doesn't look. Every
// accepted sign-up sends a confirmation, and confirming again changes nothing, so the answer, its timing and the
// calls made are the same for a new address and a known one.

import { CONTACT_EMAIL } from '../../shared/constants/site';
import { TURNSTILE, UPDATES_SENDER } from '../../shared/constants/updates';
import { logDebug } from '../../shared/utils/log';
import { confirmLink, UPDATES_STATUS, type SubscribeRequest } from '../../shared/utils/updates-api';
import { jsonResponse, NO_STORE, unavailableResponse } from './api-responses';
import { addContactToList, sendResendEmail } from './resend';
import { verifyTurnstile } from './turnstile';
import { confirmationEmail } from './updates-email';
import { canConfirm, canSubscribe, type UpdatesSettings } from './updates-settings';
import { signConfirmToken, verifyConfirmToken } from './updates-token';

/** What a sign-up's answer depends on, besides its body. */
export interface SubscribeContext {
  settings: UpdatesSettings;
  /** The site's origin: the confirmation link's, and the hostname Turnstile must have run on. */
  siteUrl: string;
  /** CF-Connecting-IP, for Turnstile. */
  clientIp: string | null;
  /** `npm run dev`, which logs the confirmation link (and never sends without the secrets). */
  dev: boolean;
  now: Date;
}

// A status with nothing more to say. Never cached: each answer is about one request.
function statusResponse(status: number): Response {
  return new Response(null, { headers: { 'cache-control': NO_STORE }, status });
}

/**
 * Answers a sign-up: checks Turnstile, then emails a confirmation link. Never adds the address to the list
 * (confirming does).
 * @param request - The validated body: the address (normalized) and the Turnstile token.
 * @param context - The settings and what else the answer depends on.
 * @returns 202 once the email is on its way; 403 if Turnstile didn't pass; 503 when updates aren't set up here, or
 *   Turnstile or Resend didn't answer.
 */
export async function subscribeResponse(request: SubscribeRequest, context: SubscribeContext): Promise<Response> {
  const { settings } = context;
  if (!canSubscribe(settings)) {
    // So the flow can be tried locally without Resend or Turnstile: the link a real send would contain.
    if (context.dev && settings.tokenSecret) {
      const link = confirmLink(context.siteUrl, await signConfirmToken(request.email, settings.tokenSecret, context.now));
      logDebug(`Email updates aren't set up here, so nothing was sent. The confirmation link would be:\n${link}`);
    }
    return unavailableResponse();
  }
  const verdict = await verifyTurnstile({
    action: TURNSTILE.action,
    hostname: new URL(context.siteUrl).hostname,
    remoteIp: context.clientIp,
    secret: settings.turnstile.secret,
    testKey: settings.turnstile.testKey,
    token: request.turnstileToken,
  });
  if (verdict === 'failed') {
    return jsonResponse({ error: 'Not verified.' }, { status: UPDATES_STATUS.notVerified });
  }
  if (verdict === 'unavailable') {
    return unavailableResponse();
  }
  const link = confirmLink(context.siteUrl, await signConfirmToken(request.email, settings.tokenSecret, context.now));
  if (context.dev) {
    logDebug(`The confirmation link for this sign-up:\n${link}`);
  }
  const email = confirmationEmail(link, context.siteUrl);
  const sent = await sendResendEmail(settings.resend.apiKey, {
    from: UPDATES_SENDER,
    to: request.email,
    ...email,
    replyTo: CONTACT_EMAIL,
  });
  return sent ? statusResponse(UPDATES_STATUS.sent) : unavailableResponse();
}

/**
 * Answers the confirm page's button: checks the link's token and puts its address on the list.
 * @param token - The token, already checked for shape (confirmTokenSchema).
 * @param context - The settings, `npm run dev`, and the time.
 * @returns 204 once the address is on the list (or already was); 410 for an expired link; 400 for one that isn't
 *   ours; 503 when updates aren't set up here or Resend didn't answer.
 */
export async function confirmResponse(token: string, context: Omit<SubscribeContext, 'clientIp' | 'siteUrl'>): Promise<Response> {
  const { settings } = context;
  if (!settings.tokenSecret) {
    return unavailableResponse();
  }
  const check = await verifyConfirmToken(token, settings.tokenSecret, context.now);
  if (!check.ok) {
    logDebug(`A confirmation link was refused (${check.reason}).`);
    return jsonResponse({ error: check.reason === 'expired' ? 'Expired.' : 'Invalid.' }, {
      status: check.reason === 'expired' ? UPDATES_STATUS.expired : UPDATES_STATUS.invalid,
    });
  }
  if (!canConfirm(settings)) {
    if (context.dev) {
      logDebug('Email updates aren\'t set up here, so the address wasn\'t added to a list.');
    }
    return unavailableResponse();
  }
  return (await addContactToList(settings.resend, check.email)) ? statusResponse(UPDATES_STATUS.confirmed) : unavailableResponse();
}
