// The confirmation link's token: made and checked with HMAC-SHA-256 under the signing secret. It works
// until it expires, and any change to it (its address, its expiry, its signature, its version) makes it
// invalid, as does a different secret.
import { createHmac } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { signConfirmToken, verifyConfirmToken } from '#server/utils/updates-token';
import { CONFIRM_TOKEN_TTL_HOURS } from '#shared/constants/updates';
import { confirmTokenSchema } from '#shared/utils/updates-api';

const SECRET = 'a-test-secret-that-is-long-enough-0123456789';
const MADE = new Date('2026-10-21T12:00:00Z');
const HOUR_MS = 3600000;
const later = (hours: number) => new Date(MADE.getTime() + hours * HOUR_MS);

const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');
const decode = (part: string) => JSON.parse(Buffer.from(part, 'base64url').toString('utf8')) as Record<string, unknown>;

// A token signed independently with Node's crypto, to check the format (and to forge ones with other
// contents but a genuine signature).
function signedWith(secret: string, payload: object, version = 'v1'): string {
  const encoded = encode(payload);
  return `${version}.${encoded}.${createHmac('sha256', secret).update(`${version}.${encoded}`).digest('base64url')}`;
}

describe('a confirmation token', () => {
  it('holds its address and expiry, in the shape the API checks', async () => {
    const token = await signConfirmToken('ada@example.com', SECRET, MADE);
    expect(confirmTokenSchema.safeParse(token).success).toBe(true);
    const [version, payload = ''] = token.split('.');
    expect(version).toBe('v1');
    expect(decode(payload)).toEqual({
      email: 'ada@example.com',
      expires: MADE.getTime() / 1000 + CONFIRM_TOKEN_TTL_HOURS * 3600,
      purpose: 'confirm-updates',
    });
    // The same signature Node's own HMAC makes.
    expect(token).toBe(signedWith(SECRET, decode(payload)));
    expect(token.length).toBeLessThan(250);
  });

  it('works until it expires, and as often as it\'s used', async () => {
    const token = await signConfirmToken('ada@example.com', SECRET, MADE);
    expect(await verifyConfirmToken(token, SECRET, MADE)).toEqual({ email: 'ada@example.com', ok: true });
    expect(await verifyConfirmToken(token, SECRET, later(1))).toEqual({ email: 'ada@example.com', ok: true });
    expect(await verifyConfirmToken(token, SECRET, new Date(later(CONFIRM_TOKEN_TTL_HOURS).getTime() - 1000))).toMatchObject({ ok: true });
  });

  it('expires after CONFIRM_TOKEN_TTL_HOURS', async () => {
    const token = await signConfirmToken('ada@example.com', SECRET, MADE);
    expect(await verifyConfirmToken(token, SECRET, later(CONFIRM_TOKEN_TTL_HOURS))).toEqual({ ok: false, reason: 'expired' });
    expect(await verifyConfirmToken(token, SECRET, later(24 * 30))).toEqual({ ok: false, reason: 'expired' });
  });

  it('is invalid under another secret', async () => {
    const token = await signConfirmToken('ada@example.com', SECRET, MADE);
    expect(await verifyConfirmToken(token, `${SECRET}x`, MADE)).toEqual({ ok: false, reason: 'invalid' });
  });

  it('is invalid once anything in it changes, even an expired one claiming a later expiry', async () => {
    const token = await signConfirmToken('ada@example.com', SECRET, MADE);
    const [version, payload = '', signature = ''] = token.split('.');
    const claims = decode(payload);
    const tampered = [
      // Another address under the original signature.
      `${version}.${encode({ ...claims, email: 'eve@example.com' })}.${signature}`,
      // A later expiry, checked long after the real one.
      `${version}.${encode({ ...claims, expires: Number(claims.expires) + 365 * 86400 })}.${signature}`,
      // The signature itself.
      `${version}.${payload}.${signature.slice(0, -2)}${signature.endsWith('AA') ? 'BB' : 'AA'}`,
      `${version}.${payload}.`,
      // Another version, with the same parts.
      `v2.${payload}.${signature}`,
      // Extra parts.
      `${token}.extra`,
    ];
    for (const bad of tampered) {
      expect(await verifyConfirmToken(bad, SECRET, later(24 * 30)), bad.slice(0, 60)).toEqual({ ok: false, reason: 'invalid' });
    }
  });

  it('is invalid when genuinely signed but not a confirmation token of ours', async () => {
    const good = { email: 'ada@example.com', expires: MADE.getTime() / 1000 + 3600, purpose: 'confirm-updates' };
    const forged = [
      signedWith(SECRET, { ...good, purpose: 'unsubscribe' }),
      signedWith(SECRET, { ...good, email: 'not an address' }),
      signedWith(SECRET, { ...good, admin: true }),
      signedWith(SECRET, { email: good.email, purpose: good.purpose }),
      signedWith(SECRET, good, 'v0'),
    ];
    for (const token of forged) {
      expect(await verifyConfirmToken(token, SECRET, MADE), token.slice(0, 60)).toEqual({ ok: false, reason: 'invalid' });
    }
    // The control: the same signing, for a real payload, passes.
    expect(await verifyConfirmToken(signedWith(SECRET, good), SECRET, MADE)).toMatchObject({ ok: true });
  });

  it('is invalid when it isn\'t a token at all, without throwing', async () => {
    for (const junk of ['', 'v1', 'v1..', 'v1.a.b', 'v1.!!!.???', 'v1.a.bbbbb', 'v1.abcde.abcde', '...']) {
      expect(await verifyConfirmToken(junk, SECRET, MADE), junk).toEqual({ ok: false, reason: 'invalid' });
    }
  });
});
