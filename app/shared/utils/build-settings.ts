// The build variables each environment sets (Workers Builds → Build variables), validated once when
// nuxt.config.ts loads. A bad value fails the build with a clear message rather than shipping a site with
// broken links or the wrong robots rules. The values are baked into the runtime config, so prerendered
// pages and Worker-rendered pages always agree. (Trimmed from Clock of Ages': no analytics, tips or test days.)

import { z } from '../zod';
import { TURNSTILE_TEST_SITE_KEYS } from '../constants/updates';

/** The settings a build bakes in. */
export interface BuildSettings {
  /** Whether search engines may index the site (production only). Off means noindex everywhere. */
  allowIndexing: boolean;
  debugLogging: boolean;
  /** The site's origin, without a trailing slash: canonical links and the confirmation emails' links. */
  siteUrl: string;
  /** The Turnstile widget's site key for the email sign-up form on /updates; empty means no widget. */
  turnstileSiteKey: string;
}

// Where a build with no site URL points its links: the dev server (nuxt.config.ts `devServer.port`). A Workers
// Builds deploy must set its own.
export const LOCAL_SITE_URL = 'http://localhost:3080';

// 'true' or 'false', or unset for the default. Anything else is a typo worth failing on.
const flag = z.enum(['true', 'false']).optional();

const buildEnvSchema = z.object({
  NUXT_PUBLIC_ALLOW_INDEXING: flag,
  NUXT_PUBLIC_DEBUG_LOGGING: flag,
  // An http(s) origin only: no path, query or trailing slash, since page paths are appended to it.
  NUXT_PUBLIC_SITE_URL: z
    .string()
    .regex(/^https?:\/\/[a-z0-9.-]+(:\d+)?$/, 'should be an origin like https://example.com (no trailing slash)')
    .optional(),
  // Turnstile's site keys are short and alphanumeric ("0x4AAAAAAA…", about 24 characters) and written into the
  // page. Its secret keys are longer (about 35), so the length limit also keeps a secret pasted here by mistake
  // from being published.
  NUXT_PUBLIC_TURNSTILE_SITE_KEY: z
    .string()
    .regex(/^\dx[\w-]{16,28}$/, 'should be the widget\'s site key (0x…, the shorter of its two keys; never the secret)')
    .optional(),
  // Set by Workers Builds on every build it runs.
  WORKERS_CI: z.string().optional(),
});

/**
 * Reads and validates the build variables.
 * @param env - The build's environment (process.env).
 * @returns The settings, with defaults for anything unset.
 * @throws Error listing every invalid variable, or if a Workers Builds deploy has no site URL or a test Turnstile key.
 */
export function resolveBuildSettings(env: Record<string, string | undefined>): BuildSettings {
  // An empty variable counts as unset (a dashboard field left blank).
  const present = Object.fromEntries(Object.entries(env).filter(([, value]) => value !== undefined && value !== ''));
  const result = buildEnvSchema.safeParse(present);
  if (!result.success) {
    const problems = result.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`);
    throw new Error(`Invalid build variables:\n  ${problems.join('\n  ')}`);
  }
  const vars = result.data;
  // A deploy without its own site URL would point every canonical link, and every confirmation link, at localhost.
  if (vars.WORKERS_CI && !vars.NUXT_PUBLIC_SITE_URL) {
    throw new Error('NUXT_PUBLIC_SITE_URL must be set for a Workers Builds deploy.');
  }
  // Cloudflare's test keys pass everyone (or no one) on any site: fine for local builds and the tests, never for a
  // deploy.
  if (vars.WORKERS_CI && vars.NUXT_PUBLIC_TURNSTILE_SITE_KEY && TURNSTILE_TEST_SITE_KEYS.includes(vars.NUXT_PUBLIC_TURNSTILE_SITE_KEY)) {
    throw new Error('NUXT_PUBLIC_TURNSTILE_SITE_KEY is one of Cloudflare\'s test keys; a deploy needs the real widget\'s (see app/DEPLOY.md).');
  }
  return {
    allowIndexing: vars.NUXT_PUBLIC_ALLOW_INDEXING === 'true',
    debugLogging: vars.NUXT_PUBLIC_DEBUG_LOGGING === 'true',
    siteUrl: vars.NUXT_PUBLIC_SITE_URL ?? LOCAL_SITE_URL,
    turnstileSiteKey: vars.NUXT_PUBLIC_TURNSTILE_SITE_KEY ?? '',
  };
}
