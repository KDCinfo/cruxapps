// The email updates' runtime settings: three Worker secrets and two variables (app/DEPLOY.md, "Email updates"), read
// through runtimeConfig and checked here on each request, the way shared/utils/build-settings.ts checks the build
// variables. They can't fail the build (a build never sees them), so a missing or malformed one just turns the
// feature off: the routes answer 503 and the form says updates aren't available right now. A malformed value, or a
// partial set, is a deploy mistake and is logged (once per isolate, by name, never the value); none set at all is
// an environment without updates (local builds, a Worker not yet set up) and stays quiet. (From Clock of Ages'.)

import { z } from '../../shared/zod';
import { TURNSTILE_TEST_SECRET_KEYS } from '../../shared/constants/updates';
import { logDebug, logError } from '../../shared/utils/log';
import type { ResendList } from './resend';

/** The runtime config's values, as Nuxt fills them from NUXT_* variables (empty when unset). */
export interface UpdatesConfig {
  resendApiKey: string;
  resendSegmentId: string;
  resendTopicId: string;
  turnstileSecretKey: string;
  updatesTokenSecret: string;
}

/** What the routes can use. Each part is null when this environment doesn't have it. */
export interface UpdatesSettings {
  /** Resend's API key, the list's segment and this site's topic, for sending and for adding contacts. */
  resend: ResendList | null;
  /** The token-signing secret. In `npm run dev` without one, DEV_TOKEN_SECRET. */
  tokenSecret: string | null;
  /** Turnstile's secret key, and whether it's one of Cloudflare's test keys (dev only). */
  turnstile: { secret: string; testKey: boolean } | null;
  /** Each variable that's set but unusable, with why (never its value). */
  problems: string[];
}

// Signs confirmation links in `npm run dev` when no secret is set, so the whole flow (the logged link, the confirm
// page, expired and tampered links) works locally. Never used by a deployed build: dev is the only place it's
// chosen.
export const DEV_TOKEN_SECRET = 'npm-run-dev-only-confirmation-token-secret';

// A setting as text. Nuxt parses NUXT_* values (a value of only digits arrives as a number), so it's turned back
// into the text that was set.
function valueOf<K extends keyof UpdatesConfig>(config: Pick<UpdatesConfig, K>, key: K): string {
  const value: unknown = config[key];
  return value === undefined || value === null ? '' : String(value).trim();
}

// Resend's IDs are UUIDs.
const UUID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

// Each variable's name and rule. Like the build variables' checks, the rules keep typos and pasted junk out, and
// the segment and topic IDs, which go into URL paths and request bodies, to exactly a UUID.
const RULES = {
  resendApiKey: {
    name: 'NUXT_RESEND_API_KEY',
    schema: z.string().regex(/^re_[\w-]{8,128}$/, 'should be a Resend API key (re_…)'),
  },
  resendSegmentId: {
    name: 'NUXT_RESEND_SEGMENT_ID',
    schema: z.string().regex(UUID, 'should be the segment\'s ID, a UUID from Resend'),
  },
  resendTopicId: {
    name: 'NUXT_RESEND_TOPIC_ID',
    schema: z.string().regex(UUID, 'should be this site\'s topic\'s ID, a UUID from Resend'),
  },
  turnstileSecretKey: {
    name: 'NUXT_TURNSTILE_SECRET_KEY',
    // Secret keys are longer than site keys (about 35 characters to 24), which catches a site key pasted in the
    // wrong place.
    schema: z.string().regex(/^\dx[\w-]{29,128}$/, 'should be the widget\'s secret key (0x…, the longer of its two keys)'),
  },
  updatesTokenSecret: {
    name: 'NUXT_UPDATES_TOKEN_SECRET',
    schema: z.string().regex(/^[\x21-\x7e]{32,256}$/, 'should be 32 to 256 characters with no spaces (openssl rand -base64 48)'),
  },
} as const satisfies Record<keyof UpdatesConfig, { name: string; schema: z.ZodType<string> }>;

/**
 * Reads and checks the email updates' runtime settings.
 * @param config - The runtime config's five values.
 * @param options.dev - Whether this is `npm run dev`, where test keys and the dev token secret are allowed.
 * @returns What's usable, and what's set but isn't.
 */
