// The accessibility basics, against the dev server: every page has one <h1>, its landmarks, and a name on every
// control it offers; and on the home page the keyboard reaches every control in reading order, each showing a focus
// ring; and every page's skip link lands on <main>, leaving a token in the address alone. (Contrast in every look, as
// drawn: looks-contrast.spec.ts.)
import { expect, test, type Page } from '@playwright/test';
import { MAIN_ID, PATHS } from '#shared/constants/site';
import { UPDATES_API_PATHS, UPDATES_STATUS } from '#shared/utils/updates-api';
import { COPY } from '~/constants/copy';
import { TOYS } from '~/constants/toys';
import { SITE_PAGES, waitForHydration } from './helpers';

// The kinds of control the pages offer.
const CONTROL_ROLES = ['button', 'link', 'textbox'] as const;

for (const path of SITE_PAGES) {
  test(`${path} has one <h1>, its landmarks, and a name on every control`, async ({ page }) => {
    await page.goto(path);
    await waitForHydration(page);
    await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
    await expect(page.getByRole('main')).toHaveCount(1);
    await expect(page.getByRole('banner')).toHaveCount(1);
    await expect(page.getByRole('contentinfo')).toHaveCount(1);
    await expect(page.getByRole('navigation', { name: COPY.nav.label })).toHaveCount(1);
    // Every control the page offers says what it is (the app's own, not the dev server's tools).
    const app = page.locator('#__nuxt');
    for (const role of CONTROL_ROLES) {
      for (const control of await app.getByRole(role).all()) {
        await expect(control, `a ${role} on ${path}`).toHaveAccessibleName(/\S/);
      }
    }
  });
}

/** What has keyboard focus: its words, and whether it shows a focus ring. */
function focused(page: Page): Promise<{ name: string; ring: boolean }> {
  return page.evaluate(() => {
    const element = document.activeElement as HTMLElement | null;
    if (!element) {
      return { name: '', ring: false };
    }
    // A look chooser's radio is hidden; its label names it, and the pill beside it shows the ring.
    const radio = element instanceof HTMLInputElement && element.type === 'radio' ? element : null;
    const text = radio ? radio.labels?.[0]?.textContent : (element.getAttribute('aria-label') ?? element.textContent);
    const name = (text ?? '').replace(/\s+/g, ' ').trim();
    const style = getComputedStyle(radio?.nextElementSibling ?? element);
    // Solid, the site's own ring: the browser's fallback ring is `auto`, thin and often faint (WCAG 1.4.11).
    return { name, ring: style.outlineStyle === 'solid' && Number.parseFloat(style.outlineWidth) >= 2 };
  });
}

test('on the home page, the keyboard reaches every control in reading order, each with a visible focus ring', async ({ page }) => {
  await page.goto(PATHS.home);
  await waitForHydration(page);
  const expected = [
    COPY.skip,
    COPY.nav.brandLabel,
    COPY.nav.collection,
    COPY.nav.about,
    COPY.nav.updates,
    // The look chooser is one stop: its checked radio (arrow keys move between the looks).
    COPY.looks.daily,
    ...TOYS.flatMap((toy) => [
      ...(toy.url ? [expect.stringContaining(toy.cta)] : []),
      expect.stringContaining(`${COPY.toy.about} ${toy.title}`),
    ]),
    expect.stringContaining(COPY.home.nextSignup),
    // The developer's note under the Why links to their own site.
    expect.stringContaining(COPY.home.makerLink),
    COPY.nav.terms,
  ];
  const order: (string | object)[] = [];
  for (let i = 0; i < expected.length; i++) {
    await page.keyboard.press('Tab');
    const now = await focused(page);
    expect(now.ring, now.name).toBe(true);
    order.push(now.name);
  }
  expect(order).toEqual(expected);
});

for (const path of [...SITE_PAGES, '/no-such-page']) {
  test(`${path}: the skip link is the first Tab, out of sight until then, and lands on <main>`, async ({ page }) => {
    await page.goto(path);
    await waitForHydration(page);
    const skip = page.locator('.skip-link');
    await expect(skip).not.toBeInViewport();
    await page.keyboard.press('Tab');
    await expect(skip).toBeFocused();
    await expect(skip).toHaveText(COPY.skip);
    await expect(skip).toBeInViewport();
    await page.keyboard.press('Enter');
    await expect(page.locator(`#${MAIN_ID}`)).toBeFocused();
    // The next Tab goes on from there: inside <main>, or past it where it has nothing to focus.
    await page.keyboard.press('Tab');
    expect(await page.evaluate((id) => {
      const main = document.getElementById(id)!;
      const at = document.activeElement!;
      return main.contains(at) || Boolean(main.compareDocumentPosition(at) & Node.DOCUMENT_POSITION_FOLLOWING);
    }, MAIN_ID)).toBe(true);
  });
}

test('the skip link leaves the confirm link\'s token in the address, so the page can still confirm', async ({ page }) => {
  // This environment has no email settings, so the route's answer is stood in for.
  await page.route(UPDATES_API_PATHS.confirm, (route) => route.fulfill({ status: UPDATES_STATUS.confirmed }));
  const fragment = '#token=v1.abc.def';
  await page.goto(`${PATHS.updatesConfirm}${fragment}`);
  const button = page.getByRole('button', { name: COPY.updatesConfirm.button });
  await expect(button).toBeEnabled();
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  await expect(page.locator(`#${MAIN_ID}`)).toBeFocused();
  expect(new URL(page.url()).hash).toBe(fragment);
  await button.click();
  await expect(page.getByRole('main').getByRole('status')).toHaveText(COPY.updatesConfirm.confirmed);
});

test('before the page runs, the confirm page\'s skip link isn\'t a link to #main, which would replace the token', async ({ request }) => {
  const confirmHtml = await (await request.get(PATHS.updatesConfirm)).text();
  const confirmSkip = /<a[^>]*class="skip-link"[^>]*>/.exec(confirmHtml)?.[0];
  expect(confirmSkip).toBeDefined();
  expect(confirmSkip).not.toContain('href');
  // Elsewhere it's a plain link, so it works before the page hydrates.
  const homeHtml = await (await request.get(PATHS.home)).text();
  expect(/<a[^>]*class="skip-link"[^>]*>/.exec(homeHtml)?.[0]).toContain(`href="#${MAIN_ID}"`);
});
