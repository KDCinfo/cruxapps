// The accessibility basics, against the dev server: every page has one <h1>, its landmarks, and a name on every
// control it offers; and on the home page the keyboard reaches every control in reading order, each showing a focus
// ring. (Contrast in every look, as drawn: looks-contrast.spec.ts.)
import { expect, test, type Page } from '@playwright/test';
import { PATHS } from '#shared/constants/site';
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
    'Skip to content',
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
