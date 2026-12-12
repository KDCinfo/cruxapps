// Every page runs under the production content security policy without a single violation: Nuxt's inline config
// script and import map, the look script and the looks' self-hosted fonts, and on /updates alone, Turnstile. Links to the toys' own sites are plain navigations, which the policy
// doesn't govern. (Shaped after Clock of Ages'.)
import { expect, test, type Page } from '@playwright/test';
import { LOOK_IDS } from '#shared/constants/looks';
import { HOME_SECTION_IDS, MAIN_ID, PATHS } from '#shared/constants/site';
import { CONFIRM_TOKEN_TTL_HOURS, TURNSTILE } from '#shared/constants/updates';
import { UPDATES_API_PATHS, UPDATES_STATUS } from '#shared/utils/updates-api';
import { COPY } from '~/constants/copy';
import { TOYS } from '~/constants/toys';
import { expectClean, STAND_IN_TURNSTILE_TOKEN, watch } from './page-problems';
import { TEST_TURNSTILE_SITE_KEY } from './workers-build';

// The browser's note of an email updates route's 503 (this build has no secrets): the one console error expected.
const UNAVAILABLE = /status of 503/;

test('the home page runs under the CSP: its look script, fonts and pictures, the chooser, and the small print', async ({ page }) => {
  const problems = await watch(page);
  await page.goto(PATHS.home);
  // The look script ran (script-src 'self'), before the app did.
  expect(LOOK_IDS).toContain(await page.evaluate(() => document.documentElement.getAttribute('data-layout')));
  await expectClean(page, problems);
  for (const id of LOOK_IDS) {
    await page.getByRole('radio', { name: COPY.looks.names[id] }).check();
    expect(await page.evaluate(() => document.documentElement.getAttribute('data-layout'))).toBe(id);
    // Its fonts load from the site itself (font-src 'self').
    await expect.poll(() => page.evaluate(async () => {
      await document.fonts.ready;
      return [...document.fonts].some((face) => face.status === 'loaded');
    })).toBe(true);
  }
  const collection = page.locator(`#${HOME_SECTION_IDS.collection}`);
  for (const toy of TOYS) {
    const item = collection.locator(`#${toy.id}`);
    await item.locator('summary').click();
    await expect(item.getByText(toy.note)).toBeVisible();
    // Its picture loads from the site itself.
    await expect.poll(() => item.getByRole('img', { name: toy.alt }).evaluate((image: HTMLImageElement) => image.complete && image.naturalWidth > 0)).toBe(true);
  }
  await expectClean(page, problems);
});

for (const path of [PATHS.privacy, PATHS.terms]) {
  test(`${path} runs under the CSP`, async ({ page }) => {
    const problems = await watch(page);
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expectClean(page, problems);
  });
}

test('a page that doesn\'t exist gets a not-found page, rendered by the Worker, under the CSP', async ({ page }) => {
  const problems = await watch(page);
  const response = await page.goto('/no-such-page');
  expect(response?.status()).toBe(404);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(COPY.notFound.heading);
  // The page's own 404, which the browser logs.
  await expectClean(page, problems, [/status of 404/]);
});

// The sign-up form's widget (Turnstile's stand-in) draws its frame from Turnstile's origin.
async function expectTurnstileWidget(page: Page): Promise<void> {
  await expect.poll(() => page.evaluate(() => (window as unknown as { turnstileRendered?: object }).turnstileRendered))
    .toEqual({ action: TURNSTILE.action, sitekey: TEST_TURNSTILE_SITE_KEY });
  // Its frame loaded (a frame the policy blocked would be an empty error page).
  await expect(page.frameLocator('iframe[title="Turnstile stand-in"]').locator('p')).toHaveText('Turnstile stand-in');
}

test('the sign-up form runs Turnstile under its page\'s own policy, and sends its token', async ({ page }) => {
  const problems = await watch(page);
  await page.goto(PATHS.updates);
  await expectTurnstileWidget(page);
  await page.getByRole('textbox', { name: COPY.updatesForm.emailLabel }).fill('ada@example.com');
  const request = page.waitForRequest(UPDATES_API_PATHS.subscribe);
  const response = page.waitForResponse(UPDATES_API_PATHS.subscribe);
  await page.getByRole('button', { name: COPY.updatesForm.submit }).click();
  expect((await request).postDataJSON()).toEqual({ email: 'ada@example.com', turnstileToken: STAND_IN_TURNSTILE_TOKEN });
  // This build has no email secrets, like CI: the real route's friendly 503.
  expect((await response).status()).toBe(UPDATES_STATUS.unavailable);
  await expect(page.getByRole('main').getByRole('status')).toHaveText(COPY.updatesForm.unavailable);
  await expectClean(page, problems, [UNAVAILABLE]);
});

