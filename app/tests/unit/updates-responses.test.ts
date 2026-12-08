// The email updates routes' answers, against stand-ins for Resend and Siteverify: a sign-up sends one
// confirmation email and nothing else (the same answer, and the same calls, for a new address and one
// already on the list); confirming puts the address on the list; and every way it can't (not set up,
// Turnstile failing or out, Resend failing, links expired or tampered with) is the right status.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { confirmResponse, subscribeResponse, type SubscribeContext } from '#server/utils/updates-responses';
import { resolveUpdatesSettings, type UpdatesConfig } from '#server/utils/updates-settings';
import { signConfirmToken } from '#server/utils/updates-token';
import { PATHS } from '#shared/constants/site';
import { CONFIRM_TOKEN_TTL_HOURS, UPDATES_SENDER } from '#shared/constants/updates';
import { setDebugLogging } from '#shared/utils/log';
import { readConfirmToken, UPDATES_STATUS } from '#shared/utils/updates-api';
import { COPY } from '~/constants/copy';
import { fakeServices, GOOD_UPDATES_CONFIG, knownContact, type FakeServices } from './support/fake-services';

const SITE_URL = 'https://staging.cruxially.com';
const NOW = new Date('2026-10-21T12:00:00Z');
const EMAIL = 'ada@example.com';
const REQUEST = { email: EMAIL, turnstileToken: 'a-token-from-the-widget' };

const settingsFor = (config: Partial<UpdatesConfig> = {}, dev = false) => resolveUpdatesSettings({ ...GOOD_UPDATES_CONFIG, ...config }, { dev });

function context(overrides: Partial<SubscribeContext> = {}): SubscribeContext {
  return { clientIp: '203.0.113.7', dev: false, now: NOW, settings: settingsFor(), siteUrl: SITE_URL, ...overrides };
}

// Everything about a response a client could tell apart.
async function snapshot(response: Response) {
  return { body: await response.text(), headers: [...response.headers.entries()], status: response.status };
}

// The token in the confirmation email the stand-in last "sent".
function sentToken(services: FakeServices): string {
  const link = /href="([^"]+)"/.exec(services.sent.at(-1)?.html ?? '')?.[1]?.replace(/&amp;/g, '&') ?? '';
  return readConfirmToken(new URL(link).hash) ?? '';
}

let services: FakeServices;
let consoleError: ReturnType<typeof vi.spyOn>;
let consoleDebug: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  services = fakeServices('staging.cruxially.com');
  consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
  // Server-side debug lines go out through console.log (shared/utils/log.ts).
  consoleDebug = vi.spyOn(console, 'log').mockImplementation(() => {});
  setDebugLogging(true);
});

afterEach(() => {
  consoleError.mockRestore();
  consoleDebug.mockRestore();
  setDebugLogging(false);
  vi.unstubAllGlobals();
});

