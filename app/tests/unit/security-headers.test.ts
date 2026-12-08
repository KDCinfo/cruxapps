import { describe, expect, it } from 'vitest';
import { contentSecurityPolicy, HEADERS_FILE_LINE_LIMIT, inlineBlockHashes, overlongHeaderLines, ownPolicyHeaderRules, securityHeaders } from '#server/utils/security-headers';
import { FORM_PAGE_PATHS, PATHS } from '#shared/constants/site';
import { TURNSTILE } from '#shared/constants/updates';

// A policy's directives by name, e.g. { 'script-src': ["'self'", …] }.
function directives(policy: string): Record<string, string[]> {
  return Object.fromEntries(policy.split('; ').map((part) => {
    const [name = '', ...values] = part.split(' ');
    return [name, values];
  }));
}

describe('security headers', () => {
  it('allows only the site itself', () => {
    const plain = directives(contentSecurityPolicy({ scriptHashes: [], styleHashes: [] }));
    for (const name of ['default-src', 'script-src', 'style-src', 'img-src', 'font-src', 'connect-src']) {
      expect(plain[name], name).toEqual(["'self'"]);
    }
    expect(plain['object-src']).toEqual(["'none'"]);
  });

  it('keeps staging out of search results', () => {
    expect(securityHeaders({ allowIndexing: false, csp: '' })['x-robots-tag']).toBe('noindex, nofollow');
    expect(securityHeaders({ allowIndexing: true, csp: '' })['x-robots-tag']).toBeUndefined();
  });

  it('hashes inline scripts and styles but not data blocks or external scripts', async () => {
    const html = '<script>a()</script><script type="application/json">{}</script><script src="/x.js"></script><style>p{}</style>';
    const hashes = await inlineBlockHashes(html);
    expect(hashes.scripts).toHaveLength(1);
    expect(hashes.styles).toHaveLength(1);
  });
});

describe('the sign-up form\'s policy', () => {
  it('allows Turnstile\'s script and frame only on the form\'s page, and nothing else from it', () => {
    const off = directives(contentSecurityPolicy({ scriptHashes: ['sha256-a'], styleHashes: [] }));
    expect(Object.values(off).flat()).not.toContain(TURNSTILE.origin);
    // Frames fall back to default-src 'self' everywhere else.
    expect(off['frame-src']).toBeUndefined();
    const on = directives(contentSecurityPolicy({ scriptHashes: ['sha256-a'], styleHashes: ['sha256-c'], turnstile: true }));
    expect(on['script-src']).toEqual(["'self'", "'sha256-a'", TURNSTILE.origin]);
    expect(on['frame-src']).toEqual([TURNSTILE.origin]);
    // Everything else is the same strict policy.
    expect(on['connect-src']).toEqual(off['connect-src']);
    expect(on['style-src']).toEqual(["'self'", "'sha256-c'"]);
    expect(on['frame-ancestors']).toEqual(["'none'"]);
    expect(Object.values(on).flat()).not.toContain("'unsafe-inline'");
    expect(Object.values(on).flat()).not.toContain("'unsafe-eval'");
    expect(TURNSTILE.scriptUrl.startsWith(`${TURNSTILE.origin}/`)).toBe(true);
  });

  it('belongs to the page with the form alone', () => {
    expect(FORM_PAGE_PATHS).toEqual([PATHS.updates]);
  });

  it('is a `_headers` rule that removes the shared policy before setting its own, so there\'s one policy, not two', () => {
    const csp = contentSecurityPolicy({ scriptHashes: [], styleHashes: [], turnstile: true });
    expect(ownPolicyHeaderRules(FORM_PAGE_PATHS, csp)).toBe(FORM_PAGE_PATHS.map((path) => `${path}\n  ! content-security-policy\n  content-security-policy: ${csp}\n`).join(''));
    // Workers static assets allow 2,000 characters a line: room for a policy with many hashes.
    const many = contentSecurityPolicy({
      scriptHashes: Array.from({ length: 12 }, (_, i) => `sha256-${'a'.repeat(43)}${i}=`),
      styleHashes: Array.from({ length: 8 }, (_, i) => `sha256-${'b'.repeat(43)}${i}=`),
      turnstile: true,
    });
    for (const line of ownPolicyHeaderRules(FORM_PAGE_PATHS, many).split('\n')) {
      expect(line.length).toBeLessThanOrEqual(HEADERS_FILE_LINE_LIMIT);
    }
  });
});

describe('`_headers` lines too long for Workers static assets', () => {
  it('are found and named by their rule, so the build can refuse them', () => {
    const long = `  content-security-policy: ${'x'.repeat(HEADERS_FILE_LINE_LIMIT)}`;
    const text = `/*\n  x-frame-options: DENY\n/updates\n  ! content-security-policy\n${long}\n/next\n  content-security-policy: short\n`;
    expect(overlongHeaderLines(text)).toEqual([`/updates (${long.length} characters)`]);
  });

  it('let a line of exactly the limit through, and a file with none over it', () => {
    const atLimit = `  x: ${'y'.repeat(HEADERS_FILE_LINE_LIMIT - 5)}`;
    expect(atLimit.length).toBe(HEADERS_FILE_LINE_LIMIT);
    expect(overlongHeaderLines(`/*\n${atLimit}\n  x-frame-options: DENY\n`)).toEqual([]);
  });
});
