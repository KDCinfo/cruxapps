// The home page against the dev server: every toy's words are in the HTML the server sends (for search engines and
// visitors without JavaScript), each card shows them with its play link and keeps its small print behind a native
// <details>, and the look chooser follows the look of the day until a look is pinned, which this device then keeps.
// Without JavaScript the page still has every word, in the notebook look. (The look script's own logic is
// tests/unit/looks.test.ts.)
import { expect, test, type Page } from '@playwright/test';
import { LOOK_IDS, LOOK_SCRIPT_PATH, LOOK_STORAGE_KEY } from '#shared/constants/looks';
import { PATHS } from '#shared/constants/site';
import { COPY } from '~/constants/copy';
import { TOYS } from '~/constants/toys';
import { toyCard, waitForHydration, watchErrors } from './helpers';

const [FIRST] = TOYS;
if (!FIRST) {
  throw new Error('These tests need a toy in the collection.');
}

// The look the page is wearing, and the one the script says is today's.
function looks(page: Page): Promise<{ layout: string | null; today: string | null }> {
  return page.evaluate(() => ({
    layout: document.documentElement.getAttribute('data-layout'),
    today: document.documentElement.getAttribute('data-look-today'),
  }));
}

test('every toy\'s words, picture and play link are in the HTML the server sends', async ({ request }) => {
  const html = await (await request.get(PATHS.home)).text();
  for (const toy of TOYS) {
    for (const text of [toy.title, toy.tag, toy.description, toy.detail, toy.category, toy.note]) {
      expect(html, `${toy.id}: ${text}`).toContain(text);
    }
    expect(html).toContain(toy.image.src);
    if (toy.url) {
      expect(html).toContain(`href="${toy.url}"`);
    }
  }
});

test('the look script is in <head>, blocking, so the look is set before the page paints', async ({ request }) => {
  const html = await (await request.get(PATHS.home)).text();
  const head = /<head>([\s\S]*?)<\/head>/.exec(html)?.[1] ?? '';
  const tag = new RegExp(`<script[^>]*src="${LOOK_SCRIPT_PATH}"[^>]*>`).exec(head)?.[0];
  expect(tag).toBeDefined();
  // A deferred or module script would run after the first paint, and the look would visibly change.
  expect(tag).not.toMatch(/\b(?:async|defer|type="module")\b/);
});

test('a card shows its words and play link, and its small print opens and closes', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto(PATHS.home);
  await waitForHydration(page);
  const first = toyCard(page, FIRST);
  await expect(first.card.getByRole('heading', { level: 3, name: FIRST.title })).toBeVisible();
  await expect(first.card.getByText(FIRST.description)).toBeVisible();
  await expect(first.card.getByRole('link', { name: FIRST.cta })).toHaveAttribute('href', FIRST.url!);
  await expect(first.card.getByText(FIRST.note)).toBeHidden();
  await expect(first.summary).toHaveAccessibleName(`${COPY.toy.smallPrintFree} ${COPY.toy.about} ${FIRST.title}`);

  await first.summary.click();
  await expect(first.card.getByText(FIRST.note)).toBeVisible();
  await first.summary.focus();
  await page.keyboard.press('Enter');
  await expect(first.details).not.toHaveAttribute('open');
  expect(errors).toEqual([]);
});

