// The email updates' API contract: what each route takes (the same schemas the routes and the browser
// use), the confirmation link's shape, and how the form and the confirm page read each answer.
import { describe, expect, it } from 'vitest';
import { PATHS } from '#shared/constants/site';
import { EMAIL_MAX_LENGTH, TURNSTILE } from '#shared/constants/updates';
import {
  confirmLink,
  confirmRequestSchema,
  emailAddressSchema,
  readConfirmAnswer,
  readConfirmToken,
  readSubscribeAnswer,
  subscribeRequestSchema,
  UPDATES_API_PATHS,
  UPDATES_STATUS,
} from '#shared/utils/updates-api';

// A token in the right shape (not a genuine one; only the server can make those).
const TOKEN = 'v1.eyJlbWFpbCI6ImFAYi5jbyJ9.c2lnbmF0dXJl';

describe('an email address', () => {
  it('is trimmed and lowercased, so one inbox is one contact', () => {
    expect(emailAddressSchema.parse('  Ada.Lovelace+Clock@Example.COM ')).toBe('ada.lovelace+clock@example.com');
    expect(emailAddressSchema.parse('o\'brien@example.ie')).toBe('o\'brien@example.ie');
  });

  it('refuses what isn\'t an everyday address', () => {
    for (const bad of ['', ' ', 'ada', 'ada@', '@example.com', 'ada@example', 'ada@@example.com', 'a b@example.com', 'ada..l@example.com', '<script>@x.com']) {
      expect(emailAddressSchema.safeParse(bad).success, bad).toBe(false);
    }
  });

  it('is at most EMAIL_MAX_LENGTH characters', () => {
    // An everyday address of exactly `length` characters: 60 before the @, then 60-character labels.
    const ofLength = (length: number) => {
      const fixed = `${'a'.repeat(60)}@${'b'.repeat(60)}.${'c'.repeat(60)}.${'d'.repeat(60)}.`;
      return `${fixed}${'e'.repeat(length - fixed.length - '.com'.length)}.com`;
    };
    expect(ofLength(EMAIL_MAX_LENGTH)).toHaveLength(EMAIL_MAX_LENGTH);
    expect(emailAddressSchema.safeParse(ofLength(EMAIL_MAX_LENGTH)).success).toBe(true);
    expect(emailAddressSchema.safeParse(ofLength(EMAIL_MAX_LENGTH + 1)).success).toBe(false);
  });
});

describe('POST /api/updates/subscribe\'s body', () => {
  it('takes an address and a Turnstile token (empty when the build has no site key)', () => {
    expect(subscribeRequestSchema.parse({ email: 'Ada@Example.com', turnstileToken: 'token' })).toEqual({ email: 'ada@example.com', turnstileToken: 'token' });
    expect(subscribeRequestSchema.parse({ email: 'ada@example.com', turnstileToken: '' }).turnstileToken).toBe('');
  });

  it('takes nothing else, and no oversized token', () => {
    expect(subscribeRequestSchema.safeParse({ email: 'ada@example.com', name: 'Ada', turnstileToken: '' }).success).toBe(false);
    expect(subscribeRequestSchema.safeParse({ email: 'ada@example.com' }).success).toBe(false);
    expect(subscribeRequestSchema.safeParse({ email: 'ada@example.com', turnstileToken: 'x'.repeat(TURNSTILE.tokenMaxLength + 1) }).success).toBe(false);
    expect(subscribeRequestSchema.safeParse({ email: ['ada@example.com'], turnstileToken: '' }).success).toBe(false);
  });
});

describe('POST /api/updates/confirm\'s body', () => {
  it('takes one token in a token\'s shape, and nothing else', () => {
    expect(confirmRequestSchema.parse({ token: TOKEN })).toEqual({ token: TOKEN });
    for (const bad of [{}, { token: '' }, { token: 'v1.abc' }, { token: 'v1.a.b.c' }, { token: 'v1.a b.c' }, { token: TOKEN, email: 'a@b.co' }, { token: `v1.${'a'.repeat(2000)}.b` }]) {
      expect(confirmRequestSchema.safeParse(bad).success, JSON.stringify(bad).slice(0, 40)).toBe(false);
    }
  });
});

describe('the confirmation link', () => {
  it('carries its token in the fragment, which browsers never send to a server', () => {
    const link = confirmLink('https://staging.cruxially.com', TOKEN);
    expect(link).toBe(`https://staging.cruxially.com${PATHS.updatesConfirm}#token=${TOKEN}`);
    expect(new URL(link).search).toBe('');
    expect(readConfirmToken(new URL(link).hash)).toBe(TOKEN);
  });

  it('reads as no token when the fragment is missing or cut short', () => {
    for (const hash of ['', '#', '#token=', '#token=v1.abc', '#other=1', `#token=${TOKEN.slice(0, -10)}.`]) {
      expect(readConfirmToken(hash), hash).toBeNull();
    }
  });
});

describe('the API\'s paths', () => {
  it('are under /api/, which crawlers are kept out of', () => {
    expect(UPDATES_API_PATHS).toEqual({ confirm: '/api/updates/confirm', subscribe: '/api/updates/subscribe' });
  });
});

describe('how the form reads a sign-up\'s answer', () => {
  it('maps each status to what it says', () => {
    expect(readSubscribeAnswer(UPDATES_STATUS.sent)).toBe('sent');
    expect(readSubscribeAnswer(400)).toBe('invalid-email');
    expect(readSubscribeAnswer(403)).toBe('not-verified');
    expect(readSubscribeAnswer(429)).toBe('too-many');
    expect(readSubscribeAnswer(503)).toBe('unavailable');
    expect(readSubscribeAnswer(null)).toBe('offline');
    for (const status of [200, 204, 404, 413, 415, 500]) {
      expect(readSubscribeAnswer(status), String(status)).toBe('error');
    }
  });
});

describe('how the confirm page reads a confirmation\'s answer', () => {
  it('maps each status to what it says', () => {
    expect(readConfirmAnswer(UPDATES_STATUS.confirmed)).toBe('confirmed');
    expect(readConfirmAnswer(410)).toBe('expired');
    expect(readConfirmAnswer(400)).toBe('invalid');
    expect(readConfirmAnswer(429)).toBe('too-many');
    expect(readConfirmAnswer(503)).toBe('unavailable');
    expect(readConfirmAnswer(null)).toBe('offline');
    for (const status of [200, 202, 404, 413, 415, 500]) {
      expect(readConfirmAnswer(status), String(status)).toBe('error');
    }
  });
});