// A sign-up that's sent hides the form, and the widget's container with it, so the form hands the widget back to
// Turnstile first; otherwise Turnstile complains it can't find it. This build has no email secrets, so the route's
// 202 is stood in for here.
test('a sign-up that\'s sent removes its Turnstile widget with the form', async ({ page }) => {
  const problems = await watch(page);
  await page.route(UPDATES_API_PATHS.subscribe, (route) => route.fulfill({ status: UPDATES_STATUS.sent }));
  await page.goto(PATHS.updates);
  await expectTurnstileWidget(page);
  await page.getByRole('textbox', { name: COPY.updatesForm.emailLabel }).fill('ada@example.com');
  await page.getByRole('button', { name: COPY.updatesForm.submit }).click();
  await expect(page.getByRole('main').getByRole('status')).toHaveText(COPY.updatesForm.sent(CONFIRM_TOKEN_TTL_HOURS));
  await expect(page.getByRole('textbox', { name: COPY.updatesForm.emailLabel })).toHaveCount(0);
  await expectClean(page, problems);
  expect(await page.evaluate(() => Object.keys((window as unknown as { turnstile: { widgets: object } }).turnstile.widgets))).toEqual([]);
});

test('arriving from the home page\'s link, /updates loads afresh with its own policy, at the form', async ({ page }) => {
  const problems = await watch(page);
  await page.goto(PATHS.home);
  await expectClean(page, problems);
  await page.getByRole('main').getByRole('link', { name: COPY.home.nextSignup }).click();
  await expect(page).toHaveURL(new RegExp(`${PATHS.updates}#`));
  await expectTurnstileWidget(page);
  await expectClean(page, problems);
});

test('the confirm page runs under the CSP, and sends its token only when its button is pressed', async ({ page }) => {
  const problems = await watch(page);
  await page.goto(`${PATHS.updatesConfirm}#token=v1.abc.def`);
  await expect(page.getByRole('button', { name: COPY.updatesConfirm.button })).toBeEnabled();
  // The skip link jumps to <main> by script on this page, leaving the token in the address.
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  await expect(page.locator(`#${MAIN_ID}`)).toBeFocused();
  expect(new URL(page.url()).hash).toBe('#token=v1.abc.def');
  // It read the token once hydrated (Nuxt restores the address's fragment only then), and sends it.
  const request = page.waitForRequest(UPDATES_API_PATHS.confirm);
  await page.getByRole('button', { name: COPY.updatesConfirm.button }).click();
  expect((await request).postDataJSON()).toEqual({ token: 'v1.abc.def' });
  await expect(page.getByRole('main').getByRole('status')).toHaveText(COPY.updatesConfirm.unavailable);
  await expectClean(page, problems, [UNAVAILABLE]);
});

// The control for the Turnstile tests: on every other page, its script is blocked.
test('Turnstile\'s script is blocked on a page without the form', async ({ page }) => {
  const problems = await watch(page);
  await page.goto(PATHS.home);
  await page.evaluate((src) => {
    const script = document.createElement('script');
    script.src = src;
    document.head.append(script);
  }, TURNSTILE.scriptUrl);
  await expect.poll(problems.violations).toEqual([expect.stringMatching(/^script-src.*challenges\.cloudflare\.com/)]);
  expect(await page.evaluate(() => 'turnstile' in window)).toBe(false);
});

// The controls for the tests above: the policy really is enforced, and a violation really is reported.
test('an inline script the build didn\'t hash is blocked', async ({ page }) => {
  const problems = await watch(page);
  await page.goto(PATHS.home);
  await page.evaluate(() => {
    const script = document.createElement('script');
    script.textContent = 'window.injected = true;';
    document.body.append(script);
  });
  await expect.poll(problems.violations).toEqual([expect.stringMatching(/^script-src/)]);
  expect(await page.evaluate(() => (window as unknown as { injected?: boolean }).injected)).toBeUndefined();
});

test('a style attribute is blocked, which is why the looks use classes, never a style attribute', async ({ page }) => {
  const problems = await watch(page);
  await page.goto(PATHS.home);
  await page.evaluate(() => {
    const box = document.createElement('div');
    box.setAttribute('style', 'color: red');
    document.body.append(box);
  });
  await expect.poll(problems.violations).toEqual([expect.stringMatching(/^style-src/)]);
});
