// Playwright against a production build in the local Workers runtime (wrangler dev), the closest thing to a deploy:
// the security headers (the CSP is off in `npm run dev`), static assets with `_headers`, and the rate limits on the
// Workers bindings all behave as they will on Cloudflare. (Shaped after Clock of Ages'.)
//
// `npm run test:e2e:workers` builds first (overwriting .output and .nuxt, so don't run it while `npm run dev` runs)
// with tests/e2e-workers/workers-build.ts settings and staging's wrangler config, then serves that build on its own
// port. It loads tests/e2e-workers/no-secrets.env rather than app/.env, so it never sends real email.
//
// Locally the tests run on the installed Google Chrome; CI runs them in Playwright's image, with its own Chromium.
import { defineConfig, devices } from '@playwright/test';
import { WORKERS_BASE_URL, WORKERS_BUILD_ENV, WORKERS_ENV_FILE, WORKERS_INSPECTOR_PORT, WORKERS_PORT } from './tests/e2e-workers/workers-build';

const buildEnv = Object.entries(WORKERS_BUILD_ENV).map(([name, value]) => `${name}=${value}`).join(' ');

export default defineConfig({
  forbidOnly: !!process.env.CI,
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'], channel: process.env.CI ? undefined : 'chrome', viewport: { height: 900, width: 800 } },
    },
  ],
  reporter: process.env.CI ? 'github' : 'list',
  retries: process.env.CI ? 1 : 0,
  testDir: './tests/e2e-workers',
  // Resolves the #shared and ~ aliases the specs import pure modules through.
  tsconfig: './tests/tsconfig.json',
  timeout: 60_000,
  use: {
    baseURL: WORKERS_BASE_URL,
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
  },
  webServer: {
    command: `${buildEnv} npm run build && npx wrangler dev --port ${WORKERS_PORT} --ip 127.0.0.1 --inspector-port ${WORKERS_INSPECTOR_PORT} --env-file ${WORKERS_ENV_FILE}`,
    // Always a fresh build of the current code.
    reuseExistingServer: false,
    timeout: 300_000,
    url: `${WORKERS_BASE_URL}/robots.txt`,
  },
});
