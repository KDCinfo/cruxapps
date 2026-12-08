// The email updates' runtime settings, checked like the build variables: each value's shape, Cloudflare's
// test keys only in dev, the dev-only signing secret, and what's logged (by name, never the value).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  canConfirm,
  canSubscribe,
  DEV_TOKEN_SECRET,
  reportUpdatesSettings,
  resetUpdatesSettingsReport,
  resolveUpdatesSettings,
  type UpdatesConfig,
} from '#server/utils/updates-settings';
import { TURNSTILE_TEST_SECRET_KEYS } from '#shared/constants/updates';
import { setDebugLogging } from '#shared/utils/log';
import { GOOD_UPDATES_CONFIG as GOOD_CONFIG } from './support/fake-services';

const NONE: UpdatesConfig = { resendApiKey: '', resendSegmentId: '', resendTopicId: '', turnstileSecretKey: '', updatesTokenSecret: '' };

let consoleError: ReturnType<typeof vi.spyOn>;
let consoleDebug: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  resetUpdatesSettingsReport();
  consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
  // Server-side debug lines go out through console.log (shared/utils/log.ts).
  consoleDebug = vi.spyOn(console, 'log').mockImplementation(() => {});
  setDebugLogging(true);
});

afterEach(() => {
  consoleError.mockRestore();
  consoleDebug.mockRestore();
  setDebugLogging(false);
});

describe('the email updates\' settings', () => {
  it('are all usable when every value is set in its shape', () => {
    const settings = resolveUpdatesSettings(GOOD_CONFIG, { dev: false });
    expect(settings).toEqual({
      problems: [],
      resend: { apiKey: GOOD_CONFIG.resendApiKey, segmentId: GOOD_CONFIG.resendSegmentId, topicId: GOOD_CONFIG.resendTopicId },
      tokenSecret: GOOD_CONFIG.updatesTokenSecret,
      turnstile: { secret: GOOD_CONFIG.turnstileSecretKey, testKey: false },
    });
    expect(canSubscribe(settings)).toBe(true);
    expect(canConfirm(settings)).toBe(true);
  });

  it('turn sign-ups off when any one is missing, and confirming needs only Resend and the secret', () => {
    for (const key of Object.keys(GOOD_CONFIG) as (keyof UpdatesConfig)[]) {
      const settings = resolveUpdatesSettings({ ...GOOD_CONFIG, [key]: '' }, { dev: false });
      expect(canSubscribe(settings), key).toBe(false);
      expect(canConfirm(settings), key).toBe(key === 'turnstileSecretKey');
      expect(settings.problems, key).toEqual([]);
    }
    expect(canSubscribe(resolveUpdatesSettings(NONE, { dev: false }))).toBe(false);
  });

  it('refuse a value in the wrong shape, naming the variable, never the value', () => {
    const bad: Partial<UpdatesConfig>[] = [
      { resendApiKey: 'sk_live_0123456789' },
      { resendSegmentId: '../../emails' },
      { resendSegmentId: 'my-segment' },
      { resendTopicId: 'Cruxially' },
      { resendTopicId: `${GOOD_CONFIG.resendTopicId}/../../emails` },
      { turnstileSecretKey: '1x00000000000000000000AA' },
      { updatesTokenSecret: 'too short' },
      { updatesTokenSecret: 'has spaces in it but is otherwise quite long enough' },
    ];
    for (const change of bad) {
      const settings = resolveUpdatesSettings({ ...GOOD_CONFIG, ...change }, { dev: false });
      const [name] = Object.keys(change);
      expect(canSubscribe(settings), name).toBe(false);
      expect(settings.problems, name).toHaveLength(1);
      expect(settings.problems[0]).toMatch(/^NUXT_(RESEND|TURNSTILE|UPDATES)_[A-Z_]+: /);
      expect(settings.problems[0]).not.toContain(Object.values(change)[0]);
    }
  });

  it('check a value Nuxt turned into a number as its text, rather than taking it as unset', () => {
    const settings = resolveUpdatesSettings({ ...GOOD_CONFIG, updatesTokenSecret: 1234567 as unknown as string }, { dev: false });
    expect(settings.tokenSecret).toBeNull();
    expect(settings.problems).toEqual([expect.stringMatching(/^NUXT_UPDATES_TOKEN_SECRET: should be/)]);
  });

  it('take Cloudflare\'s Turnstile test keys only in npm run dev', () => {
    for (const key of TURNSTILE_TEST_SECRET_KEYS) {
      const dev = resolveUpdatesSettings({ ...GOOD_CONFIG, turnstileSecretKey: key }, { dev: true });
      expect(dev.turnstile).toEqual({ secret: key, testKey: true });
      const deployed = resolveUpdatesSettings({ ...GOOD_CONFIG, turnstileSecretKey: key }, { dev: false });
      expect(deployed.turnstile).toBeNull();
      expect(deployed.problems).toEqual([expect.stringContaining('test keys')]);
    }
  });

  it('sign links with a dev-only secret in npm run dev when none is set, and never elsewhere', () => {
    expect(resolveUpdatesSettings(NONE, { dev: true }).tokenSecret).toBe(DEV_TOKEN_SECRET);
    expect(resolveUpdatesSettings(NONE, { dev: false }).tokenSecret).toBeNull();
    // A secret that's set wins, even in dev.
    expect(resolveUpdatesSettings(GOOD_CONFIG, { dev: true }).tokenSecret).toBe(GOOD_CONFIG.updatesTokenSecret);
  });
});

