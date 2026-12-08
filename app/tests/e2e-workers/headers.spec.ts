// The security headers reach both kinds of response: static files (from `_headers`) and what the Worker renders (from
// Nitro's route rules). Only the page with the form (/updates) allows Turnstile, and every response has one policy.
// robots.txt and the sitemap say what this build's settings say: a build that may not be indexed (staging, and this
// one) keeps crawlers out, and the sitemap lists the site's pages on the build's own origin. The old static site's
// addresses (/privacy/ and the rest) still lead to their pages. (Shaped after Clock of Ages'.)
import { expect, test } from '@playwright/test';
import { LOOK_SCRIPT_PATH } from '#shared/constants/looks';
import { FORM_PAGE_PATHS, INDEXED_PATHS, PATHS, SITEMAP_PATH } from '#shared/constants/site';
import { TURNSTILE } from '#shared/constants/updates';
import { robotsTxt } from '#shared/utils/search-files';
import { TOYS } from '~/constants/toys';
import { WORKERS_BASE_URL } from './workers-build';

const PAGES = [PATHS.home, PATHS.privacy, PATHS.terms, PATHS.updates, PATHS.updatesConfirm];
const STATIC = [...PAGES, '/robots.txt', SITEMAP_PATH, '/favicon.ico', '/favicons/favicon-180x180.png', TOYS[0]!.image.src, LOOK_SCRIPT_PATH];
// What the Worker answers itself: a page that doesn't exist.
const RENDERED = ['/no-such-page'];

for (const path of [...STATIC, ...RENDERED]) {
  test(`${path} carries the security headers`, async ({ request }) => {
    const response = await request.get(path, { maxRedirects: 0 });
    expect(response.status()).toBe(RENDERED.includes(path) ? 404 : 200);
    const headers = response.headers();
    const csp = headers['content-security-policy'] ?? '';
    expect(csp).toContain("default-src 'self'");
    expect(csp).toContain("connect-src 'self';");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("object-src 'none'");
    expect(csp).not.toContain("'unsafe-inline'");
    expect(headers['strict-transport-security']).toBe('max-age=31536000; includeSubDomains');
    expect(headers['x-content-type-options']).toBe('nosniff');
    expect(headers['x-frame-options']).toBe('DENY');
    expect(headers['referrer-policy']).toBe('strict-origin-when-cross-origin');
    expect(headers['permissions-policy']).toContain('camera=()');
    expect(headers['permissions-policy']).toContain('microphone=()');
    expect(headers['permissions-policy']).toContain('geolocation=()');
    // The test build doesn't allow indexing, like staging.
    expect(headers['x-robots-tag']).toBe('noindex, nofollow');
    expect(headers['x-powered-by']).toBeUndefined();
  });
}

test('only the page with Turnstile\'s form allows it, and each response still has one policy', async ({ request }) => {
  for (const path of [...STATIC, ...RENDERED]) {
    const response = await request.get(path, { maxRedirects: 0 });
    const policies = response.headersArray().filter((header) => header.name.toLowerCase() === 'content-security-policy');
    // One header with one policy: a second, joined with a comma, would be enforced too.
    expect(policies, path).toHaveLength(1);
    const csp = policies[0]?.value ?? '';
    expect(csp.match(/default-src/g), path).toHaveLength(1);
    if (FORM_PAGE_PATHS.includes(path)) {
      expect(csp).toMatch(new RegExp(`script-src [^;]*${TURNSTILE.origin}`));
      expect(csp).toContain(`frame-src ${TURNSTILE.origin}`);
      // Otherwise the same strict policy.
      expect(csp).toContain("frame-ancestors 'none'");
      expect(csp).not.toContain("'unsafe-inline'");
    } else {
      expect(csp, path).not.toContain(TURNSTILE.origin);
      expect(csp, path).not.toContain('frame-src');
    }
  }
});

test('robots.txt keeps crawlers out of a build that may not be indexed', async ({ request }) => {
  const response = await request.get('/robots.txt');
  expect(response.headers()['content-type']).toContain('text/plain');
  const text = await response.text();
  expect(text).toBe(robotsTxt({ allowIndexing: false, siteUrl: WORKERS_BASE_URL }));
  expect(text).toContain('Disallow: /');
  expect(text).not.toContain('Sitemap:');
});

test('the sitemap lists the site\'s pages on the build\'s own origin, and not the confirm page', async ({ request }) => {
  const response = await request.get(SITEMAP_PATH);
  expect(response.headers()['content-type']).toContain('xml');
  const xml = await response.text();
  const listed = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]);
  expect(listed).toEqual(INDEXED_PATHS.map((path) => `${WORKERS_BASE_URL}${path}`));
  expect(xml).not.toContain(PATHS.updatesConfirm);
});

for (const path of PAGES) {
  test(`${path} is served as it is, with no redirect`, async ({ request }) => {
    const response = await request.get(path, { maxRedirects: 0 });
    expect(response.status()).toBe(200);
    expect(response.headers()['content-type']).toContain('text/html');
  });
}

// The old static site had /privacy/index.html and the like, and other sites link to /privacy/.
for (const path of [PATHS.privacy, PATHS.terms, PATHS.updates]) {
  test(`the old address ${path}/ leads to ${path}`, async ({ request }) => {
    const response = await request.get(`${path}/`, { maxRedirects: 0 });
    expect([301, 307, 308]).toContain(response.status());
    expect(new URL(response.headers().location ?? '', WORKERS_BASE_URL).pathname).toBe(path);
  });
}