describe('a sign-up', () => {
  it('checks Turnstile, then sends one confirmation email (202), and adds no one to the list', async () => {
    const response = await subscribeResponse(REQUEST, context());
    expect(response.status).toBe(UPDATES_STATUS.sent);
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(services.calls.map((call) => `${call.method} ${call.path}`)).toEqual(['POST siteverify', 'POST /emails']);
    expect(services.calls[0]?.body).toMatchObject({ remoteip: '203.0.113.7', response: REQUEST.turnstileToken, secret: GOOD_UPDATES_CONFIG.turnstileSecretKey });
    expect(services.contacts.size).toBe(0);
    const [email] = services.sent;
    expect(email).toMatchObject({ from: UPDATES_SENDER, subject: COPY.updatesEmail.subject, to: [EMAIL] });
    expect(UPDATES_SENDER).toBe('Cruxially <updates@cruxially.com>');
  });

  it('sends a link to this site\'s confirm page, with a token for that address in its fragment', async () => {
    await subscribeResponse(REQUEST, context());
    const [email] = services.sent;
    const link = /href="([^"]+)"/.exec(email?.html ?? '')?.[1] ?? '';
    expect(link.startsWith(`${SITE_URL}${PATHS.updatesConfirm}#token=v1.`)).toBe(true);
    // The same link in the plain text, the expiry, and the "not you?" line.
    expect(email?.text).toContain(link);
    expect(email?.text).toContain(COPY.updatesEmail.expiry(CONFIRM_TOKEN_TTL_HOURS));
    expect(email?.html).toContain(COPY.updatesEmail.notYou);
    // Nothing that loads from elsewhere: no images, no tracking pixel.
    expect(email?.html).not.toMatch(/<img|<script|<link/i);
    // And the token confirms.
    expect((await confirmResponse(sentToken(services), { dev: false, now: NOW, settings: settingsFor() })).status).toBe(UPDATES_STATUS.confirmed);
    expect(services.contacts.has(EMAIL)).toBe(true);
  });

  it('answers exactly the same for an address already on the list, without looking it up', async () => {
    const fresh = await snapshot(await subscribeResponse(REQUEST, context()));
    const freshCalls = services.calls.map((call) => `${call.method} ${call.path}`);
    services = fakeServices('staging.cruxially.com');
    knownContact(services, EMAIL, { segments: [GOOD_UPDATES_CONFIG.resendSegmentId] });
    const known = await snapshot(await subscribeResponse(REQUEST, context()));
    expect(known).toEqual(fresh);
    // The same calls too: Resend's contacts are never consulted at sign-up.
    expect(services.calls.map((call) => `${call.method} ${call.path}`)).toEqual(freshCalls);
    expect(services.calls.some((call) => call.path.startsWith('/contacts'))).toBe(false);
    // The same for one that has since unsubscribed.
    services = fakeServices('staging.cruxially.com');
    knownContact(services, EMAIL, { unsubscribed: true });
    expect(await snapshot(await subscribeResponse(REQUEST, context()))).toEqual(fresh);
  });

  it('is refused (403) when Turnstile fails it, and sends nothing', async () => {
    services.siteverify = { 'error-codes': ['invalid-input-response'], 'success': false };
    const response = await subscribeResponse(REQUEST, context());
    expect(response.status).toBe(UPDATES_STATUS.notVerified);
    expect(services.sent).toEqual([]);
  });

  it('is refused when Turnstile passed it for another site', async () => {
    services.siteverify = { ...services.siteverify, hostname: 'cruxially.com' };
    expect((await subscribeResponse(REQUEST, context())).status).toBe(UPDATES_STATUS.notVerified);
  });

  it('is a friendly 503 when Turnstile is out, or Resend won\'t send', async () => {
    vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new TypeError('fetch failed'))));
    expect((await subscribeResponse(REQUEST, context())).status).toBe(UPDATES_STATUS.unavailable);
    services = fakeServices('staging.cruxially.com');
    services.resendFailure = 500;
    expect((await subscribeResponse(REQUEST, context())).status).toBe(UPDATES_STATUS.unavailable);
    expect(consoleError).toHaveBeenCalledTimes(2);
  });

  it('is a 503 where updates aren\'t set up (a local build, a Worker not yet set up), asking no one', async () => {
    const response = await subscribeResponse(REQUEST, context({ settings: settingsFor({ resendApiKey: '', resendSegmentId: '', resendTopicId: '', turnstileSecretKey: '', updatesTokenSecret: '' }) }));
    expect(response.status).toBe(UPDATES_STATUS.unavailable);
    expect(services.calls).toEqual([]);
    expect(consoleError).not.toHaveBeenCalled();
    // Outside dev, no link is ever logged.
    expect(JSON.stringify(consoleDebug.mock.calls)).not.toContain(PATHS.updatesConfirm);
  });

  it('logs the link a real send would contain, in npm run dev without the secrets, so the flow can be tried', async () => {
    const none = { resendApiKey: '', resendSegmentId: '', resendTopicId: '', turnstileSecretKey: '', updatesTokenSecret: '' };
    const settings = settingsFor(none, true);
    const response = await subscribeResponse(REQUEST, context({ dev: true, settings, siteUrl: 'http://localhost:3080' }));
    expect(response.status).toBe(UPDATES_STATUS.unavailable);
    expect(services.calls).toEqual([]);
    const logged = consoleDebug.mock.calls.map((call: unknown[]) => String(call[1])).join('\n');
    const link = /http:\/\/localhost:3080\/updates\/confirm#token=\S+/.exec(logged)?.[0] ?? '';
    expect(link).not.toBe('');
    // That link's token works in dev: the confirm page says updates aren't set up, not that it's bad.
    const token = readConfirmToken(new URL(link).hash) ?? '';
    expect((await confirmResponse(token, { dev: true, now: NOW, settings })).status).toBe(UPDATES_STATUS.unavailable);
  });
});