test('the next toy\'s card leads to the sign-up form', async ({ page }) => {
  await page.goto(PATHS.home);
  await expect(page.getByRole('heading', { level: 3, name: COPY.home.nextHeading })).toBeVisible();
  await expect(page.getByRole('main').getByRole('link', { name: COPY.home.nextSignup })).toHaveAttribute('href', /\/updates#/);
});

test.describe('the look chooser', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto(PATHS.home);
    await page.evaluate((key) => localStorage.removeItem(key), LOOK_STORAGE_KEY);
    await page.reload();
    await waitForHydration(page);
  });

  test('follows the look of the day, pinned to "Change daily", with today\'s look marked', async ({ page }) => {
    const { layout, today } = await looks(page);
    expect(LOOK_IDS).toContain(today);
    expect(layout).toBe(today);
    const daily = page.getByRole('radio', { name: COPY.looks.daily });
    await expect(daily).toBeChecked();
    await expect(page.getByText(COPY.looks.todayIs(COPY.looks.names[today as typeof LOOK_IDS[number]]))).toBeVisible();
    await expect(page.locator('.looks__option', { has: daily }).locator('.looks__pin')).toHaveCSS('opacity', '1');
    await expect(page.locator('.looks__today')).toHaveCount(1);
  });

  test('applies a chosen look at once, keeps it on this device, and "Change daily" lets it go', async ({ page }) => {
    const { today } = await looks(page);
    const other = LOOK_IDS.find((id) => id !== today)!;
    const radio = page.getByRole('radio', { name: COPY.looks.names[other] });
    await radio.check();
    expect((await looks(page)).layout).toBe(other);
    await expect(page.locator('.looks__option', { has: radio }).locator('.looks__pin')).toHaveCSS('opacity', '1');
    await expect(page.getByText(COPY.looks.keeping(COPY.looks.names[other]))).toBeVisible();

    // Kept across a fresh load, set before the app runs.
    await page.reload();
    expect((await looks(page)).layout).toBe(other);
    await waitForHydration(page);
    await expect(page.getByRole('radio', { name: COPY.looks.names[other] })).toBeChecked();

    await page.getByRole('radio', { name: COPY.looks.daily }).check();
    expect((await looks(page)).layout).toBe(today);
    expect(await page.evaluate((key) => localStorage.getItem(key), LOOK_STORAGE_KEY)).toBeNull();
  });

  test('every look shows every toy and the way to play it', async ({ page }) => {
    for (const id of LOOK_IDS) {
      await page.getByRole('radio', { name: COPY.looks.names[id] }).check();
      for (const toy of TOYS) {
        const card = toyCard(page, toy).card;
        await expect(card.getByRole('heading', { level: 3, name: toy.title }), `${id}: ${toy.id}`).toBeVisible();
        if (toy.url) {
          await expect(card.getByRole('link', { name: toy.cta }), `${id}: ${toy.id}`).toBeVisible();
        }
      }
    }
  });
});

// The looks whose cards set the picture beside the words when a card has a wide row to itself (a container query on
// the card): the notebook and the toy box. Elsewhere the looks lay every card out the same way at every width.
const SIDE_BY_SIDE_LOOKS = ['notebook', 'toybox'] as const;

// Where each toy's picture sits against its words, and the top of its card (to tell which cards share a row). Layout
// boxes, not drawn ones: a look's tilt (the notebook's photos) would make a picture's drawn box overlap its words.
function cardLayouts(page: Page): Promise<{ beside: boolean; id: string; stacked: boolean; top: number }[]> {
  return page.evaluate((ids) => ids.map((id) => {
    const card = document.getElementById(id)!;
    const art = card.querySelector<HTMLElement>('.toy__art')!;
    const words = card.querySelector<HTMLElement>('.toy__words')!;
    return {
      beside: art.offsetLeft + art.offsetWidth <= words.offsetLeft,
      id,
      stacked: art.offsetTop + art.offsetHeight <= words.offsetTop,
      top: card.offsetTop,
    };
  }), TOYS.map((toy) => toy.id));
}

test.describe('a card with a wide row to itself', () => {
  for (const look of SIDE_BY_SIDE_LOOKS) {
    test(`${look}: sets its picture beside its words; a card sharing its row, or on a phone, stacks them`, async ({ page }) => {
      await page.addInitScript(({ id, key }) => localStorage.setItem(key, id), { id: look, key: LOOK_STORAGE_KEY });

      // Wide: two cards to a row, so a toy left over has a row to itself, and only it sits side by side.
      await page.setViewportSize({ height: 900, width: 1280 });
      await page.goto(PATHS.home);
      const wide = await cardLayouts(page);
      for (const card of wide) {
        const alone = wide.filter((other) => other.top === card.top).length === 1;
        expect(alone ? card.beside : card.stacked, `${look} at 1280: ${card.id}`).toBe(true);
      }

      // Mid-sized: one card to a row, and every card wide enough to sit side by side.
      await page.setViewportSize({ height: 900, width: 900 });
      for (const card of await cardLayouts(page)) {
        expect(card.beside, `${look} at 900: ${card.id}`).toBe(true);
      }

      // A phone: every card stacked.
      await page.setViewportSize({ height: 800, width: 390 });
      for (const card of await cardLayouts(page)) {
        expect(card.stacked, `${look} at 390: ${card.id}`).toBe(true);
      }
    });
  }
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('the page wears the notebook look, hides the chooser, and its small print still opens', async ({ page }) => {
    await page.goto(PATHS.home);
    expect((await looks(page)).layout).toBeNull();
    await expect(page.locator('.looks')).toBeHidden();
    // The notebook's sticky note, which only that look draws as one.
    await expect(page.locator('.tip')).toHaveCSS('font-family', /Patrick Hand/);
    const first = toyCard(page, FIRST);
    await first.summary.click();
    await expect(first.card.getByText(FIRST.note)).toBeVisible();
  });
});
