// The security headers on every response in a production build (dev has none: Vite's dev server injects
// inline scripts and styles a strict policy would block). Prerendered pages are served by Workers static
// assets from the `_headers` file Nitro writes from routeRules['/**']; modules/security-headers.ts fills in
// the hashes their inline scripts and styles need. (From Clock of Ages', without its analytics beacon.)
//
// The page with Turnstile's form (FORM_PAGE_PATHS: /updates) gets a policy that also allows Cloudflare
// Turnstile's script and frame. Every page shares one `_headers` rule, so theirs is a second rule that removes the
// shared policy and sets its own (ownPolicyHeaderRules below). A browser keeps the policy of the page it loaded
// while the app moves between routes, so links into those pages load them afresh (components/UpdatesPageLink.vue).

import { TURNSTILE } from '../../shared/constants/updates';

/** What a page's content security policy has to allow beyond the site's own files. */
export interface CspSources {
  /** Hashes ('sha256-…') of the page's inline scripts: Nuxt's config script and its import map. */
  scriptHashes: readonly string[];
  /** Hashes of the page's inline style blocks (component styles Nuxt inlines). */
  styleHashes: readonly string[];
  /** Whether the page shows the email sign-up form, whose Turnstile widget loads from Cloudflare. */
  turnstile?: boolean;
}

/**
 * Builds the content security policy: the site's own files, the inline blocks it hashed, and Turnstile on the
 * sign-up form's page. Nothing else loads. Inline SVG needs no CSP permission, and links to the toys' own sites are
 * plain navigations, which the policy doesn't govern.
 * @param sources - The page's inline-block hashes, and whether it has the sign-up form.
 * @returns The header value.
 */
export function contentSecurityPolicy(sources: CspSources): string {
  const quoted = (hashes: readonly string[]) => hashes.map((hash) => `'${hash}'`);
  const scriptSrc = ["'self'", ...quoted(sources.scriptHashes)];
  const styleSrc = ["'self'", ...quoted(sources.styleHashes)];
  const connectSrc = ["'self'"];
  const frameSrc: string[] = [];
  // Turnstile's script loads more of itself from its origin and draws its widget in a frame from there, so the
  // origin, not one file (Cloudflare's documented policy: script-src and frame-src).
  if (sources.turnstile) {
    scriptSrc.push(TURNSTILE.origin);
    frameSrc.push(TURNSTILE.origin);
  }
  const unique = (list: string[]) => [...new Set(list)].join(' ');
  return [
    "default-src 'self'",
    `script-src ${unique(scriptSrc)}`,
    `style-src ${unique(styleSrc)}`,
    "img-src 'self'",
    "font-src 'self'",
    `connect-src ${unique(connectSrc)}`,
    ...(frameSrc.length > 0 ? [`frame-src ${unique(frameSrc)}`] : []),
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join('; ');
}

/**
 * The `_headers` rules that give some pages a policy of their own (the sign-up form's, with Turnstile). Workers
 * static assets apply every rule that matches a path, in the file's order, and join repeated headers with a comma:
 * two policies, both enforced, so the shared one would still block what the page needs. Each rule therefore removes
 * the inherited header first ("! name") and then sets its own. They go after the shared `/*` rule.
 * @param paths - The pages (FORM_PAGE_PATHS).
 * @param csp - Their policy (contentSecurityPolicy with turnstile).
 * @returns The rules, as `_headers` text.
 */
export function ownPolicyHeaderRules(paths: readonly string[], csp: string): string {
  return paths.map((path) => `${path}\n  ! content-security-policy\n  content-security-policy: ${csp}\n`).join('');
}

// The longest line Workers static assets read in `_headers`. A longer one is dropped without a word, so a page would be
// served with no policy at all (it happened to the Orrery on 2026-11-24, when more style hashes pushed its form pages'
// policies past it). The build refuses such a file instead (modules/security-headers.ts).
export const HEADERS_FILE_LINE_LIMIT = 2000;

/**
 * The lines of a `_headers` file too long for Workers static assets to read, each named by the rule it's in.
 * @param text - The file.
 * @returns "/updates (2051 characters)" for each, or none.
 */
export function overlongHeaderLines(text: string): string[] {
  let rule = '';
  const found: string[] = [];
  for (const line of text.split('\n')) {
    // A rule's path starts at the line's beginning; its headers are indented under it.
    if (line !== '' && !line.startsWith(' ')) {
      rule = line;
    }
    if (line.length > HEADERS_FILE_LINE_LIMIT) {
      found.push(`${rule} (${line.length} characters)`);
    }
  }
  return found;
}

/**
 * The full set of security headers.
 * @param options.allowIndexing - False (staging, local builds) adds X-Robots-Tag: noindex.
 * @param options.csp - The content security policy (from contentSecurityPolicy).
 * @returns Header names (lowercase) and values.
 */
export function securityHeaders(options: { allowIndexing: boolean; csp: string }): Record<string, string> {
  return {
    'content-security-policy': options.csp,
    'permissions-policy': 'camera=(), microphone=(), geolocation=()',
    'referrer-policy': 'strict-origin-when-cross-origin',
    // A year, for this host and its subdomains. Not on the browsers' preload list (that's hard to undo).
    'strict-transport-security': 'max-age=31536000; includeSubDomains',
    'x-content-type-options': 'nosniff',
    // Older browsers' version of frame-ancestors 'none'.
    'x-frame-options': 'DENY',
    ...(options.allowIndexing ? {} : { 'x-robots-tag': 'noindex, nofollow' }),
  };
}

// Script types a browser runs, so CSP applies to them. JSON data blocks (Nuxt's payload) don't run.
const EXECUTABLE_SCRIPT_TYPES = new Set(['', 'module', 'text/javascript', 'application/javascript', 'importmap', 'speculationrules']);
const SCRIPT_RE = /<script\b([^>]*)>([\s\S]*?)<\/script>/gi;
const STYLE_RE = /<style\b[^>]*>([\s\S]*?)<\/style>/gi;
const TYPE_RE = /\btype\s*=\s*["']?([^"'\s>]+)/i;
const SRC_RE = /\bsrc\s*=/i;

// The CSP form of a SHA-256 hash: 'sha256-' and the base64 digest. Web Crypto, so Workers and Node agree.
async function sha256Source(text: string): Promise<string> {
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)));
  let binary = '';
  for (const byte of digest) {
    binary += String.fromCharCode(byte);
  }
  return `sha256-${btoa(binary)}`;
}

/**
 * Hashes a page's inline scripts and style blocks, for its content security policy. Nuxt writes the HTML
 * itself, so a pattern match is reliable here (a script's text can't contain "</script>").
 * @param html - The page.
 * @returns The distinct hashes, sorted so the same page always gives the same policy.
 */
export async function inlineBlockHashes(html: string): Promise<{ scripts: string[]; styles: string[] }> {
  const scripts: string[] = [];
  for (const [, attributes = '', body = ''] of html.matchAll(SCRIPT_RE)) {
    const type = (TYPE_RE.exec(attributes)?.[1] ?? '').toLowerCase();
    if (!SRC_RE.test(attributes) && EXECUTABLE_SCRIPT_TYPES.has(type)) {
      scripts.push(body);
    }
  }
  const styles = [...html.matchAll(STYLE_RE)].map(([, body = '']) => body);
  const hashAll = async (blocks: string[]) => [...new Set(await Promise.all(blocks.map(sha256Source)))].sort();
  return { scripts: await hashAll(scripts), styles: await hashAll(styles) };
}