describe('confirming', () => {
  const token = (email = EMAIL, made = NOW) => signConfirmToken(email, GOOD_UPDATES_CONFIG.updatesTokenSecret, made);

  it('puts the address on the list (204), and again changes nothing', async () => {
    const link = await token();
    const first = await confirmResponse(link, { dev: false, now: NOW, settings: settingsFor() });
    expect(first.status).toBe(UPDATES_STATUS.confirmed);
    expect(first.headers.get('cache-control')).toBe('no-store');
    // In the shared segment, and opted into this site's topic, which is what keeps it apart from the Orrery's list.
    expect(services.contacts.get(EMAIL)?.segments.has(GOOD_UPDATES_CONFIG.resendSegmentId)).toBe(true);
    expect(services.contacts.get(EMAIL)?.topics.get(GOOD_UPDATES_CONFIG.resendTopicId)).toBe('opt_in');
    // A replay, a day later, is the same answer and the same list.
    expect((await confirmResponse(link, { dev: false, now: new Date(NOW.getTime() + 86400000), settings: settingsFor() })).status).toBe(UPDATES_STATUS.confirmed);
    expect(services.contacts.size).toBe(1);
  });

  it('turns away an expired link (410) and a tampered one (400), touching nothing', async () => {
    const expired = await confirmResponse(await token(EMAIL, new Date(NOW.getTime() - (CONFIRM_TOKEN_TTL_HOURS + 1) * 3600000)), { dev: false, now: NOW, settings: settingsFor() });
    expect(expired.status).toBe(UPDATES_STATUS.expired);
    expect(expired.headers.get('cache-control')).toBe('no-store');
    const forged = await signConfirmToken('eve@example.com', 'some-other-secret-that-is-long-enough', NOW);
    expect((await confirmResponse(forged, { dev: false, now: NOW, settings: settingsFor() })).status).toBe(UPDATES_STATUS.invalid);
    expect(services.calls).toEqual([]);
  });

  it('is a 503 when Resend fails, or updates aren\'t set up here', async () => {
    services.resendFailure = 503;
    expect((await confirmResponse(await token(), { dev: false, now: NOW, settings: settingsFor() })).status).toBe(UPDATES_STATUS.unavailable);
    expect((await confirmResponse(await token(), { dev: false, now: NOW, settings: settingsFor({ updatesTokenSecret: '' }) })).status).toBe(UPDATES_STATUS.unavailable);
    expect((await confirmResponse(await token(), { dev: false, now: NOW, settings: settingsFor({ resendApiKey: '' }) })).status).toBe(UPDATES_STATUS.unavailable);
    expect((await confirmResponse(await token(), { dev: false, now: NOW, settings: settingsFor({ resendTopicId: '' }) })).status).toBe(UPDATES_STATUS.unavailable);
  });

  it('needs no Turnstile secret: links already sent still work while sign-ups are off', async () => {
    expect((await confirmResponse(await token(), { dev: false, now: NOW, settings: settingsFor({ turnstileSecretKey: '' }) })).status).toBe(UPDATES_STATUS.confirmed);
  });
});