export function resolveUpdatesSettings(config: UpdatesConfig, options: { dev: boolean }): UpdatesSettings {
  const problems: string[] = [];
  const read = (key: keyof UpdatesConfig): string | null => {
    const value = valueOf(config, key);
    if (value === '') {
      return null;
    }
    const rule = RULES[key];
    const result = rule.schema.safeParse(value);
    if (!result.success) {
      problems.push(`${rule.name}: ${result.error.issues[0]?.message ?? 'invalid'}`);
      return null;
    }
    return value;
  };
  const apiKey = read('resendApiKey');
  const segmentId = read('resendSegmentId');
  const topicId = read('resendTopicId');
  const turnstile = resolveTurnstileSecret(config, options);
  if (turnstile.problem) {
    problems.push(turnstile.problem);
  }
  const tokenSecret = read('updatesTokenSecret') ?? (options.dev ? DEV_TOKEN_SECRET : null);
  return {
    problems,
    resend: apiKey && segmentId && topicId ? { apiKey, segmentId, topicId } : null,
    tokenSecret,
    turnstile: turnstile.value,
  };
}

/**
 * Reads and checks Turnstile's secret key.
 * @param config - The runtime config's turnstileSecretKey.
 * @param options.dev - Whether this is `npm run dev`, the only place Cloudflare's test keys are allowed.
 * @returns The key and whether it's a test key, or null; and what's wrong with it, if it's set but unusable.
 */
export function resolveTurnstileSecret(
  config: Pick<UpdatesConfig, 'turnstileSecretKey'>,
  options: { dev: boolean },
): { problem: string | null; value: UpdatesSettings['turnstile'] } {
  const secret = valueOf(config, 'turnstileSecretKey');
  if (secret === '') {
    return { problem: null, value: null };
  }
  const rule = RULES.turnstileSecretKey;
  const result = rule.schema.safeParse(secret);
  if (!result.success) {
    return { problem: `${rule.name}: ${result.error.issues[0]?.message ?? 'invalid'}`, value: null };
  }
  const testKey = TURNSTILE_TEST_SECRET_KEYS.includes(secret);
  // A test key passes every token (or none), so outside dev it would switch the bot check off.
  if (testKey && !options.dev) {
    return { problem: `${rule.name}: is one of Cloudflare's test keys, which only npm run dev may use`, value: null };
  }
  return { problem: null, value: { secret, testKey } };
}

/** Settings a confirmation can work with: the secret its link was signed with, and the list. */
export type ConfirmSettings = UpdatesSettings & { resend: NonNullable<UpdatesSettings['resend']>; tokenSecret: string };
/** Settings a sign-up can work with: everything, or it would send a link that can't be confirmed. */
export type SubscribeSettings = ConfirmSettings & { turnstile: NonNullable<UpdatesSettings['turnstile']> };

// Whether a confirmation can work here.
export function canConfirm(settings: UpdatesSettings): settings is ConfirmSettings {
  return settings.resend !== null && settings.tokenSecret !== null;
}

// Whether the form can work here, end to end.
export function canSubscribe(settings: UpdatesSettings): settings is SubscribeSettings {
  return canConfirm(settings) && settings.turnstile !== null;
}

// Reported once per isolate: the same mistake on every request isn't news.
let reported = false;

// The secrets, which an environment has only if someone set it up for updates. The segment and topic IDs aren't:
// they're committed in each wrangler file's `vars`, so every build carries them once they're set, set up or not.
const SECRET_KEYS: readonly (keyof UpdatesConfig)[] = ['resendApiKey', 'turnstileSecretKey', 'updatesTokenSecret'];

/**
 * Logs what's wrong with the settings, once per isolate: malformed values, and some secrets set but not everything,
 * as errors (a deploy mistake); no secrets at all as a debug note (an environment without updates, such as a local
 * build or `npm run preview`).
 * @param config - The runtime config's five values.
 * @param settings - What resolveUpdatesSettings made of them.
 * @param options.dev - Whether this is `npm run dev`, which needs no token secret of its own.
 */
export function reportUpdatesSettings(config: UpdatesConfig, settings: UpdatesSettings, options: { dev: boolean }): void {
  if (reported) {
    return;
  }
  const needed = (Object.keys(RULES) as (keyof UpdatesConfig)[]).filter((key) => !(options.dev && key === 'updatesTokenSecret'));
  const missing = needed.filter((key) => valueOf(config, key) === '').map((key) => RULES[key].name);
  const anySecret = SECRET_KEYS.some((key) => valueOf(config, key) !== '');
  if (settings.problems.length > 0 || (anySecret && missing.length > 0)) {
    reported = true;
    logError(`Email updates are off: ${[...settings.problems, ...missing.map((name) => `${name}: not set`)].join('; ')}.`);
  } else if (!anySecret) {
    reported = true;
    logDebug('Email updates aren\'t set up here (no NUXT_RESEND_API_KEY, NUXT_TURNSTILE_SECRET_KEY or NUXT_UPDATES_TOKEN_SECRET).');
  }
}

// Lets tests start each case with nothing reported yet.
export function resetUpdatesSettingsReport(): void {
  reported = false;
}
