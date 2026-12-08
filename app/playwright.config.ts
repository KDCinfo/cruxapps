// Playwright smoke flows against the dev server on http://localhost:3080 (tests/e2e/). If it isn't already running,
// Playwright starts it with `npm run dev`. (Shaped after Clock of Ages'.)
//
// Locally the tests run on the installed Google Chrome, so Playwright's own browsers never need downloading. CI runs
// them in Playwright's image, which has its own Chromium and no Chrome (.github/workflows/ci.yml).
import { defineConfig, devices } from '@playwright/test';

// E2E_PORT runs the suite against a dev server on another port, so a second checkout (a worktree) can test while
// one runs on the usual 3080.
const PORT = process.env.E2E_PORT ?? '3080';
const BASE_URL = `http://localhost:${PORT}`;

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
  testDir: './tests/e2e',
  // Resolves the #shared and ~ aliases the specs import pure modules through.
  tsconfig: './tests/tsconfig.json',
  // The dev server compiles a page's modules the first time it's asked for them, so a cold first visit can be slow.
  expect: { timeout: 15_000 },
  timeout: 60_000,
  use: {
    baseURL: BASE_URL,
    permissions: ['clipboard-read', 'clipboard-write'],
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
  },
  webServer: {
    command: `npm run dev -- --port ${PORT}`,
    reuseExistingServer: true,
    timeout: 120_000,
    url: BASE_URL,
  },
});
