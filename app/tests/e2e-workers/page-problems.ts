// What a page reports while it runs: content security policy violations (recorded from the first moment), console
// errors and uncaught exceptions. Shared by the Workers suite's specs. It also stands in for what loads from elsewhere
// (Turnstile on /updates), so nothing leaves the machine; a stand-in only runs if the page's policy let it load.
// (From Clock of Ages'.)
import { expect, type Page } from '@playwright/test';
import { TURNSTILE } from '#shared/constants/updates';

// The token Turnstile's stand-in hands the form.
export const STAND_IN_TURNSTILE_TOKEN = 'stand-in-turnstile-token';

// Turnstile's script, standing in: it draws its widget as a frame from Turnstile's own origin (as the real one does),
// so the policy's frame-src is tested too, and gives a token when the form runs it. Like the real one, a reset
// redraws the widget a moment later, and complains if its container has left the page by then (a form that hid
// itself without removing its widget).
const TURNSTILE_STAND_IN = `
window.turnstile = {
  widgets: {},
  count: 0,
  render(container, options) {
    const frame = document.createElement('iframe');
    frame.src = '${TURNSTILE.origin}/stand-in-widget';
    frame.title = 'Turnstile stand-in';
    container.append(frame);
    window.turnstileRendered = { action: options.action, sitekey: options.sitekey };
    const id = 'stand-in-widget-' + this.count++;
    this.widgets[id] = { container, options };
    return id;
  },
  execute(id) {
    setTimeout(() => this.widgets[id].options.callback('${STAND_IN_TURNSTILE_TOKEN}'), 0);
  },
  reset(id) {
    setTimeout(() => {
      if (this.widgets[id] && !this.widgets[id].container.isConnected) {
        console.error('[Turnstile stand-in] Cannot find widget ' + id + '; it was never removed.');
      }
    }, 0);
  },
  remove(id) {
    this.widgets[id]?.container.replaceChildren();
    delete this.widgets[id];
  },
};`;

/** What the page reported: CSP violations (recorded from the first moment) and console errors. */
export interface Problems {
  console: string[];
  violations: () => Promise<string[]>;
}

// Starts watching a page (before its first navigation) for violations and console errors.
export async function watch(page: Page): Promise<Problems> {
  await page.addInitScript(() => {
    const seen: string[] = [];
    (window as unknown as { cspViolations: string[] }).cspViolations = seen;
    document.addEventListener('securitypolicyviolation', (event) => {
      seen.push(`${event.violatedDirective}: ${event.blockedURI || 'inline'}`);
    });
  });
  await page.route(`${TURNSTILE.origin}/**`, (route) => route.fulfill(
    new URL(route.request().url()).pathname === new URL(TURNSTILE.scriptUrl).pathname
      ? { body: TURNSTILE_STAND_IN, contentType: 'text/javascript' }
      : { body: '<!doctype html><title>Turnstile stand-in</title><p>Turnstile stand-in</p>', contentType: 'text/html' },
  ));
  const consoleErrors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') {
      consoleErrors.push(message.text());
    }
  });
  page.on('pageerror', (error) => consoleErrors.push(error.message));
  return {
    console: consoleErrors,
    violations: () => page.evaluate(() => (window as unknown as { cspViolations: string[] }).cspViolations),
  };
}

/**
 * Checks the page reported nothing and hydrated (so Nuxt's inline config script ran).
 * @param page - The page.
 * @param problems - From watch().
 * @param allowed - Console errors this page expects (the browser's note of an API's 503).
 */
export async function expectClean(page: Page, problems: Problems, allowed: RegExp[] = []): Promise<void> {
  expect(await problems.violations()).toEqual([]);
  expect(problems.console.filter((text) => !allowed.some((pattern) => pattern.test(text)))).toEqual([]);
  await expect.poll(() => page.evaluate(() => '__vue_app__' in (document.querySelector('#__nuxt') ?? {}))).toBe(true);
}
