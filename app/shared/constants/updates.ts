// Email updates (decided 2026-11-25, as the toys have them): one kind of email, sent when a new toy joins the
// collection. Addresses are collected for that only, with double opt-in, kept only at Resend (the site stores
// nothing), with an unsubscribe link in every email, and never shared or used for anything else. They're for people
// 13 and older. The sign-up form on /updates is checked by Cloudflare Turnstile. Each toy's own release news stays
// on its own site, with its own sign-up and its own topic.

import { SITE_NAME } from './site';

// Who the emails come from: the collection's own address on its own sending domain, cruxially.com, which the toys
// share (each toy sends as its own name there: singingorrery@ and clockofages@). The domain must be verified in
// Resend (app/DEPLOY.md, 6.1). In use since 2026-11-25; any address at the domain works without a mailbox.
export const UPDATES_SENDER = `${SITE_NAME} <updates@cruxially.com>`;

// What a new toy's announcement is sent to, as Resend's dashboard names them (app/DEPLOY.md, 6.5). The segments are
// shared with the toys, so a broadcast must carry this site's topic, or it reaches every toy's people too.
export const UPDATES_BROADCAST = {
  segment: 'Updates',
  stagingSegment: 'Updates (staging)',
  topic: SITE_NAME,
} as const;

// How long a confirmation link works. Long enough for an email read the next day; short enough that an old email
// lying around can't sign anyone up much later.
export const CONFIRM_TOKEN_TTL_HOURS = 48;

// The longest address a sign-up takes (RFC 5321's limit on a path).
export const EMAIL_MAX_LENGTH = 254;
// The longest confirmation token the API takes: far more than a real one (about 150 characters).
export const CONFIRM_TOKEN_MAX_LENGTH = 1024;
// The largest request body either route reads: an address, a token and the JSON around them.
export const UPDATES_MAX_BODY_BYTES = 4096;

// Cloudflare Turnstile, the bot check on the sign-up form. Its script must load from Cloudflare (it can't be
// self-hosted), so the form's page allows exactly this origin for scripts and frames, and no other page does
// (FORM_PAGE_PATHS in ./site.ts).
export const TURNSTILE = {
  // Named per form, and checked on the server so a token from another form can't be replayed here.
  action: 'updates-subscribe',
  origin: 'https://challenges.cloudflare.com',
  // Explicit rendering: the form renders and resets its own widget.
  scriptUrl: 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit',
  siteverifyUrl: 'https://challenges.cloudflare.com/turnstile/v0/siteverify',
  // Turnstile's own limit on a token's length.
  tokenMaxLength: 2048,
  // How long the server waits for Siteverify, and the browser for the script, before giving up.
  timeoutMs: 10_000,
} as const;

// Cloudflare's published test keys (developers.cloudflare.com/turnstile/troubleshooting/testing/). They work on any
// hostname and always pass (or always fail), so they're for `npm run dev`, local builds and the tests only: a deploy
// refuses them (shared/utils/build-settings.ts, server/utils/updates-settings.ts).
export const TURNSTILE_TEST_SITE_KEYS: readonly string[] = [
  '1x00000000000000000000AA',
  '2x00000000000000000000AB',
  '1x00000000000000000000BB',
  '2x00000000000000000000BB',
  '3x00000000000000000000FF',
];
export const TURNSTILE_TEST_SECRET_KEYS: readonly string[] = [
  '1x0000000000000000000000000000000AA',
  '2x0000000000000000000000000000000AA',
  '3x0000000000000000000000000000000AA',
];

// Resend's API, which holds the list (one segment per environment, shared with the toys, and this site's topic) and
// sends the confirmation email.
export const RESEND = {
  apiOrigin: 'https://api.resend.com',
  // How long the server waits for each call before giving up and answering 503.
  timeoutMs: 10_000,
  // Topics read per call when every one of the account's topics is needed: Resend's largest page.
  topicsPageSize: 100,
  // The most pages of topics one confirmation reads. The account has one topic per site, so far more than that is
  // a mistake (or a listing that never ends), and the confirmation fails rather than reading forever.
  topicsMaxPages: 10,
} as const;
