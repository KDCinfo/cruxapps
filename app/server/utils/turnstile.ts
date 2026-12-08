// Cloudflare Turnstile's server-side check (Siteverify), for the email sign-up form on /updates. The browser's
// widget hands the form a token; only the server can redeem it, once, with the secret key
// (NUXT_TURNSTILE_SECRET_KEY). It fails closed: a request goes ahead only on a clear pass for this site's hostname
// and the form's own action (so a token made elsewhere can't be spent here). An outage (no answer, a timeout, a 5xx,
// Cloudflare's own internal error) isn't the visitor's fault, so it's reported apart from a failed check, and the
// form asks them to try again later rather than calling them a robot. (From the Singing Orrery's.)

import { z } from '../../shared/zod';
import { TURNSTILE } from '../../shared/constants/updates';
import { logDebug, logError } from '../../shared/utils/log';

/** How a token fared: passed, failed (a bot, an old or reused token), or couldn't be checked. */
export type TurnstileOutcome = 'failed' | 'passed' | 'unavailable';

// Siteverify's answer, as far as this check reads it.
const siteverifySchema = z.object({
  'action': z.string().optional(),
  'error-codes': z.array(z.string()).optional(),
  'hostname': z.string().optional(),
  'success': z.boolean(),
});

// Error codes that mean our side or Cloudflare's is at fault, not the visitor's token.
const OUR_PROBLEMS = new Set(['bad-request', 'internal-error', 'invalid-input-secret', 'missing-input-secret']);

/** What a check needs. */
export interface TurnstileCheck {
  /** The secret key. */
  secret: string;
  /** The token the browser's widget gave the form. */
  token: string;
  /** The form's action (TURNSTILE.action), which the token must carry. */
  action: string;
  /** CF-Connecting-IP, passed on so Cloudflare can match the token to the visitor; optional. */
  remoteIp?: string | null;
  /** The hostname the widget must have run on: the site's own (from its site URL). */
  hostname: string;
  /**
   * Cloudflare's test secret keys (dev only) answer with placeholder hostnames and actions, so the check skips
   * comparing them. updates-settings.ts never lets a test key reach a deployed Worker.
   */
  testKey: boolean;
  /** How long to wait for Siteverify (TURNSTILE.timeoutMs unless a test says). */
  timeoutMs?: number;
}

// Siteverify's JSON reports a bad body only by throwing.
async function readJson(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    return null;
  }
}

/**
 * Redeems a form's Turnstile token.
 * @param check - The secret, the token and what it must match (the site's hostname, the form's action).
 * @returns 'passed', 'failed', or 'unavailable' when Siteverify couldn't be asked or didn't answer.
 */
export async function verifyTurnstile(check: TurnstileCheck): Promise<TurnstileOutcome> {
  // An empty or oversized token can't be real; no need to ask (and a form without a site key sends '').
  if (check.token === '' || check.token.length > TURNSTILE.tokenMaxLength) {
    logDebug(`A request for ${check.action} came without a usable Turnstile token.`);
    return 'failed';
  }
  const body = new URLSearchParams({ response: check.token, secret: check.secret });
  if (check.remoteIp) {
    body.set('remoteip', check.remoteIp);
  }
  let response: Response;
  // Siteverify is a network service like any other; if it can't be reached in time, nobody can sign up for a
  // moment, and the form says so.
  try {
    response = await fetch(TURNSTILE.siteverifyUrl, { body, method: 'POST', signal: AbortSignal.timeout(check.timeoutMs ?? TURNSTILE.timeoutMs) });
  } catch (error) {
    logError('Turnstile\'s Siteverify couldn\'t be reached.', error);
    return 'unavailable';
  }
  const answer = siteverifySchema.safeParse(response.ok ? await readJson(response) : null);
  if (!answer.success) {
    logError(`Turnstile's Siteverify answered ${response.status} without a readable verdict.`);
    return 'unavailable';
  }
  const { action, hostname, success } = answer.data;
  const codes = answer.data['error-codes'] ?? [];
  if (!success) {
    if (codes.some((code) => OUR_PROBLEMS.has(code))) {
      logError(`Turnstile couldn't check a request for ${check.action}: ${codes.join(', ')}.`);
      return 'unavailable';
    }
    logDebug(`Turnstile refused a request for ${check.action}: ${codes.join(', ') || 'no reason given'}.`);
    return 'failed';
  }
  // A pass from another site or another form (a token lifted from elsewhere) is no pass here.
  if (!check.testKey && (hostname !== check.hostname || action !== check.action)) {
    logDebug(`Turnstile passed a token for ${hostname ?? 'no hostname'} / ${action ?? 'no action'}, not ${check.action}.`);
    return 'failed';
  }
  return 'passed';
}