describe('reporting the settings', () => {
  it('stays quiet (debug only) in an environment with no secrets, like a local build, even with its segment and topic', () => {
    reportUpdatesSettings(NONE, resolveUpdatesSettings(NONE, { dev: false }), { dev: false });
    // Every build carries its wrangler file's segment and topic IDs; without secrets that's still no updates.
    resetUpdatesSettingsReport();
    const idsOnly = { ...NONE, resendSegmentId: GOOD_CONFIG.resendSegmentId, resendTopicId: GOOD_CONFIG.resendTopicId };
    const settings = resolveUpdatesSettings(idsOnly, { dev: false });
    reportUpdatesSettings(idsOnly, settings, { dev: false });
    expect(settings.resend).toBeNull();
    expect(consoleError).not.toHaveBeenCalled();
    expect(consoleDebug).toHaveBeenCalledTimes(2);
  });

  it('logs a missing segment or topic as an error once the secrets are set', () => {
    for (const [key, name] of [['resendSegmentId', 'NUXT_RESEND_SEGMENT_ID'], ['resendTopicId', 'NUXT_RESEND_TOPIC_ID']] as const) {
      resetUpdatesSettingsReport();
      consoleError.mockClear();
      const missing = { ...GOOD_CONFIG, [key]: '' };
      const settings = resolveUpdatesSettings(missing, { dev: false });
      reportUpdatesSettings(missing, settings, { dev: false });
      // Without either, no contact can be added: confirming (and so signing up) is off.
      expect(settings.resend, key).toBeNull();
      expect(canConfirm(settings), key).toBe(false);
      expect(String(consoleError.mock.calls[0]?.[1]), key).toContain(`${name}: not set`);
    }
  });

  it('logs a partial set or a bad value as an error, once per isolate, by name only', () => {
    const partial = { ...GOOD_CONFIG, resendSegmentId: '', turnstileSecretKey: 'nope' };
    const settings = resolveUpdatesSettings(partial, { dev: false });
    reportUpdatesSettings(partial, settings, { dev: false });
    reportUpdatesSettings(partial, settings, { dev: false });
    expect(consoleError).toHaveBeenCalledTimes(1);
    const message = String(consoleError.mock.calls[0]?.[1]);
    expect(message).toContain('NUXT_RESEND_SEGMENT_ID: not set');
    expect(message).toContain('NUXT_TURNSTILE_SECRET_KEY: should be');
    for (const value of Object.values(GOOD_CONFIG)) {
      expect(message).not.toContain(value);
    }
  });

  it('doesn\'t count a missing signing secret against npm run dev, which has its own', () => {
    const config = { ...GOOD_CONFIG, updatesTokenSecret: '' };
    reportUpdatesSettings(config, resolveUpdatesSettings(config, { dev: true }), { dev: true });
    expect(consoleError).not.toHaveBeenCalled();
  });

  it('says nothing when everything is set', () => {
    reportUpdatesSettings(GOOD_CONFIG, resolveUpdatesSettings(GOOD_CONFIG, { dev: false }), { dev: false });
    expect(consoleError).not.toHaveBeenCalled();
    expect(consoleDebug).not.toHaveBeenCalled();
  });
});
