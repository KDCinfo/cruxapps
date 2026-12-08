// The settings the Workers end-to-end build is made with (playwright.workers.config.ts), shared with the specs that
// check them. (Shaped after Clock of Ages'.)

// Clear of the other projects' suites and previews on the Mac (.agent/rules/01-app-architecture.md).
export const WORKERS_PORT = 8780;
export const WORKERS_INSPECTOR_PORT = 9280;
export const WORKERS_BASE_URL = `http://127.0.0.1:${WORKERS_PORT}`;
// The runtime environment wrangler dev loads instead of app/.env or .dev.vars (relative to app/): nothing, so the
// email updates have no secrets, as in CI.
export const WORKERS_ENV_FILE = 'tests/e2e-workers/no-secrets.env';

// Cloudflare's published always-pass test site key: the build gives /updates its Turnstile policy and the form its
// widget, and the tests stand in for Turnstile's script and frame (page-problems.ts).
export const TEST_TURNSTILE_SITE_KEY = '1x00000000000000000000AA';

// Build variables for that build: staging's (indexing off), plus Turnstile, so its exception to the policy is tested
// too. No runtime secrets (no-secrets.env), so the email updates' routes answer 503.
export const WORKERS_BUILD_ENV: Record<string, string> = {
  NUXT_PUBLIC_SITE_URL: WORKERS_BASE_URL,
  NUXT_PUBLIC_TURNSTILE_SITE_KEY: TEST_TURNSTILE_SITE_KEY,
};
