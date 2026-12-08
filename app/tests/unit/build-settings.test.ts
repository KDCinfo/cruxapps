import { describe, expect, it } from 'vitest';
import { TURNSTILE_TEST_SITE_KEYS } from '#shared/constants/updates';
import { LOCAL_SITE_URL, resolveBuildSettings } from '#shared/utils/build-settings';

describe('build settings', () => {
  it('defaults to a local, unindexed build', () => {
    expect(resolveBuildSettings({})).toEqual({
      allowIndexing: false,
      debugLogging: false,
      siteUrl: LOCAL_SITE_URL,
      turnstileSiteKey: '',
    });
  });

  it('indexes only when asked', () => {
    expect(resolveBuildSettings({ NUXT_PUBLIC_ALLOW_INDEXING: 'true' }).allowIndexing).toBe(true);
    expect(resolveBuildSettings({ NUXT_PUBLIC_SITE_URL: 'https://cruxially.com', WORKERS_CI: '1' }).allowIndexing).toBe(false);
  });

  it('fails on typos and on a deploy with no site URL', () => {
    expect(() => resolveBuildSettings({ NUXT_PUBLIC_ALLOW_INDEXING: 'yes' })).toThrow(/NUXT_PUBLIC_ALLOW_INDEXING/);
    expect(() => resolveBuildSettings({ NUXT_PUBLIC_SITE_URL: 'https://example.com/' })).toThrow(/NUXT_PUBLIC_SITE_URL/);
    expect(() => resolveBuildSettings({ WORKERS_CI: '1' })).toThrow(/must be set/);
  });

  it('takes a Turnstile site key, never its secret key, and no test key in a deploy', () => {
    const siteKey = '0x4AAAAAAAB1c2d3E4f5G6h7';
    expect(resolveBuildSettings({ NUXT_PUBLIC_TURNSTILE_SITE_KEY: siteKey }).turnstileSiteKey).toBe(siteKey);
    // A secret key is longer: pasted here, it would be published in every page.
    expect(() => resolveBuildSettings({ NUXT_PUBLIC_TURNSTILE_SITE_KEY: '0x4AAAAAAAB1c2d3E4f5G6h7i8j9k0l1m2n' })).toThrow(/NUXT_PUBLIC_TURNSTILE_SITE_KEY/);
    // Cloudflare's test keys work in local builds, and fail a Workers Builds deploy.
    for (const testKey of TURNSTILE_TEST_SITE_KEYS) {
      expect(resolveBuildSettings({ NUXT_PUBLIC_TURNSTILE_SITE_KEY: testKey }).turnstileSiteKey).toBe(testKey);
      expect(() => resolveBuildSettings({ NUXT_PUBLIC_SITE_URL: 'https://example.com', NUXT_PUBLIC_TURNSTILE_SITE_KEY: testKey, WORKERS_CI: '1' })).toThrow(/test keys/);
    }
  });
});
